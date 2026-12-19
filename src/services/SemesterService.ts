import type { SavedSemester } from '../models/CampusRecords';
import { isSavedSemester } from '../utils/recordValidation';
import { calculateSGPA } from '../utils/semesterGrades';
import type { CampusRecordsRepository } from './CampusRecordsRepository';
import type { CollectionState } from './CachedCollection';
import type { StorageService } from './StorageService';

type Change = { semester: number; value: SavedSemester | null; revision: string };
type Snapshot = { confirmed: SavedSemester[]; hasConfirmed: boolean; changes: Change[] };
type Remote = Pick<CampusRecordsRepository, 'fetchSemesters' | 'saveSemester' | 'deleteSemester'>;
export type SemesterState = CollectionState<SavedSemester> & { pending: readonly number[] };

function validChange(value: unknown): value is Change {
  if (!value || typeof value !== 'object') return false;
  const change = value as Partial<Change>;
  return typeof change.semester === 'number' && Number.isSafeInteger(change.semester) && change.semester > 0 && typeof change.revision === 'string' &&
    (change.value === null || (isSavedSemester(change.value) && change.value.semester === change.semester));
}

function readSnapshot(value: unknown): Snapshot {
  // Earlier dashboard builds stored the confirmed semesters as a plain array.
  if (Array.isArray(value)) return { confirmed: value.filter(isSavedSemester), hasConfirmed: true, changes: [] };
  if (value && typeof value === 'object') {
    const stored = value as Partial<Snapshot>;
    return { confirmed: Array.isArray(stored.confirmed) ? stored.confirmed.filter(isSavedSemester) : [], hasConfirmed: stored.hasConfirmed === true, changes: Array.isArray(stored.changes) ? stored.changes.filter(validChange) : [] };
  }
  return { confirmed: [], hasConfirmed: false, changes: [] };
}

function applyChanges(snapshot: Snapshot) {
  const items = new Map(snapshot.confirmed.map((semester) => [semester.semester, semester]));
  for (const change of snapshot.changes) {
    if (change.value) items.set(change.semester, change.value);
    else items.delete(change.semester);
  }
  return [...items.values()].sort((a, b) => a.semester - b.semester);
}

export function createSemesterService(storage: typeof StorageService, key: string, remote: Remote) {
  let snapshot: Snapshot = { confirmed: [], hasConfirmed: false, changes: [] };
  let state: SemesterState = { status: 'loading', items: [], pending: [] };
  let loaded: Promise<void> | undefined;
  let syncing: Promise<void> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  let version = 0;
  const listeners = new Set<(value: SemesterState) => void>();

  function publish(next: SemesterState) { state = next; for (const listener of listeners) listener(next); }
  function show(cached: boolean) {
    if (snapshot.hasConfirmed || snapshot.changes.length) {
      publish({ status: 'ready', items: applyChanges(snapshot), cached: cached || snapshot.changes.length > 0, pending: snapshot.changes.map((change) => change.semester) });
    } else publish({ status: 'unavailable', items: [], pending: [] });
  }
  function load() {
    if (!loaded) loaded = storage.read(key).then((value) => {
      snapshot = readSnapshot(value);
      if (snapshot.hasConfirmed || snapshot.changes.length) show(true);
    }).catch(() => {});
    return loaded;
  }
  function mutate<T>(operation: () => Promise<T>): Promise<T> {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }
  async function commit(next: Snapshot, cached: boolean) {
    // Store the visible data and its write queue atomically in one account-scoped value.
    await storage.write(key, next);
    snapshot = next;
    show(cached);
  }
  async function push(change: Change) {
    try {
      if (change.value) await remote.saveSemester(change.value);
      else await remote.deleteSemester(change.semester);
      await mutate(async () => {
        const confirmed = snapshot.confirmed.filter((item) => item.semester !== change.semester);
        if (change.value) confirmed.push(change.value);
        // A newer edit may have been made while this write was waiting for the server.
        const changes = snapshot.changes.filter((entry) => entry.revision !== change.revision);
        await commit({ confirmed, hasConfirmed: true, changes }, false);
      });
    } catch { /* Keep the durable local change for the next refresh. */ }
  }
  function refresh(): Promise<void> {
    if (syncing) return syncing;
    syncing = (async () => {
      await load();
      let started: number;
      do {
        started = version;
        try {
          const confirmed = (await remote.fetchSemesters()).filter(isSavedSemester);
          await mutate(() => commit({ ...snapshot, confirmed, hasConfirmed: true }, false));
        } catch (error) {
          show(true);
          throw error;
        }
        const changes = await mutate(async () => [...snapshot.changes]);
        for (const change of changes) await push(change);
      } while (version !== started);
    })().finally(() => { syncing = undefined; });
    return syncing;
  }
  async function changeSemester(semester: number, value: SavedSemester | null) {
    if (!Number.isSafeInteger(semester) || semester <= 0) throw new Error('Enter a valid semester number.');
    await mutate(async () => {
      await load();
      const change = { semester, value, revision: `${Date.now()}-${Math.random()}` };
      version++;
      await commit({ ...snapshot, changes: [...snapshot.changes.filter((entry) => entry.semester !== semester), change] }, true);
    });
    void refresh().catch(() => {});
  }
  return {
    refresh,
    subscribeState(listener: (value: SemesterState) => void) {
      listeners.add(listener); listener(state); void load();
      return () => { listeners.delete(listener); };
    },
    save(value: SavedSemester) {
      if (!isSavedSemester(value) || calculateSGPA(value.courses).status !== 'ok') return Promise.reject(new Error('Enter valid courses with positive total credits.'));
      const copy = { semester: value.semester, courses: value.courses.map((course) => ({ ...course })) };
      return changeSemester(copy.semester, copy);
    },
    remove(semester: number) { return changeSemester(semester, null); },
  };
}

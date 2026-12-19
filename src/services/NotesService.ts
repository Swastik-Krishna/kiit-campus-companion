import type { Note, NoteDraft } from '../models/Note';
import { isNote } from '../utils/campusRecords';
import { validateNote } from '../utils/notes';
import type { NotesRemote } from './CampusDataSource';
import type { StorageService } from './StorageService';

const legacyPrefix = 'kiit-campus:notes:v1:';

type StoredNote = {
  id: string;
  value: Note | null;
  revision?: string;
};

type NotesOptions = {
  scope?: string;
  remote?: NotesRemote;
};

function readRecord(record: unknown): StoredNote {
  if (typeof record === 'object' && record !== null &&
    'id' in record && typeof record.id === 'string' &&
    'value' in record && (record.value === null || isNote(record.value))) {
    return {
      id: record.id,
      value: record.value,
      revision: 'revision' in record && typeof record.revision === 'string' ? record.revision : undefined,
    };
  }
  throw new Error('Invalid stored note.');
}

function requireDraft(draft: NoteDraft): NoteDraft {
  const { values, errors } = validateNote(draft);
  if (Object.keys(errors).length) throw new Error('Complete all note fields.');
  return values;
}

function makeId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

export function createNotesService(
  storage: typeof StorageService,
  { scope = 'local', remote }: NotesOptions = {},
) {
  const prefix = 'kiit-campus:notes:v2:' + encodeURIComponent(scope) + ':';
  const listeners = new Set<() => void>();
  let localVersion = 0;
  let pending: Promise<unknown> = Promise.resolve();
  let inFlight: Promise<void> | undefined;

  // Local edits, acknowledgements, and merges use the same queue.
  function mutate<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.catch(() => undefined);
    return result;
  }

  function notify() {
    for (const listener of listeners) listener();
  }

  async function read(id: string) {
    const value = await storage.read(prefix + id);
    return value === null ? undefined : readRecord(value);
  }

  async function records() {
    return (await storage.readPrefix(prefix)).map(readRecord);
  }

  async function write(record: StoredNote) {
    await storage.write(prefix + record.id, record);
  }

  async function save(note: Note) {
    // A pending change and its note occupy the same key, including after an interrupted write.
    await write({ id: note.id, value: note, revision: remote ? makeId() : undefined });
    localVersion++;
    notify();
  }

  async function pushChanges(source: NotesRemote) {
    const outgoing = await mutate(async () => (await records()).filter((record) => record.revision));

    await Promise.allSettled(outgoing.map(async ({ id, value, revision }) => {
      if (value) await source.putNote(value);
      else await source.deleteNote(id);

      await mutate(async () => {
        const current = await read(id);
        // A newer edit may have been saved while this write was waiting for the server.
        if (!current || current.revision !== revision) return;
        if (value) await write({ id, value });
        else await storage.remove(prefix + id);
      });
    }));
  }

  async function mergeNotes(notes: readonly Note[]) {
    await mutate(async () => {
      const local = new Map((await records()).map((record) => [record.id, record]));
      let changed = false;
      for (const note of notes) {
        const existing = local.get(note.id);
        local.delete(note.id);
        if (existing?.revision) continue;
        const cached = existing?.value;
        if (cached?.title === note.title && cached.subject === note.subject &&
          cached.content === note.content && cached.createdAt === note.createdAt) continue;
        await write({ id: note.id, value: note });
        changed = true;
      }
      for (const [id, record] of local) {
        if (record.revision) continue;
        await storage.remove(prefix + id);
        changed = true;
      }
      if (changed) notify();
    });
  }

  function sync(): Promise<void> {
    if (!remote) return Promise.resolve();
    if (inFlight) return inFlight;
    const source = remote;
    inFlight = (async () => {
      let started: number;
      do {
        started = localVersion;
        await pushChanges(source);
        await mergeNotes(await source.fetchNotes());
      } while (localVersion !== started);
    })().finally(() => { inFlight = undefined; });
    return inFlight;
  }

  return {
    sync,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },

    async list(): Promise<Note[]> {
      await pending;
      return (await records()).flatMap(({ value }) => value ? [value] : [])
        .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
    },

    async get(id: string): Promise<Note | undefined> {
      await pending;
      return (await read(id))?.value ?? undefined;
    },

    create(draft: NoteDraft): Promise<Note> {
      return mutate(async () => {
        const note = { id: makeId(), ...requireDraft(draft), createdAt: new Date().toISOString() };
        await save(note);
        return note;
      });
    },

    update(id: string, draft: NoteDraft): Promise<Note> {
      return mutate(async () => {
        const values = requireDraft(draft);
        const existing = (await read(id))?.value;
        if (!existing) throw new Error('Note not found.');
        const note = { ...existing, ...values };
        await save(note);
        return note;
      });
    },

    remove(id: string): Promise<void> {
      return mutate(async () => {
        if (remote) await write({ id, value: null, revision: makeId() });
        else await storage.remove(prefix + id);
        localVersion++;
        notify();
      });
    },

    async hasLegacyNotes(): Promise<boolean> {
      return (await storage.readPrefix(legacyPrefix)).some(isNote);
    },

    importLegacyNotes(): Promise<void> {
      return mutate(async () => {
        const legacy = (await storage.readPrefix(legacyPrefix)).filter(isNote);
        for (const note of legacy) {
          if (!(await read(note.id))) await save(note);
          // Preserve the old record until the account-scoped copy has been saved.
          await storage.remove(legacyPrefix + note.id);
        }
        notify();
      });
    },
  };
}

export type NotesRepository = ReturnType<typeof createNotesService>;

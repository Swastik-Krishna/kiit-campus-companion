import type { EventReminder, RecentItem } from '../models/CampusRecords';
import type { CampusRecordsRepository } from './CampusRecordsRepository';
import type { StorageService } from './StorageService';
import { addRecentItem, isDocumentSegment, isEventReminder, isRecentItem } from '../utils/recordValidation';

type Change = { type: 'recent'; item: RecentItem } | { type: 'reminder'; eventId: string; value: EventReminder | null };
type PendingChange = { key: string; revision: string; change: Change };
type ActivityRemote = Pick<CampusRecordsRepository, 'recordRecent' | 'saveEventReminder' | 'removeEventReminder'> & Partial<Pick<CampusRecordsRepository, 'fetchEventReminders'>>;

function validRecord(value: unknown): value is PendingChange {
  if (typeof value !== 'object' || value === null || !('key' in value) || typeof value.key !== 'string' || !('revision' in value) || typeof value.revision !== 'string' || !('change' in value)) return false;
  const action = value.change;
  if (typeof action !== 'object' || action === null || !('type' in action)) return false;
  if (action.type === 'recent') return 'item' in action && isRecentItem(action.item);
  return action.type === 'reminder' && 'eventId' in action && isDocumentSegment(action.eventId) && 'value' in action && (action.value === null || isEventReminder(action.value));
}

export function createCampusActivityService(storage: typeof StorageService, prefix: string, remote: ActivityRemote, syncReminders = false) {
  let pending: Promise<unknown> = Promise.resolve();
  let inFlight: Promise<void> | undefined;
  let revision = 0;
  const listeners = new Set<() => void>();

  const reminderListeners = new Set<() => void>();
  const reminderCache = prefix + 'event-reminders';

  function notifyReminders() {
    for (const listener of reminderListeners) listener();
  }

  async function cachedReminders() {
    const cache = await storage.read(reminderCache);
    return Array.isArray(cache) ? cache.filter(isEventReminder) : null;
  }

  function eventReminders() {
    return mutate(async () => {
      const cache = await cachedReminders();
      const items = new Map((cache ?? []).map((item) => [item.eventId, item]));
      const removed: string[] = [];
      for (const { change } of (await storage.readPrefix(prefix)).filter(validRecord)) {
        if (change.type !== 'reminder') continue;
        if (change.value) items.set(change.eventId, change.value);
        else { items.delete(change.eventId); removed.push(change.eventId); }
      }
      return { items: [...items.values()], known: cache !== null, removed };
    });
  }

  function mutate<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  async function localRecent() {
    await pending;
    const stored = await storage.read(prefix + 'local-recent');
    const local = Array.isArray(stored) ? stored.filter(isRecentItem) : [];
    const records = (await storage.readPrefix(prefix)).filter(validRecord);
    return records.reduce((items, record) => record.change.type === 'recent' ? addRecentItem(items, record.change.item) : items, local);
  }

  function queue(change: Change) {
    return mutate(async () => {
      const key = change.type === 'recent' ? `recent:${change.item.kind}:${encodeURIComponent(change.item.id)}` : `reminder:${encodeURIComponent(change.eventId)}`;
      const record: PendingChange = { key, revision: `${Date.now()}-${Math.random()}`, change };
      await storage.write(prefix + key, record);
      if (change.type === 'recent') {
        const stored = await storage.read(prefix + 'local-recent').catch(() => null);
        const items = Array.isArray(stored) ? stored.filter(isRecentItem) : [];
        await storage.write(prefix + 'local-recent', addRecentItem(items, change.item)).catch(() => {});
      }
      if (change.type === 'reminder') notifyReminders();
      revision++;
      for (const listener of listeners) listener();
    });
  }

  async function push(record: PendingChange) {
    const { change } = record;
    if (change.type === 'recent') await remote.recordRecent(change.item);
    else if (change.value) await remote.saveEventReminder(change.value);
    else await remote.removeEventReminder(change.eventId);
    await mutate(async () => {
      if (syncReminders && change.type === 'reminder') {
        const cache = await cachedReminders();
        if (cache) {
          const items = cache.filter((item) => item.eventId !== change.eventId);
          if (change.value) items.push(change.value);
          await storage.write(reminderCache, items);
        }
      }
      const current = await storage.read(prefix + record.key);
      // Keep a newer change if it was made while an earlier sync was waiting.
      if (validRecord(current) && current.revision === record.revision) await storage.remove(prefix + record.key);
      if (change.type === 'reminder') notifyReminders();
    });
  }

  function sync() {
    if (!inFlight) inFlight = (async () => {
      if (syncReminders && remote.fetchEventReminders) {
        try {
          const items = await remote.fetchEventReminders();
          await mutate(async () => {
            await storage.write(reminderCache, items);
            notifyReminders();
          });
        } catch { /* Keep the last confirmed list and queued local changes offline. */ }
      }
      let started: number;
      do {
        started = revision;
        const records = await mutate(async () => (await storage.readPrefix(prefix)).filter(validRecord));
        const known = !syncReminders || (await mutate(cachedReminders)) !== null;
        await Promise.allSettled(records.filter(({ change }) => change.type !== 'reminder' || known).map(push));
      } while (started !== revision);
    })().finally(() => { inFlight = undefined; });
    return inFlight;
  }

  return {
    sync, localRecent, eventReminders,
    subscribeReminders(listener: () => void) { reminderListeners.add(listener); return () => { reminderListeners.delete(listener); }; },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    recordRecent(item: RecentItem) { return queue({ type: 'recent', item }); },
    saveReminder(value: EventReminder) { return queue({ type: 'reminder', eventId: value.eventId, value }); },
    removeReminder(eventId: string) { return queue({ type: 'reminder', eventId, value: null }); },
  };
}

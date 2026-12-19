import { createCampusActivityService } from '../src/services/CampusActivityService';
import type { EventReminder, RecentItem } from '../src/models/CampusRecords';

const item: RecentItem = { kind: 'event', id: 'fest', title: 'Fest', viewedAt: '2026-12-18T10:00:00Z' };
const reminder: EventReminder = { eventId: 'fest', offsetMinutes: 60, remindAt: '2026-12-19T08:00:00Z', notificationId: 'scheduled-fest' };
function storage() {
  const data = new Map<string, unknown>();
  return {
    data, read: async (key: string) => data.get(key) ?? null,
    readPrefix: async (prefix: string) => [...data.entries()].filter(([key]) => key.startsWith(prefix)).map(([, value]) => value),
    write: async (key: string, value: unknown) => { data.set(key, value); },
    remove: async (key: string) => { data.delete(key); },
  };
}

it('retains offline activity and the latest reminder change across restarts', async () => {
  const local = storage();
  const fail = jest.fn(async () => { throw new Error('offline'); });
  const offline = createCampusActivityService(local, 'student:', { recordRecent: fail, saveEventReminder: fail, removeEventReminder: fail });
  await offline.recordRecent(item);
  await offline.saveReminder(reminder);
  await offline.removeReminder(reminder.eventId);
  await offline.sync();
  expect(local.data.size).toBe(3);
  expect(await offline.localRecent()).toEqual([item]);
  const remote = { recordRecent: jest.fn(async () => {}), saveEventReminder: jest.fn(async () => {}), removeEventReminder: jest.fn(async () => {}) };
  const restarted = createCampusActivityService(local, 'student:', remote);
  await restarted.sync();
  expect(remote.recordRecent).toHaveBeenCalledWith(item);
  expect(remote.saveEventReminder).not.toHaveBeenCalled();
  expect(remote.removeEventReminder).toHaveBeenCalledWith('fest');
  expect(local.data.size).toBe(1);
  expect(await restarted.localRecent()).toEqual([item]);
});

it('does not acknowledge a newer cancellation while the older save is still syncing', async () => {
  const local = storage();
  let release!: () => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const remote = { recordRecent: jest.fn(async () => {}), saveEventReminder: jest.fn(async () => { started(); await gate; }), removeEventReminder: jest.fn(async () => {}) };
  const service = createCampusActivityService(local, 'student:', remote);
  await service.saveReminder(reminder);
  const sync = service.sync();
  await ready;
  await service.removeReminder(reminder.eventId);
  release();
  await sync;
  expect(remote.removeEventReminder).toHaveBeenCalledWith('fest');
  expect(local.data.size).toBe(0);
});

it('keeps recently opened papers immediately available locally even without a Firestore connection', async () => {
  const local = storage();
  const fail = jest.fn(async () => { throw new Error('offline'); });
  const activity = createCampusActivityService(local, 'student:', { recordRecent: fail, saveEventReminder: fail, removeEventReminder: fail });
  const paper: RecentItem = { kind: 'pyq', id: 'paper', title: 'OS Mid Sem 2024', viewedAt: '2026-12-18T11:00:00Z' };
  await activity.recordRecent(paper);
  await activity.sync();
  expect(await activity.localRecent()).toEqual([paper]);
  const restarted = createCampusActivityService(local, 'student:', { recordRecent: fail, saveEventReminder: fail, removeEventReminder: fail });
  expect(await restarted.localRecent()).toEqual([paper]);
});

it('restores cloud reminders, overlays offline cancellations, and refreshes after reconnect', async () => {
  const local = storage();
  let cloud = [reminder];
  let online = true;
  const remote = {
    recordRecent: async () => {},
    fetchEventReminders: async () => { if (!online) throw Error('offline'); return cloud; },
    saveEventReminder: async (value: EventReminder) => { if (!online) throw Error('offline'); cloud = [value]; },
    removeEventReminder: async () => { if (!online) throw Error('offline'); cloud = []; },
  };
  const activity = createCampusActivityService(local, 'student:', remote, true);
  expect(await activity.eventReminders()).toEqual({ items: [], known: false, removed: [] });
  await activity.sync();
  expect(await activity.eventReminders()).toEqual({ items: [reminder], known: true, removed: [] });
  online = false;
  await activity.removeReminder('fest');
  await activity.sync();
  const restarted = createCampusActivityService(local, 'student:', remote, true);
  expect(await restarted.eventReminders()).toEqual({ items: [], known: true, removed: ['fest'] });
  online = true;
  await restarted.sync();
  expect(cloud).toEqual([]);
  expect(await restarted.eventReminders()).toEqual({ items: [], known: true, removed: [] });
});

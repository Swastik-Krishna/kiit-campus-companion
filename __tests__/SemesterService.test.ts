import type { SavedSemester } from '../src/models/CampusRecords';
import { createSemesterService } from '../src/services/SemesterService';

const first: SavedSemester = { semester: 1, courses: [{ name: 'Math', credits: 4, grade: 'O' }] };
const second: SavedSemester = { semester: 2, courses: [{ name: 'Physics', credits: 2, grade: 'A' }] };
const third: SavedSemester = { semester: 3, courses: [{ name: 'Networks', credits: 3, grade: 'E' }] };
const key = 'student:semesters';
function storage() {
  const values = new Map<string, unknown>();
  return {
    values, read: async (key: string) => values.get(key) ?? null,
    write: async (key: string, value: unknown) => { values.set(key, value); },
    remove: async (key: string) => { values.delete(key); }, readPrefix: async () => [],
  };
}
function offlineRemote() {
  return { fetchSemesters: jest.fn(async (): Promise<SavedSemester[]> => { throw new Error('offline'); }), saveSemester: jest.fn(async (_value: SavedSemester) => {}), deleteSemester: jest.fn(async (_semester: number) => {}) };
}
function remoteData(initial: SavedSemester[]) {
  const records = new Map(initial.map((item) => [item.semester, item]));
  return {
    records,
    fetchSemesters: jest.fn(async () => [...records.values()]),
    saveSemester: jest.fn(async (value: SavedSemester) => { records.set(value.semester, value); }),
    deleteSemester: jest.fn(async (number: number) => { records.delete(number); }),
  };
}

it('migrates an earlier cached array and keeps offline saves across a restart without dropping other cloud semesters', async () => {
  const local = storage();
  await local.write(key, [first]);
  const offline = offlineRemote();
  const service = createSemesterService(local, key, offline);
  const seen = jest.fn(); service.subscribeState(seen);
  await expect(service.refresh()).rejects.toThrow('offline');
  expect(seen).toHaveBeenLastCalledWith({ status: 'ready', items: [first], cached: true, pending: [] });
  await service.save(second);
  await expect(service.refresh()).rejects.toThrow('offline');
  expect(seen).toHaveBeenLastCalledWith({ status: 'ready', items: [first, second], cached: true, pending: [2] });
  expect(offline.saveSemester).not.toHaveBeenCalled();
  const remote = remoteData([first, third]);
  const restarted = createSemesterService(local, key, remote);
  const result = jest.fn(); restarted.subscribeState(result);
  await restarted.refresh();
  expect(remote.saveSemester).toHaveBeenCalledWith(second);
  expect(result).toHaveBeenLastCalledWith({ status: 'ready', items: [first, second, third], cached: false, pending: [] });
  expect(await local.read(key)).toMatchObject({ hasConfirmed: true, changes: [] });
});

it('preserves a newer edit while an earlier semester write is waiting for its server acknowledgement', async () => {
  const local = storage();
  const remote = remoteData([]);
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const running = new Promise<void>((resolve) => { started = resolve; });
  remote.saveSemester.mockImplementationOnce(async (value) => { started(); await gate; remote.records.set(value.semester, value); });
  const service = createSemesterService(local, key, remote);
  await service.save(first);
  await running;
  const latest: SavedSemester = { ...first, courses: [{ name: 'Math', credits: 4, grade: 'E' }] };
  await service.save(latest);
  const sync = service.refresh();
  release();
  await sync;
  expect(remote.saveSemester).toHaveBeenCalledTimes(2);
  expect(remote.records.get(1)).toEqual(latest);
  expect(await local.read(key)).toMatchObject({ confirmed: [latest], changes: [] });
});

it('retains an offline semester deletion and removes the private server record on reconnect', async () => {
  const local = storage(); await local.write(key, [first, second]);
  const service = createSemesterService(local, key, offlineRemote());
  await service.remove(1);
  await expect(service.refresh()).rejects.toThrow('offline');
  const remote = remoteData([first, second]);
  const restarted = createSemesterService(local, key, remote);
  const seen = jest.fn(); restarted.subscribeState(seen);
  await restarted.refresh();
  expect(remote.deleteSemester).toHaveBeenCalledWith(1);
  expect(seen).toHaveBeenLastCalledWith({ status: 'ready', items: [second], cached: false, pending: [] });
});

it('allows a new locally saved semester when the initial fetch is unavailable and rejects invalid saves', async () => {
  const local = storage(); const remote = offlineRemote();
  const service = createSemesterService(local, key, remote);
  const seen = jest.fn(); service.subscribeState(seen);
  await expect(service.refresh()).rejects.toThrow('offline');
  expect(seen).toHaveBeenLastCalledWith({ status: 'unavailable', items: [], pending: [] });
  await service.save(first);
  expect(seen).toHaveBeenLastCalledWith({ status: 'ready', items: [first], cached: true, pending: [1] });
  await expect(service.save({ semester: 2, courses: [] })).rejects.toThrow('positive total credits');
  await expect(service.save({ semester: 2, courses: [{ name: 'Audit', credits: 0, grade: 'A' }] })).rejects.toThrow('positive total credits');
  await expect(service.save({ semester: 2, courses: [{ name: 'Math', credits: -1, grade: 'A' }] })).rejects.toThrow('positive total credits');
  expect(remote.saveSemester).not.toHaveBeenCalled();
});

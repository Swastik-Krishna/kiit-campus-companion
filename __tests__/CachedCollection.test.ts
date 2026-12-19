import { createCachedCollection } from '../src/services/CachedCollection';

const isLabel = (value: unknown): value is string => typeof value === 'string';

function makeStorage() {
  const records = new Map<string, unknown>();
  return {
    read: async (key: string) => records.get(key) ?? null,
    readPrefix: async () => [],
    write: async (key: string, value: unknown) => { records.set(key, value); },
    remove: async (key: string) => { records.delete(key); },
  };
}

it('retains the last fetched collection when the next refresh is offline', async () => {
  const storage = makeStorage();
  const fetch = jest.fn<Promise<string[]>, []>()
    .mockResolvedValueOnce(['Remote class'])
    .mockRejectedValue(new Error('offline'));

  const first = createCachedCollection(storage, 'student:timetable', ['Sample'], isLabel, fetch);
  await first.refresh();

  const restarted = createCachedCollection(storage, 'student:timetable', ['Sample'], isLabel, fetch);
  const receive = jest.fn();
  restarted.subscribe(receive);
  await expect(restarted.refresh()).rejects.toThrow('offline');
  expect(receive).toHaveBeenLastCalledWith(['Remote class']);
});

it('shows samples for an empty remote collection', async () => {
  const sample = ['Sample event'];
  const events = createCachedCollection(makeStorage(), 'events', sample, isLabel, async () => []);
  const receive = jest.fn();
  events.subscribe(receive);

  await events.refresh();

  expect(receive).toHaveBeenLastCalledWith(sample);
});

it('publishes sample data after checking an empty local cache', async () => {
  const storage = makeStorage();
  const sample = ['Sample event'];
  const events = createCachedCollection(storage, 'events', sample, isLabel, async () => []);
  const received = new Promise<readonly string[]>((resolve) => events.subscribe(resolve));
  await expect(received).resolves.toEqual(sample);
});

it('distinguishes an unavailable timetable from a confirmed empty or cached timetable', async () => {
  const storage = makeStorage();
  const fetch = jest.fn<Promise<string[]>, []>().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  const resource = createCachedCollection(storage, 'section-a', [], isLabel, fetch);
  const receive = jest.fn();
  resource.subscribeState(receive);
  await expect(resource.refresh()).rejects.toThrow('offline');
  expect(receive).toHaveBeenLastCalledWith({ status: 'unavailable', items: [] });
  await resource.refresh();
  expect(receive).toHaveBeenLastCalledWith({ status: 'ready', items: [], cached: false });
  const restarted = createCachedCollection(storage, 'section-a', [], isLabel, async () => { throw new Error('offline'); });
  const afterRestart = jest.fn();
  restarted.subscribeState(afterRestart);
  await expect(restarted.refresh()).rejects.toThrow('offline');
  expect(afterRestart).toHaveBeenLastCalledWith({ status: 'ready', items: [], cached: true });
});

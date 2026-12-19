import { createTimetableRequestService } from '../src/services/TimetableRequestService';

it('persists requests while offline and retries only the queued request after restarting', async () => {
  const local = new Map<string, unknown>();
  const storage = {
    read: async (key: string) => local.get(key) ?? null,
    write: async (key: string, value: unknown) => { local.set(key, value); },
    remove: async (key: string) => { local.delete(key); },
    readPrefix: async () => [],
  };
  const offline = jest.fn(async () => { throw new Error('offline'); });
  const first = createTimetableRequestService(storage, 'user:CSE_3_A', offline);
  await first.request();
  await expect(first.sync()).rejects.toThrow('offline');
  expect(local.get('user:CSE_3_A')).toBe('queued');
  const online = jest.fn(async () => 'request-id');
  const restarted = createTimetableRequestService(storage, 'user:CSE_3_A', online);
  const receive = jest.fn();
  restarted.subscribe(receive);
  await restarted.sync();
  expect(receive).toHaveBeenLastCalledWith('sent');
  expect(local.get('user:CSE_3_A')).toBe('sent');
  await restarted.request();
  await restarted.sync();
  expect(online).toHaveBeenCalledTimes(1);
  await createTimetableRequestService(storage, 'user:CSE_3_B', online).sync();
  expect(online).toHaveBeenCalledTimes(1);
});

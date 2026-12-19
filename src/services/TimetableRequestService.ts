import type { StorageService } from './StorageService';

export type RequestState = 'loading' | 'idle' | 'queued' | 'sent';

// Persist the request before sending it so a failed connection can be retried.
export function createTimetableRequestService(storage: typeof StorageService, key: string, send: () => Promise<string>) {
  let state: RequestState = 'loading';
  let loaded: Promise<void> | undefined;
  let sending: Promise<void> | undefined;
  let requesting: Promise<void> | undefined;
  const listeners = new Set<(value: RequestState) => void>();

  function publish(value: RequestState) {
    state = value;
    for (const listener of listeners) listener(value);
  }

  function load() {
    if (!loaded) loaded = storage.read(key).then((value) => {
      publish(value === 'queued' || value === 'sent' ? value : 'idle');
    }).catch((error) => { loaded = undefined; publish('idle'); throw error; });
    return loaded;
  }

  function sync() {
    if (!sending) sending = (async () => {
      await load();
      if (state !== 'queued') return;
      await send();
      await storage.write(key, 'sent');
      publish('sent');
    })().finally(() => { sending = undefined; });
    return sending;
  }

  function request() {
    if (!requesting) requesting = (async () => {
      await load();
      if (state === 'idle') {
        await storage.write(key, 'queued');
        publish('queued');
      }
      // Try now and retry on app resume or the normal refresh interval if offline.
      void sync().catch(() => {});
    })().finally(() => { requesting = undefined; });
    return requesting;
  }

  return {
    sync, request,
    subscribe(listener: (value: RequestState) => void) {
      listeners.add(listener);
      listener(state);
      void load().catch(() => {});
      return () => { listeners.delete(listener); };
    },
  };
}

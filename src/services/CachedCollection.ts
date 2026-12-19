import type { StorageService } from './StorageService';

export type CollectionState<T> =
  | { status: 'loading'; items: readonly T[] }
  | { status: 'unavailable'; items: readonly T[] }
  | { status: 'ready'; items: readonly T[]; cached: boolean };

export function createCachedCollection<T>(
  storage: typeof StorageService,
  key: string,
  sample: readonly T[],
  isRecord: (value: unknown) => value is T,
  fetch: () => Promise<T[]>,
) {
  const listeners = new Set<(value: readonly T[]) => void>();
  const stateListeners = new Set<(state: CollectionState<T>) => void>();
  let state: CollectionState<T> = { status: 'loading', items: [] };
  let cacheRead: Promise<void> | undefined;
  let inFlight: Promise<void> | undefined;

  function legacyItems() {
    return state.items.length ? state.items : sample;
  }

  function publish(next: CollectionState<T>) {
    state = next;
    for (const listener of stateListeners) listener(state);
    for (const listener of listeners) listener(legacyItems());
  }

  function loadCache() {
    if (!cacheRead) {
      cacheRead = storage.read(key).then((records) => {
        if (Array.isArray(records)) publish({ status: 'ready', items: records.filter(isRecord), cached: true });
      }).catch(() => {});
    }
    return cacheRead;
  }

  return {
    sample,
    subscribe(listener: (value: readonly T[]) => void) {
      listeners.add(listener);
      if (state.status !== 'loading') listener(legacyItems());
      else void loadCache().then(() => { if (state.status === 'loading' && listeners.has(listener)) listener(sample); });
      return () => { listeners.delete(listener); };
    },

    subscribeState(listener: (value: CollectionState<T>) => void) {
      stateListeners.add(listener);
      listener(state);
      void loadCache();
      return () => { stateListeners.delete(listener); };
    },

    refresh(): Promise<void> {
      if (inFlight) return inFlight;
      inFlight = (async () => {
        await loadCache();
        if (state.status === 'unavailable') publish({ status: 'loading', items: [] });
        try {
          const records = await fetch();
          await storage.write(key, records).catch(() => {});
          publish({ status: 'ready', items: records, cached: false });
        } catch (error) {
          publish(state.status === 'ready' ? { ...state, cached: true } : { status: 'unavailable', items: [] });
          throw error;
        }
      })().finally(() => { inFlight = undefined; });
      return inFlight;
    },
  };
}

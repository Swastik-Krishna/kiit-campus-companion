import type { RecentItem } from '../models/CampusRecords';
import { addRecentItem, isRecentItem } from '../utils/recordValidation';
import { createCachedCollection, type CollectionState } from './CachedCollection';
import type { createCampusActivityService } from './CampusActivityService';
import type { StorageService } from './StorageService';

export function createRecentCollection(storage: typeof StorageService, key: string, activity: ReturnType<typeof createCampusActivityService>, fetch: () => Promise<RecentItem[]>) {
  const remote = createCachedCollection(storage, key, [], isRecentItem, fetch);
  return {
    refresh: remote.refresh,
    subscribeState(listener: (state: CollectionState<RecentItem>) => void) {
      let state: CollectionState<RecentItem> = { status: 'loading', items: [] };
      let local: RecentItem[] = [];
      let active = true;
      let revision = 0;
      function publish() {
        if (!active) return;
        if (state.status === 'ready' || local.length) {
          const items = local.reduce((entries, item) => addRecentItem(entries, item), [...state.items]);
          listener({ status: 'ready', items, cached: state.status !== 'ready' || state.cached });
        } else listener(state);
      }
      function loadLocal() {
        const version = ++revision;
        void activity.localRecent().then((items) => {
          if (active && version === revision) { local = items; publish(); }
        }).catch(() => {});
      }
      const unsubscribeRemote = remote.subscribeState((value) => { state = value; publish(); });
      const unsubscribeLocal = activity.subscribe(loadLocal);
      loadLocal();
      return () => { active = false; unsubscribeRemote(); unsubscribeLocal(); };
    },
  };
}

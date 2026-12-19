import { useEffect, useState } from 'react';
import type { CollectionState } from '../services/CachedCollection';

export function useCampusCollection<T>(collection: {
  sample: readonly T[];
  subscribe(listener: (value: readonly T[]) => void): () => void;
}) {
  const [result, setResult] = useState<{ collection: typeof collection; value: readonly T[] }>();

  useEffect(() => collection.subscribe((value) => setResult({ collection, value })), [collection]);
  const loaded = result?.collection === collection;
  return { items: loaded ? result.value : collection.sample, isLoading: !loaded };
}

const loadingState = { status: 'loading', items: [] } as const;

export function useCampusRecordCollection<T>(collection: {
  subscribeState(listener: (state: CollectionState<T>) => void): () => void;
}): CollectionState<T> {
  type State = CollectionState<T>;
  const [result, setResult] = useState<{ collection: typeof collection; state: State }>();
  useEffect(() => collection.subscribeState((state) => setResult({ collection, state })), [collection]);
  return result?.collection === collection ? result.state : loadingState;
}

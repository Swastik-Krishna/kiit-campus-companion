import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useCampusData } from '../components/CampusDataProvider';

type Resource<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

function useNotesResource<T>(load: () => Promise<T>): Resource<T> {
  const { notes } = useCampusData();
  const [result, setResult] = useState<{ source: typeof load; resource: Resource<T> }>();

  useFocusEffect(useCallback(() => {
    let active = true;
    let latest = 0;
    function refresh() {
      const request = ++latest;
      load().then(
        (value) => { if (active && request === latest) setResult({ source: load, resource: { status: 'ready', value } }); },
        () => { if (active && request === latest) setResult({ source: load, resource: { status: 'error' } }); },
      );
    }
    const unsubscribe = notes.subscribe(refresh);
    refresh();
    return () => { active = false; unsubscribe(); };
  }, [load, notes]));

  return result?.source === load ? result.resource : { status: 'loading' };
}

export function useNotes() {
  const { notes } = useCampusData();
  return useNotesResource(notes.list);
}

export function useNote(id?: string) {
  const { notes } = useCampusData();
  const load = useCallback(() => id ? notes.get(id) : Promise.resolve(undefined), [id, notes]);
  return useNotesResource(load);
}

export function useLegacyNotes() {
  const { notes } = useCampusData();
  return useNotesResource(notes.hasLegacyNotes);
}

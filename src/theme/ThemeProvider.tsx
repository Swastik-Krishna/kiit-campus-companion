import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { StorageService } from '../services/StorageService';
import { isThemePreference, resolveTheme, ThemeContext, type ThemePreference } from './theme';

const preferenceKey = 'kiit-campus:appearance:v1';

export function ThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [ready, setReady] = useState(false);
  const pending = useRef<Promise<void>>(Promise.resolve());
  const system = useColorScheme();

  useEffect(() => {
    let active = true;
    void StorageService.read(preferenceKey).then((value) => {
      if (active && isThemePreference(value)) setPreference(value);
    }).catch(() => {}).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.dataset.theme = resolveTheme(preference, system);
    }
  }, [preference, system]);

  const changePreference = useCallback(async (value: ThemePreference) => {
    setPreference(value);
    const write = pending.current.then(() => StorageService.write(preferenceKey, value));
    pending.current = write.catch(() => {});
    await write;
  }, []);

  return <ThemeContext.Provider value={{ preference, ready, changePreference }}>{children}</ThemeContext.Provider>;
}

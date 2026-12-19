import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

export const themePreferences = ['system', 'light', 'dark'] as const;

export function isThemePreference(value: unknown): value is ThemePreference {
  return themePreferences.some((preference) => preference === value);
}

export function resolveTheme(preference: ThemePreference, systemScheme: 'light' | 'dark' | null | undefined) {
  return preference === 'system' ? systemScheme === 'dark' ? 'dark' : 'light' : preference;
}

type ThemeSettings = {
  preference: ThemePreference;
  ready: boolean;
  changePreference: (preference: ThemePreference) => Promise<void>;
};

export const ThemeContext = createContext<ThemeSettings>({
  preference: 'system',
  ready: false,
  changePreference: async () => {},
});

const shared = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  typography: {
    display: { fontFamily: 'SpaceGroteskBold', fontSize: 40, letterSpacing: -1.2 },
    displayCompact: { fontFamily: 'SpaceGroteskBold', fontSize: 32, letterSpacing: -0.8 },
    tab: { fontFamily: 'InterSemiBold', fontSize: 11 },
    title: { fontFamily: 'SpaceGroteskBold', fontSize: 23, letterSpacing: -0.35 },
    heading: { fontFamily: 'SpaceGroteskBold', fontSize: 18, letterSpacing: -0.15 },
    body: { fontFamily: 'InterRegular', fontSize: 15, lineHeight: 23 },
    label: { fontFamily: 'InterSemiBold', fontSize: 13 },
  },
} as const;

const palettes = {
  light: {
    background: '#f2f3f8',
    surface: '#ffffff',
    text: '#171925',
    muted: '#565c6e',
    border: '#e2e5ef',
    inputBorder: '#7e8599',
    error: '#a12424',
    accent: '#3730a3',
    accentSurface: '#e5e7fb',
    control: '#f5f5fb',
    hero: '#3730a3',
    onHero: '#ffffff',
    heroSecondary: '#e0e7ff',
    heroControl: '#ffffff',
    skeleton: '#e6e8f0',
    eventSurface: '#f6e7f0',
    eventInk: '#942451',
    paperSurface: '#e1f1e9',
    paperInk: '#18603c',
    gradeSurface: '#fbf0d5',
    gradeInk: '#885014',
  },
  dark: {
    background: '#171922',
    surface: '#222532',
    text: '#f5f5fc',
    muted: '#c1c6d7',
    border: '#3a3e51',
    inputBorder: '#8d93ad',
    error: '#ffaaa2',
    accent: '#c4c9ff',
    accentSurface: '#333755',
    control: '#2a2e40',
    hero: '#3730a3',
    onHero: '#ffffff',
    heroSecondary: '#e0e7ff',
    heroControl: '#ffffff',
    skeleton: '#3a3e51',
    eventSurface: '#4b2f43',
    eventInk: '#f5b9d6',
    paperSurface: '#29453c',
    paperInk: '#a8e8c4',
    gradeSurface: '#4c402e',
    gradeInk: '#f6d696',
  },
} as const;

export function useTheme() {
  const settings = useContext(ThemeContext);
  const scheme = resolveTheme(settings.preference, useColorScheme());
  return { ...shared, colors: palettes[scheme], isDark: scheme === 'dark', ...settings };
}

import { isThemePreference, resolveTheme } from '../src/theme/theme';

describe('theme preferences', () => {
  it('uses the device appearance for the system option', () => {
    expect(resolveTheme('system', 'light')).toBe('light');
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', null)).toBe('light');
  });

  it('respects a manual preference regardless of the system', () => {
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
  });

  it('rejects invalid stored preference values', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference('blue')).toBe(false);
  });
});

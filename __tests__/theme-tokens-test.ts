import { darkTheme, DEFAULT_THEME_MODE, lightTheme } from '@/theme/tokens';

describe('theme tokens', () => {
  test('uses dark mode as the application default', () => {
    expect(DEFAULT_THEME_MODE).toBe('dark');
  });

  test('dark and light themes expose the same semantic tokens', () => {
    expect(Object.keys(darkTheme).sort()).toEqual(Object.keys(lightTheme).sort());
  });

  test('semantic state colors are not reused as the primary accent', () => {
    for (const theme of [darkTheme, lightTheme]) {
      expect(theme.success).not.toBe(theme.accent);
      expect(theme.warning).not.toBe(theme.accent);
      expect(theme.error).not.toBe(theme.accent);
    }
  });
});

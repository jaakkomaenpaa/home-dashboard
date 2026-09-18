export type ThemeMode = 'dark' | 'light';

export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

export type ThemeTokens = {
  background: string;
  panel: string;
  panelMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentMuted: string;
  success: string;
  warning: string;
  error: string;
};

export const darkTheme: ThemeTokens = {
  background: '#08111a',
  panel: '#0d1823',
  panelMuted: '#111f2c',
  border: '#243444',
  textPrimary: '#f3f7fb',
  textSecondary: '#9eafc2',
  accent: '#2684ff',
  accentMuted: '#143c68',
  success: '#2dcc70',
  warning: '#f4b942',
  error: '#ef5b62',
};

export const lightTheme: ThemeTokens = {
  background: '#eef3f7',
  panel: '#ffffff',
  panelMuted: '#f5f8fa',
  border: '#ced8e2',
  textPrimary: '#12202d',
  textSecondary: '#5d6d7c',
  accent: '#1268d8',
  accentMuted: '#d9eaff',
  success: '#148a4b',
  warning: '#a96700',
  error: '#c53a43',
};

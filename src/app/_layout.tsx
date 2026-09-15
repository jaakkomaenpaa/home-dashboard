import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppShell } from '@/components/AppShell';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

function RootContent() {
  const { mode } = useTheme();

  return (
    <AppShell>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Slot />
    </AppShell>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootContent />
    </ThemeProvider>
  );
}

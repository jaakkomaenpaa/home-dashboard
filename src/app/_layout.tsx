import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppShell } from '@/components/AppShell';
import { DatabaseProvider } from '@/db/DatabaseContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

function RootContent() {
  const { mode } = useTheme();

  return (
    <DatabaseProvider>
      <AppShell>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Slot />
      </AppShell>
    </DatabaseProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootContent />
    </ThemeProvider>
  );
}

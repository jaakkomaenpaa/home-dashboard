import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppShell } from '@/components/AppShell';
import { DatabaseProvider } from '@/db/DatabaseContext';
import { MotionListenerProvider } from '@/integrations/motion/MotionListenerContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

function RootContent() {
  const { mode } = useTheme();

  return (
    <DatabaseProvider>
      <MotionListenerProvider>
        <AppShell>
          <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
          <Slot />
        </AppShell>
      </MotionListenerProvider>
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

import { useKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppShell } from '@/components/AppShell';
import { DatabaseProvider } from '@/db/DatabaseContext';
import { MotionListenerProvider } from '@/integrations/motion/MotionListenerContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

function RootContent() {
  const { mode } = useTheme();
  useKeepAwake('home-hub-dedicated-tablet');

  return (
    <DatabaseProvider>
      <MotionListenerProvider>
        <AppShell>
          <StatusBar hidden style={mode === 'dark' ? 'light' : 'dark'} />
          <NavigationBar hidden style={mode === 'dark' ? 'dark' : 'light'} />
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

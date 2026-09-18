import { useKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import ExpoDedicatedDevice from '../../modules/expo-dedicated-device/src/ExpoDedicatedDeviceModule';
import { AppShell } from '@/components/AppShell';
import { DatabaseProvider } from '@/db/DatabaseContext';
import { MotionListenerProvider } from '@/integrations/motion/MotionListenerContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

function RootContent() {
  const { mode } = useTheme();
  useKeepAwake('home-hub-dedicated-tablet');

  useEffect(() => {
    const hideSystemBars = () => {
      const hide = ExpoDedicatedDevice.hideSystemBars;
      if (typeof hide === 'function') {
        void hide.call(ExpoDedicatedDevice).catch(() => undefined);
      }
    };
    hideSystemBars();
    const focusSettledTimer = setTimeout(hideSystemBars, 750);
    const startupSettledTimer = setTimeout(hideSystemBars, 2_500);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        hideSystemBars();
        setTimeout(hideSystemBars, 750);
      }
    });
    return () => {
      clearTimeout(focusSettledTimer);
      clearTimeout(startupSettledTimer);
      subscription.remove();
    };
  }, []);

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

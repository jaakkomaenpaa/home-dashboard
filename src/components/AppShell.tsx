import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentProps, PropsWithChildren } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { navigationRoutes } from '@/navigation/routes';
import { useTheme } from '@/theme/ThemeContext';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const navigationIcons: Record<string, IconName> = {
  Overview: 'view-dashboard',
  Lights: 'lightbulb-outline',
  Alarms: 'alarm',
  Weather: 'weather-cloudy',
  Transit: 'bus',
  Settings: 'cog',
};

export function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, theme, toggleTheme } = useTheme();

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.layout}>
        <View style={[styles.sidebar, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <View style={styles.brandBlock}>
            <MaterialCommunityIcons color={theme.textPrimary} name="home" size={34} />
            <Text style={[styles.brand, { color: theme.textPrimary }]}>Home Hub</Text>
          </View>
          <View accessibilityRole="tablist" style={styles.navigation}>
            {navigationRoutes.map((route) => {
              const routePath = route.href.toString();
              const isActive =
                routePath === '/' ? pathname === '/' : pathname.startsWith(routePath);

              return (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  key={route.label}
                  onPress={() => router.push(route.href)}
                  style={({ pressed }) => [
                    styles.navigationItem,
                    isActive && {
                      backgroundColor: theme.accentMuted,
                      borderColor: theme.accent,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.navigationItemContent}>
                    <MaterialCommunityIcons
                      color={isActive ? '#70a9ff' : theme.textSecondary}
                      name={navigationIcons[route.label]}
                      size={25}
                      style={styles.navigationIcon}
                    />
                    <Text
                      style={[
                        styles.navigationLabel,
                        {
                          color: isActive ? theme.textPrimary : theme.textSecondary,
                          fontWeight: isActive ? '700' : '500',
                        },
                      ]}
                    >
                      {route.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityLabel={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`}
            accessibilityRole="button"
            onPress={toggleTheme}
            style={({ pressed }) => [styles.themeButton, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons
              color={theme.textSecondary}
              name={mode === 'dark' ? 'weather-night' : 'white-balance-sunny'}
              size={24}
            />
            <Text style={[styles.themeButtonText, { color: theme.textSecondary }]}>
              {mode === 'dark' ? 'Dark mode' : 'Light mode'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.content}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  layout: { flex: 1, flexDirection: 'row' },
  sidebar: { width: 192, borderRightWidth: 1, paddingBottom: 20 },
  brandBlock: { alignItems: 'center', height: 112, justifyContent: 'center' },
  brand: { fontSize: 21, fontWeight: '700', marginTop: 7 },
  navigation: { flex: 1, gap: 4 },
  navigationItem: {
    minHeight: 64,
    borderLeftWidth: 4,
    borderColor: 'transparent',
    justifyContent: 'center',
    width: '100%',
  },
  navigationItemContent: { alignItems: 'center', flexDirection: 'row', paddingHorizontal: 20 },
  navigationIcon: { marginRight: 19 },
  navigationLabel: { fontSize: 16 },
  themeButton: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 48,
    marginHorizontal: 20,
    paddingHorizontal: 2,
  },
  themeButtonText: { fontSize: 14, fontWeight: '500', marginLeft: 16 },
  pressed: { opacity: 0.72 },
  content: { flex: 1 },
});

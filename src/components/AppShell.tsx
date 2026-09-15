import { PropsWithChildren } from 'react';
import { Link, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { navigationRoutes } from '@/navigation/routes';
import { useTheme } from '@/theme/ThemeContext';

export function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { mode, theme, toggleTheme } = useTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
    >
      <View style={styles.layout}>
        <View
          style={[
            styles.sidebar,
            { backgroundColor: theme.panel, borderColor: theme.border },
          ]}
        >
          <View>
            <Text style={[styles.brandMark, { color: theme.accent }]}>⌂</Text>
            <Text style={[styles.brand, { color: theme.textPrimary }]}>
              Home Hub
            </Text>
          </View>
          <View accessibilityRole="tablist" style={styles.navigation}>
            {navigationRoutes.map((route) => {
              const routePath = route.href.toString();
              const isActive =
                routePath === '/'
                  ? pathname === '/'
                  : pathname.startsWith(routePath);

              return (
                <Link key={route.label} href={route.href} asChild>
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    style={({ pressed }) => [
                      styles.navigationItem,
                      isActive && {
                        backgroundColor: theme.accentMuted,
                        borderColor: theme.accent,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.navigationLabel,
                        {
                          color: isActive
                            ? theme.textPrimary
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {route.label}
                    </Text>
                  </Pressable>
                </Link>
              );
            })}
          </View>
          <Pressable
            accessibilityLabel={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`}
            accessibilityRole="button"
            onPress={toggleTheme}
            style={({ pressed }) => [
              styles.themeButton,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[styles.themeButtonText, { color: theme.textSecondary }]}
            >
              {mode === 'dark' ? '☾  Dark mode' : '☀  Light mode'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.content}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  layout: { flex: 1, flexDirection: 'row' },
  sidebar: {
    width: 192,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  brandMark: { fontSize: 32, lineHeight: 34, fontWeight: '700' },
  brand: { fontSize: 21, fontWeight: '700', marginTop: 4 },
  navigation: { flex: 1, gap: 6, marginTop: 28 },
  navigationItem: {
    minHeight: 48,
    justifyContent: 'center',
    borderLeftWidth: 3,
    borderColor: 'transparent',
    borderRadius: 7,
    paddingHorizontal: 14,
  },
  navigationLabel: { fontSize: 16, fontWeight: '600' },
  themeButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  themeButtonText: { fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.72 },
  content: { flex: 1 },
});

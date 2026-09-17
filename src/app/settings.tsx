import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiagnosticsSettings } from '@/features/settings/DiagnosticsSettings';
import { MotionSettings } from '@/features/settings/MotionSettings';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import { SpotifySettings } from '@/features/settings/SpotifySettings';
import { useMotionListener } from '@/integrations/motion/MotionListenerContext';
import { useTheme } from '@/theme/ThemeContext';

const categoryIds = [
  'general',
  'appearance',
  'weather',
  'transit',
  'spotify',
  'wiz',
  'motion',
  'backup',
  'diagnostics',
  'about',
] as const;
type CategoryId = (typeof categoryIds)[number];

const categoryLabels: Record<CategoryId, string> = {
  general: 'General',
  appearance: 'Appearance',
  weather: 'Weather',
  transit: 'Transit',
  spotify: 'Spotify',
  wiz: 'WiZ',
  motion: 'Motion Sensor',
  backup: 'Backup',
  diagnostics: 'Diagnostics / System',
  about: 'About',
};

export default function SettingsScreen() {
  const { theme } = useTheme();
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('general');
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View
        style={[styles.categories, { backgroundColor: theme.panel, borderColor: theme.border }]}
      >
        <Text style={[styles.title, { color: theme.textPrimary }]}>Settings</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Home Hub configuration
        </Text>
        <View style={styles.categoryList}>
          {categoryIds.map((category) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: selectedCategory === category }}
              key={category}
              onPress={() => setSelectedCategory(category)}
              style={[
                styles.category,
                selectedCategory === category && {
                  backgroundColor: theme.accentMuted,
                  borderColor: theme.accent,
                },
              ]}
            >
              <Text
                style={{
                  color: selectedCategory === category ? theme.textPrimary : theme.textSecondary,
                  fontWeight: '600',
                }}
              >
                {categoryLabels[category]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} style={styles.contentScroll}>
        <CategoryContent category={selectedCategory} />
      </ScrollView>
    </View>
  );
}

function CategoryContent({ category }: { category: CategoryId }) {
  const { mode, theme, toggleTheme } = useTheme();
  const motion = useMotionListener();
  if (category === 'general') {
    return (
      <SettingsPanel title="General" description="Application and dedicated-tablet status">
        <Info label="App version" value={Constants.expoConfig?.version ?? 'Unknown'} />
        <Info label="Platform" value="Android tablet · landscape" />
        <Info label="Clock" value="24-hour · seconds enabled" />
        <Info label="Operating mode" value="Foreground application" />
        <Text style={{ color: theme.textSecondary }}>
          Keep-awake, kiosk mode, launch-on-boot, and process recovery are implemented in Phase 13.
        </Text>
      </SettingsPanel>
    );
  }
  if (category === 'appearance') {
    return (
      <SettingsPanel title="Appearance" description="Calm, high-contrast control-panel theme">
        <Info label="Current theme" value={mode === 'dark' ? 'Dark' : 'Light'} />
        <Action
          label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`}
          onPress={toggleTheme}
        />
      </SettingsPanel>
    );
  }
  if (category === 'weather') {
    return (
      <SettingsPanel title="Weather" description="Open-Meteo current, hourly, and daily forecasts">
        <Info label="Provider" value="Open-Meteo · no API key" />
        <Info label="Refresh" value="15 minutes with stale-cache fallback" />
        <Action
          label="Configure location and test weather"
          onPress={() => router.push('/weather')}
        />
      </SettingsPanel>
    );
  }
  if (category === 'transit') {
    return (
      <SettingsPanel title="Transit" description="Digitransit / Nysse realtime departures">
        <Info label="Provider" value="Digitransit Routing v2 · Waltti" />
        <Info label="Refresh" value="45 seconds with stale-cache fallback" />
        <Action
          label="Manage API key, stops, filters, and row count"
          onPress={() => router.push('/transit')}
        />
      </SettingsPanel>
    );
  }
  if (category === 'spotify') return <SpotifySettings />;
  if (category === 'wiz') {
    return (
      <SettingsPanel title="WiZ" description="Local bulbs, groups, scenes, and reachability">
        <Action label="Manage WiZ lights" onPress={() => router.push('/lights')} />
      </SettingsPanel>
    );
  }
  if (category === 'motion') return <MotionSettings />;
  if (category === 'backup') {
    return (
      <SettingsPanel title="Backup" description="Configuration export and restore">
        <Text style={{ color: theme.textSecondary }}>
          Versioned backup export, validation, import, and optional encrypted secret backup are
          implemented in Phase 12.
        </Text>
      </SettingsPanel>
    );
  }
  if (category === 'diagnostics') return <DiagnosticsSettings />;
  return (
    <SettingsPanel title="About Home Hub">
      <Info label="Version" value={Constants.expoConfig?.version ?? 'Unknown'} />
      <Info label="Database" value="Local SQLite · no custom backend" />
      <Info label="Weather data" value="Open-Meteo · CC BY 4.0 · GeoNames" />
      <Info label="Transit data" value="Digitransit / Nysse" />
      <Info
        label="Motion listener"
        value={`${motion.health.isRunning ? 'Running' : 'Stopped'} on port ${motion.health.port}`}
      />
      <Text style={{ color: theme.textSecondary }}>
        Personal wall-mounted Android home-control application built with Expo, React Native, and
        TypeScript.
      </Text>
    </SettingsPanel>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={{ color: theme.textSecondary, width: 170 }}>{label}</Text>
      <Text style={{ color: theme.textPrimary, flex: 1, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

function Action({ label, onPress }: { label: string; onPress(): void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, { borderColor: theme.border }]}
    >
      <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row' },
  categories: { borderRightWidth: 1, padding: 18, width: 235 },
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 4 },
  categoryList: { gap: 4, marginTop: 22 },
  category: {
    borderLeftWidth: 3,
    borderRadius: 6,
    borderColor: 'transparent',
    justifyContent: 'center',
    minHeight: 47,
    paddingHorizontal: 12,
  },
  contentScroll: { flex: 1 },
  content: { padding: 22 },
  infoRow: { alignItems: 'center', flexDirection: 'row', minHeight: 34 },
  action: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
});

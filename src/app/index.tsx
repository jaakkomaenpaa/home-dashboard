import { ScrollView, StyleSheet, Text } from 'react-native';

import { WeatherOverviewWidget } from '@/features/weather/WeatherOverviewWidget';
import { TransitOverviewWidget } from '@/features/transit/TransitOverviewWidget';
import { useTheme } from '@/theme/ThemeContext';

export default function OverviewScreen() {
  const { theme } = useTheme();
  return (
    <ScrollView contentContainerStyle={styles.screen} style={{ backgroundColor: theme.background }}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>Overview</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Your home at a glance</Text>
      <WeatherOverviewWidget />
      <TransitOverviewWidget />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24 },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
});

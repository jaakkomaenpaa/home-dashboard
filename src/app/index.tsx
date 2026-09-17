import { StyleSheet, View } from 'react-native';

import { ClockHeader } from '@/features/overview/ClockHeader';
import { FavoriteLightsWidget } from '@/features/overview/FavoriteLightsWidget';
import { UpcomingAlarmWidget } from '@/features/overview/UpcomingAlarmWidget';
import { TransitOverviewWidget } from '@/features/transit/TransitOverviewWidget';
import { WeatherOverviewWidget } from '@/features/weather/WeatherOverviewWidget';
import { useTheme } from '@/theme/ThemeContext';

export default function OverviewScreen() {
  const { theme } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ClockHeader />
      <View style={styles.dashboard}>
        <View style={styles.mainColumn}>
          <View style={styles.weatherRow}>
            <WeatherOverviewWidget />
          </View>
          <View style={styles.transitRow}>
            <TransitOverviewWidget />
          </View>
        </View>
        <View style={styles.sideColumn}>
          <FavoriteLightsWidget />
          <UpcomingAlarmWidget />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingBottom: 14 },
  dashboard: { flex: 1, flexDirection: 'row', gap: 12 },
  mainColumn: { flex: 1.9, gap: 12 },
  sideColumn: { flex: 1, gap: 12 },
  weatherRow: { flex: 0.82 },
  transitRow: { flex: 1.18 },
});

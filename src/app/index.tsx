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
      <View style={styles.topRow}>
        <View style={styles.clockColumn}>
          <ClockHeader />
        </View>
        <View style={styles.weatherColumn}>
          <WeatherOverviewWidget />
        </View>
      </View>
      <View style={styles.bottomRow}>
        <View style={styles.transitColumn}>
          <TransitOverviewWidget />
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
  screen: { flex: 1, gap: 14, padding: 16 },
  topRow: { flexDirection: 'row', gap: 14, height: 205 },
  clockColumn: { flex: 0.72 },
  weatherColumn: { flex: 1.28 },
  bottomRow: { flex: 1, flexDirection: 'row', gap: 14 },
  transitColumn: { flex: 1 },
  sideColumn: { flex: 1.08, gap: 14 },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { useDatabase } from '@/db/DatabaseContext';
import { useTheme } from '@/theme/ThemeContext';

import { useWeather } from './useWeather';

export function WeatherOverviewWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { snapshot, isLoading, error, refresh } = useWeather(database);

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Weather</Text>
          <Text style={{ color: theme.textSecondary }}>
            {snapshot?.forecast.location.label ?? 'Tampere, Finland'}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/weather')}>
          <Text style={{ color: theme.accent, fontWeight: '700' }}>Details</Text>
        </Pressable>
      </View>
      {snapshot === null ? (
        <Text style={{ color: error === null ? theme.textSecondary : theme.error }}>
          {isLoading ? 'Loading weather…' : (error ?? 'Weather unavailable')}
        </Text>
      ) : (
        <>
          <View style={styles.currentRow}>
            <Text style={[styles.temperature, { color: theme.textPrimary }]}>
              {formatTemperature(snapshot.forecast.current.temperatureCelsius)}
            </Text>
            <View style={styles.currentDetail}>
              <Text style={[styles.condition, { color: theme.textPrimary }]}>
                {snapshot.forecast.current.condition}
              </Text>
              <Text style={{ color: theme.textSecondary }}>
                Feels like {formatTemperature(snapshot.forecast.current.apparentTemperatureCelsius)}{' '}
                · Rain {formatPercent(snapshot.forecast.current.precipitationProbabilityPercent)}
              </Text>
            </View>
          </View>
          <View style={styles.hourlyRow}>
            {futureHours(snapshot.forecast.hourly, snapshot.forecast.current.time)
              .slice(0, 6)
              .map((hour) => (
                <View key={hour.time} style={styles.hour}>
                  <Text style={{ color: theme.textSecondary }}>{hour.time.slice(11, 16)}</Text>
                  <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                    {formatTemperature(hour.temperatureCelsius)}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {formatPercent(hour.precipitationProbabilityPercent)}
                  </Text>
                </View>
              ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => void refresh(true)}>
            <Text style={{ color: snapshot.isStale ? theme.warning : theme.textSecondary }}>
              {snapshot.isStale ? 'Stale · ' : ''}Updated{' '}
              {new Date(snapshot.forecast.fetchedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
              {snapshot.lastError === null ? '' : ` · ${snapshot.lastError}`} · Tap to refresh
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export function futureHours<T extends { time: string }>(hours: T[], referenceTime: string): T[] {
  return hours.filter((hour) => hour.time >= referenceTime.slice(0, 16));
}
export function formatTemperature(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)}°`;
}
export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)}%`;
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, gap: 14, marginTop: 20, maxWidth: 900, padding: 20 },
  header: { alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '700' },
  currentRow: { alignItems: 'center', flexDirection: 'row', gap: 18 },
  temperature: { fontSize: 48, fontWeight: '700' },
  currentDetail: { flex: 1, gap: 4 },
  condition: { fontSize: 20, fontWeight: '700' },
  hourlyRow: { flexDirection: 'row', gap: 8 },
  hour: { flex: 1, gap: 3 },
});

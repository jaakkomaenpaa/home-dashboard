import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { useTheme } from '@/theme/ThemeContext';

import { useWeather } from './useWeather';

export function WeatherOverviewWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { snapshot, isLoading, error, refresh } = useWeather(database);
  const forecast = snapshot?.forecast;

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.push('/weather')} style={styles.location}>
          <MaterialCommunityIcons color={theme.accent} name="map-marker" size={24} />
          <Text numberOfLines={1} style={[styles.locationLabel, { color: theme.textPrimary }]}>
            {forecast?.location.label ?? 'Tampere, Finland'}
          </Text>
        </Pressable>
        {forecast !== undefined && (
          <Pressable accessibilityRole="button" onPress={() => void refresh(true)}>
            <Text style={{ color: snapshot?.isStale ? theme.warning : theme.textSecondary }}>
              {snapshot?.isStale ? 'Stale · ' : ''}Updated{' '}
              {new Date(forecast.fetchedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
              {'  '}
              <Text style={{ color: snapshot?.isStale ? theme.warning : theme.success }}>●</Text>
            </Text>
          </Pressable>
        )}
      </View>
      {forecast === undefined ? (
        <Text style={{ color: error === null ? theme.textSecondary : theme.error }}>
          {isLoading ? 'Loading weather…' : (error ?? 'Weather unavailable')}
        </Text>
      ) : (
        <View style={styles.body}>
          <View style={styles.current}>
            <View style={styles.currentSummary}>
              <MaterialCommunityIcons
                color={theme.textPrimary}
                name={weatherIcon(forecast.current.conditionCode)}
                size={58}
              />
              <View>
                <Text style={[styles.temperature, { color: theme.textPrimary }]}>
                  {formatTemperature(forecast.current.temperatureCelsius, true)}
                </Text>
                <Text numberOfLines={1} style={[styles.condition, { color: theme.textPrimary }]}>
                  {forecast.current.condition}
                </Text>
              </View>
            </View>
            <View style={styles.metrics}>
              <Metric
                icon="thermometer"
                label={`Feels like ${formatTemperature(forecast.current.apparentTemperatureCelsius)}`}
              />
              <Metric
                icon="weather-pouring"
                label={`Precip. chance ${formatPercent(forecast.current.precipitationProbabilityPercent)}`}
              />
              <Metric
                icon="water-outline"
                label={`Humidity ${formatPercent(forecast.current.relativeHumidityPercent)}`}
              />
              <Metric
                icon="weather-windy"
                label={`Wind ${formatWind(forecast.current.windSpeedMetersPerSecond)}`}
              />
            </View>
          </View>
          <View style={styles.hourlyRow}>
            {futureHours(forecast.hourly, forecast.current.time)
              .slice(0, 6)
              .map((hour) => (
                <View key={hour.time} style={[styles.hour, { borderColor: theme.border }]}>
                  <Text style={{ color: theme.textSecondary }}>{hour.time.slice(11, 16)}</Text>
                  <MaterialCommunityIcons
                    color={theme.textPrimary}
                    name={weatherIcon(hour.conditionCode)}
                    size={27}
                  />
                  <Text style={[styles.hourTemperature, { color: theme.textPrimary }]}>
                    {formatTemperature(hour.temperatureCelsius)}
                  </Text>
                </View>
              ))}
          </View>
        </View>
      )}
      {snapshot?.lastError !== null && snapshot?.lastError !== undefined && (
        <Text numberOfLines={1} style={{ color: theme.warning, fontSize: 11 }}>
          {snapshot.lastError}
        </Text>
      )}
    </View>
  );
}

function Metric({
  icon,
  label,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.metric}>
      <MaterialCommunityIcons color={theme.textSecondary} name={icon} size={17} />
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function futureHours<T extends { time: string }>(hours: T[], referenceTime: string): T[] {
  return hours.filter((hour) => hour.time >= referenceTime.slice(0, 16));
}

export function formatTemperature(value: number | null, unit = false): string {
  return value === null ? '—' : `${Math.round(value)}°${unit ? 'C' : ''}`;
}

export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)}%`;
}

function formatWind(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)} m/s`;
}

function weatherIcon(code: number): React.ComponentProps<typeof MaterialCommunityIcons>['name'] {
  if (code === 0) return 'weather-sunny';
  if (code <= 3) return 'weather-partly-cloudy';
  if (code === 45 || code === 48) return 'weather-fog';
  if (code >= 95) return 'weather-lightning-rainy';
  if (code >= 71 && code <= 77) return 'weather-snowy';
  return 'weather-rainy';
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, flex: 1, padding: 14 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  location: { alignItems: 'center', flexDirection: 'row', gap: 7, maxWidth: '58%' },
  locationLabel: { fontSize: 17, fontWeight: '700' },
  body: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 14, marginTop: 8 },
  current: { flex: 1.05, gap: 7 },
  currentSummary: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  temperature: { fontSize: 37, fontWeight: '700', lineHeight: 42 },
  condition: { fontSize: 14, maxWidth: 130 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  metric: { alignItems: 'center', flexDirection: 'row', gap: 4, width: '50%' },
  hourlyRow: { flex: 1.35, flexDirection: 'row', gap: 5 },
  hour: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    flex: 1,
    gap: 6,
    justifyContent: 'center',
    minWidth: 0,
    paddingVertical: 8,
  },
  hourTemperature: { fontSize: 15, fontWeight: '700' },
});

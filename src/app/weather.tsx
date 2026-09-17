import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { WeatherLocation } from '@/domain/weather/types';
import {
  formatPercent,
  formatTemperature,
  futureHours,
} from '@/features/weather/WeatherOverviewWidget';
import { useWeather } from '@/features/weather/useWeather';
import { useTheme } from '@/theme/ThemeContext';

export default function WeatherScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { service, snapshot, isLoading, error, refresh, selectLocation } = useWeather(database);
  const [locationQuery, setLocationQuery] = useState('');
  const [locationResults, setLocationResults] = useState<WeatherLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchLocations = async () => {
    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await service.searchLocations(locationQuery);
      setLocationResults(results);
      if (results.length === 0) setSearchError('No matching locations found.');
    } catch (reason: unknown) {
      setSearchError(reason instanceof Error ? reason.message : 'Location search failed');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.screen} style={{ backgroundColor: theme.background }}>
      <View style={styles.pageHeader}>
        <View>
          <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>Weather</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {snapshot?.forecast.location.label ?? 'Current conditions and forecast'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={isLoading}
          onPress={() => void refresh(true)}
          style={[
            styles.refreshButton,
            { borderColor: theme.border },
            isLoading && styles.disabled,
          ]}
        >
          <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </Text>
        </Pressable>
      </View>

      {snapshot === null ? (
        <Panel title="Weather unavailable">
          <Text style={{ color: error === null ? theme.textSecondary : theme.error }}>
            {isLoading ? 'Loading forecast…' : (error ?? 'No forecast has been cached yet.')}
          </Text>
        </Panel>
      ) : (
        <View style={styles.columns}>
          <View style={styles.primaryColumn}>
            <Panel title="Current conditions">
              <View style={styles.currentRow}>
                <Text style={[styles.temperature, { color: theme.textPrimary }]}>
                  {formatTemperature(snapshot.forecast.current.temperatureCelsius)}
                </Text>
                <View style={styles.currentText}>
                  <Text style={[styles.condition, { color: theme.textPrimary }]}>
                    {snapshot.forecast.current.condition}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    Feels like{' '}
                    {formatTemperature(snapshot.forecast.current.apparentTemperatureCelsius)} · Rain{' '}
                    {formatPercent(snapshot.forecast.current.precipitationProbabilityPercent)}
                  </Text>
                </View>
              </View>
              <View style={styles.metrics}>
                <Metric
                  label="Humidity"
                  value={formatPercent(snapshot.forecast.current.relativeHumidityPercent)}
                />
                <Metric
                  label="Wind"
                  value={formatWind(
                    snapshot.forecast.current.windSpeedMetersPerSecond,
                    snapshot.forecast.current.windDirectionDegrees,
                  )}
                />
                <Metric
                  label="Pressure"
                  value={formatPressure(snapshot.forecast.current.pressureHectopascals)}
                />
                <Metric
                  label="Visibility"
                  value={formatVisibility(snapshot.forecast.current.visibilityMeters)}
                />
              </View>
              <Text style={{ color: snapshot.isStale ? theme.warning : theme.textSecondary }}>
                {snapshot.isStale ? 'Stale cached forecast · ' : ''}Updated{' '}
                {new Date(snapshot.forecast.fetchedAt).toLocaleString()}
                {snapshot.lastError === null ? '' : ` · ${snapshot.lastError}`}
              </Text>
            </Panel>
            <Panel title="Hourly forecast">
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.hourlyRow}>
                  {futureHours(snapshot.forecast.hourly, snapshot.forecast.current.time)
                    .slice(0, 24)
                    .map((hour) => (
                      <View
                        key={hour.time}
                        style={[styles.hourCard, { backgroundColor: theme.panelMuted }]}
                      >
                        <Text style={{ color: theme.textSecondary }}>
                          {hour.time.slice(11, 16)}
                        </Text>
                        <Text style={[styles.hourTemperature, { color: theme.textPrimary }]}>
                          {formatTemperature(hour.temperatureCelsius)}
                        </Text>
                        <Text numberOfLines={2} style={{ color: theme.textSecondary }}>
                          {hour.condition}
                        </Text>
                        <Text style={{ color: theme.accent }}>
                          Rain {formatPercent(hour.precipitationProbabilityPercent)}
                        </Text>
                      </View>
                    ))}
                </View>
              </ScrollView>
            </Panel>
          </View>
          <View style={styles.secondaryColumn}>
            <Panel title="Upcoming days">
              {snapshot.forecast.daily.map((day) => (
                <View key={day.date} style={[styles.dayRow, { borderColor: theme.border }]}>
                  <View style={styles.dayDescription}>
                    <Text style={[styles.dayTitle, { color: theme.textPrimary }]}>
                      {formatForecastDate(day.date)}
                    </Text>
                    <Text style={{ color: theme.textSecondary }}>{day.condition}</Text>
                  </View>
                  <Text style={{ color: theme.accent }}>
                    {formatPercent(day.precipitationProbabilityPercent)}
                  </Text>
                  <Text style={[styles.dayTemperature, { color: theme.textPrimary }]}>
                    {formatTemperature(day.maximumTemperatureCelsius)} /{' '}
                    {formatTemperature(day.minimumTemperatureCelsius)}
                  </Text>
                </View>
              ))}
              {snapshot.forecast.daily[0] !== undefined && (
                <Text style={{ color: theme.textSecondary }}>
                  Sunrise {formatClock(snapshot.forecast.daily[0].sunrise)} · Sunset{' '}
                  {formatClock(snapshot.forecast.daily[0].sunset)}
                </Text>
              )}
            </Panel>
          </View>
        </View>
      )}

      <Panel title="Weather location">
        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Weather location search"
            onChangeText={setLocationQuery}
            onSubmitEditing={() => void searchLocations()}
            placeholder="Search city or postal code"
            placeholderTextColor={theme.textSecondary}
            style={[
              styles.searchInput,
              {
                backgroundColor: theme.panelMuted,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
            value={locationQuery}
          />
          <Pressable
            accessibilityRole="button"
            disabled={isSearching || locationQuery.trim().length < 2}
            onPress={() => void searchLocations()}
            style={[
              styles.searchButton,
              { backgroundColor: theme.accent },
              (isSearching || locationQuery.trim().length < 2) && styles.disabled,
            ]}
          >
            <Text style={styles.buttonText}>{isSearching ? 'Searching…' : 'Search'}</Text>
          </Pressable>
        </View>
        {searchError !== null && <Text style={{ color: theme.warning }}>{searchError}</Text>}
        <View style={styles.results}>
          {locationResults.map((location) => (
            <Pressable
              accessibilityRole="button"
              key={`${location.providerId}:${location.latitude}:${location.longitude}`}
              onPress={() => void selectLocation(location)}
              style={[styles.locationResult, { borderColor: theme.border }]}
            >
              <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>{location.label}</Text>
              <Text style={{ color: theme.textSecondary }}>{location.timezone}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: theme.textSecondary }}>
          Weather data by Open‑Meteo.com · Location search data by GeoNames · CC BY 4.0
        </Text>
      </Panel>
    </ScrollView>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>{title}</Text>
      {children}
    </View>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: theme.textPrimary }]}>{value}</Text>
    </View>
  );
}
function formatWind(speed: number | null, direction: number | null): string {
  return speed === null
    ? '—'
    : `${speed.toFixed(1)} m/s${direction === null ? '' : ` · ${Math.round(direction)}°`}`;
}
function formatPressure(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)} hPa`;
}
function formatVisibility(value: number | null): string {
  return value === null ? '—' : `${(value / 1000).toFixed(1)} km`;
}
function formatClock(value: string | null): string {
  return value === null ? '—' : value.slice(11, 16);
}
function formatForecastDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  screen: { gap: 14, padding: 24 },
  pageHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageTitle: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
  refreshButton: {
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  columns: { flexDirection: 'row', gap: 14 },
  primaryColumn: { flex: 1.5, gap: 14 },
  secondaryColumn: { flex: 1 },
  panel: { borderRadius: 10, borderWidth: 1, gap: 12, padding: 16 },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  currentRow: { alignItems: 'center', flexDirection: 'row', gap: 18 },
  temperature: { fontSize: 54, fontWeight: '700' },
  currentText: { flex: 1, gap: 5 },
  condition: { fontSize: 21, fontWeight: '700' },
  metrics: { flexDirection: 'row', gap: 12 },
  metric: { flex: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  metricValue: { fontSize: 15, fontWeight: '600', marginTop: 3 },
  hourlyRow: { flexDirection: 'row', gap: 8 },
  hourCard: { borderRadius: 7, gap: 5, minHeight: 126, padding: 10, width: 112 },
  hourTemperature: { fontSize: 20, fontWeight: '700' },
  dayRow: { alignItems: 'center', borderTopWidth: 1, flexDirection: 'row', gap: 12, minHeight: 54 },
  dayDescription: { flex: 1 },
  dayTitle: { fontWeight: '700' },
  dayTemperature: { fontWeight: '700', minWidth: 72, textAlign: 'right' },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInput: { borderRadius: 7, borderWidth: 1, flex: 1, minHeight: 48, paddingHorizontal: 12 },
  searchButton: {
    alignItems: 'center',
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 20,
  },
  buttonText: { color: '#ffffff', fontWeight: '700' },
  results: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locationResult: { borderRadius: 7, borderWidth: 1, minHeight: 48, minWidth: 210, padding: 10 },
  disabled: { opacity: 0.45 },
});

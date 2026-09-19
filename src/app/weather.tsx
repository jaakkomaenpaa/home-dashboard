import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { WeatherLocation } from '@/domain/weather/types';
import {
  formatPercent,
  formatTemperature,
  futureHours,
} from '@/features/weather/WeatherOverviewWidget';
import { RadarMap } from '@/features/weather/RadarMap';
import { useWeather } from '@/features/weather/useWeather';
import { getLatestRadarFrame, RadarFrame } from '@/integrations/weather/RainViewerClient';
import { useTheme } from '@/theme/ThemeContext';

export default function WeatherScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { service, snapshot, isLoading, error, refresh, selectLocation } = useWeather(database);
  const [locationQuery, setLocationQuery] = useState('');
  const [locationResults, setLocationResults] = useState<WeatherLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [radarFrame, setRadarFrame] = useState<RadarFrame | null>(null);

  useEffect(() => {
    let isMounted = true;
    void getLatestRadarFrame()
      .then((frame) => {
        if (isMounted) setRadarFrame(frame);
      })
      .catch(() => undefined);
    return () => {
      isMounted = false;
    };
  }, []);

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
            Current conditions and forecast
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setIsSettingsOpen(true)}
          style={[styles.refreshButton, { borderColor: theme.border }]}
        >
          <MaterialCommunityIcons color={theme.textPrimary} name="cog" size={22} />
          <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>Location & settings</Text>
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
            <Panel icon="map-marker" title={snapshot.forecast.location.label}>
              <View style={styles.currentRow}>
                <MaterialCommunityIcons
                  color={getWeatherIconColor(snapshot.forecast.current.conditionCode)}
                  name={getWeatherIcon(snapshot.forecast.current.conditionCode)}
                  size={82}
                />
                <View style={styles.currentText}>
                  <Text style={[styles.temperature, { color: theme.textPrimary }]}>
                    {formatTemperature(snapshot.forecast.current.temperatureCelsius)}
                  </Text>
                  <Text style={[styles.condition, { color: theme.textPrimary }]}>
                    {snapshot.forecast.current.condition}
                  </Text>
                </View>
              </View>
              <View style={styles.metrics}>
                <Metric
                  icon="thermometer"
                  label="Feels like"
                  value={formatTemperature(snapshot.forecast.current.apparentTemperatureCelsius)}
                />
                <Metric
                  icon="water-percent"
                  label="Humidity"
                  value={formatPercent(snapshot.forecast.current.relativeHumidityPercent)}
                />
                <Metric
                  icon="weather-pouring"
                  label="Precipitation"
                  value={formatPercent(snapshot.forecast.current.precipitationProbabilityPercent)}
                />
                <Metric
                  icon="weather-windy"
                  label="Wind"
                  value={formatWind(
                    snapshot.forecast.current.windSpeedMetersPerSecond,
                    snapshot.forecast.current.windDirectionDegrees,
                  )}
                />
                <Metric
                  icon="gauge"
                  label="Pressure"
                  value={formatPressure(snapshot.forecast.current.pressureHectopascals)}
                />
                <Metric
                  icon="eye-outline"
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
            <Panel icon="clock" title="Hourly forecast">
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
                        <MaterialCommunityIcons
                          color={getWeatherIconColor(hour.conditionCode)}
                          name={getWeatherIcon(hour.conditionCode)}
                          size={30}
                        />
                        <Text style={[styles.hourTemperature, { color: theme.textPrimary }]}>
                          {formatTemperature(hour.temperatureCelsius)}
                        </Text>
                        <Text style={{ color: theme.accent }}>
                          💧 {formatPercent(hour.precipitationProbabilityPercent)}
                        </Text>
                        <Text style={{ color: theme.textSecondary }}>
                          {formatWind(hour.windSpeedMetersPerSecond, null)}
                        </Text>
                      </View>
                    ))}
                </View>
              </ScrollView>
            </Panel>
            <Panel icon="information" title="Additional information">
              <View style={styles.additionalGrid}>
                <Metric
                  icon="weather-pouring"
                  label="Precipitation"
                  value={formatPercent(snapshot.forecast.current.precipitationProbabilityPercent)}
                />
                <Metric
                  icon="water-percent"
                  label="Humidity"
                  value={formatPercent(snapshot.forecast.current.relativeHumidityPercent)}
                />
                <Metric
                  icon="weather-windy"
                  label="Wind"
                  value={formatWind(
                    snapshot.forecast.current.windSpeedMetersPerSecond,
                    snapshot.forecast.current.windDirectionDegrees,
                  )}
                />
                <Metric
                  icon="clock-outline"
                  label="Last updated"
                  value={new Date(snapshot.forecast.fetchedAt).toLocaleString()}
                />
              </View>
            </Panel>
          </View>
          <View style={styles.secondaryColumn}>
            <Panel icon="weather-pouring" title="Precipitation radar">
              {radarFrame !== null ? (
                <RadarMap
                  frame={radarFrame}
                  latitude={snapshot.forecast.location.latitude}
                  locationLabel={snapshot.forecast.location.label}
                  longitude={snapshot.forecast.location.longitude}
                />
              ) : (
                <View style={[styles.precipitationChart, { backgroundColor: theme.panelMuted }]}>
                  {futureHours(snapshot.forecast.hourly, snapshot.forecast.current.time)
                    .slice(0, 12)
                    .map((hour) => {
                      const probability = hour.precipitationProbabilityPercent ?? 0;
                      return (
                        <View key={hour.time} style={styles.precipitationColumn}>
                          <View style={styles.precipitationBarArea}>
                            <View
                              style={[
                                styles.precipitationBar,
                                {
                                  backgroundColor: theme.accent,
                                  height: `${Math.max(5, probability)}%`,
                                },
                              ]}
                            />
                          </View>
                          <Text style={[styles.chartTime, { color: theme.textSecondary }]}>
                            {hour.time.slice(11, 13)}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              )}
              <Text style={{ color: theme.textSecondary, fontSize: 11 }}>
                Radar © RainViewer
                {radarFrame === null
                  ? ' · Loading radar…'
                  : ` · ${radarFrame.generatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </Text>
            </Panel>
            <Panel icon="calendar-blank-outline" title="Next days">
              {snapshot.forecast.daily.map((day) => (
                <View key={day.date} style={[styles.dayRow, { borderColor: theme.border }]}>
                  <View style={styles.dayDescription}>
                    <Text style={[styles.dayTitle, { color: theme.textPrimary }]}>
                      {formatForecastDate(day.date)}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    color={getWeatherIconColor(day.conditionCode)}
                    name={getWeatherIcon(day.conditionCode)}
                    size={25}
                  />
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
            <View
              style={[
                styles.sourcePanel,
                { backgroundColor: theme.panel, borderColor: theme.border },
              ]}
            >
              <MaterialCommunityIcons
                color={theme.textSecondary}
                name="weather-cloudy-alert"
                size={28}
              />
              <View style={styles.currentText}>
                <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                  Weather data from Open-Meteo
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  If the connection fails, the last successful forecast is shown with a stale
                  indicator.
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      <Modal
        animationType="fade"
        onRequestClose={() => setIsSettingsOpen(false)}
        transparent
        visible={isSettingsOpen}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.settingsModal,
              { backgroundColor: theme.panel, borderColor: theme.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  Location & settings
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  Choose the location used for forecasts
                </Text>
              </View>
              <Pressable onPress={() => setIsSettingsOpen(false)} style={styles.iconButton}>
                <MaterialCommunityIcons color={theme.textSecondary} name="close" size={24} />
              </Pressable>
            </View>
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
                  onPress={() =>
                    void selectLocation(location).then(() => {
                      setIsSettingsOpen(false);
                      setLocationResults([]);
                    })
                  }
                  style={[styles.locationResult, { borderColor: theme.border }]}
                >
                  <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                    {location.label}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>{location.timezone}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={{ color: theme.textSecondary }}>
              Weather data by Open‑Meteo.com · Location search data by GeoNames · CC BY 4.0
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                disabled={isLoading}
                onPress={() => void refresh(true)}
                style={[
                  styles.searchButton,
                  { backgroundColor: theme.accent },
                  isLoading && styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>
                  {isLoading ? 'Refreshing…' : 'Refresh weather'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.panelHeading}>
        {icon !== undefined && (
          <MaterialCommunityIcons color={theme.accent} name={icon} size={25} />
        )}
        <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}
function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.metric}>
      <MaterialCommunityIcons color={theme.textSecondary} name={icon} size={20} />
      <View>
        <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.metricValue, { color: theme.textPrimary }]}>{value}</Text>
      </View>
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
  const [year, month, day] = value.split('-').map(Number);
  if (year === undefined || month === undefined || day === undefined) return value;
  const weekday = new Date(year, month - 1, day, 12).toLocaleDateString('en', { weekday: 'short' });
  return `${weekday} ${day}.${month}.`;
}
function getWeatherIcon(code: number): React.ComponentProps<typeof MaterialCommunityIcons>['name'] {
  if (code === 0) return 'weather-sunny';
  if (code <= 2) return 'weather-partly-cloudy';
  if (code === 3 || code === 45 || code === 48) return 'weather-cloudy';
  if (code >= 51 && code <= 67) return 'weather-rainy';
  if (code >= 71 && code <= 77) return 'weather-snowy';
  if (code >= 80 && code <= 82) return 'weather-pouring';
  if (code >= 95) return 'weather-lightning-rainy';
  return 'weather-cloudy';
}
function getWeatherIconColor(code: number): string {
  if (code === 0) return '#ffd54f';
  if (code <= 2) return '#ffd54f';
  if (code === 3 || code === 45 || code === 48) return '#a9bad0';
  if (code >= 51 && code <= 67) return '#61b5ff';
  if (code >= 71 && code <= 77) return '#d8efff';
  if (code >= 80 && code <= 82) return '#4aa7ff';
  if (code >= 95) return '#b78cff';
  return '#a9bad0';
}

const styles = StyleSheet.create({
  screen: { minHeight: 752, gap: 14, padding: 22 },
  pageHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageTitle: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
  refreshButton: {
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  columns: { flexDirection: 'row', gap: 14 },
  primaryColumn: { flex: 1.5, gap: 14 },
  secondaryColumn: { flex: 1 },
  panel: { borderRadius: 10, borderWidth: 1, gap: 12, padding: 16 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  currentRow: { alignItems: 'center', flexDirection: 'row', gap: 22 },
  temperature: { fontSize: 54, fontWeight: '700' },
  currentText: { flex: 1, gap: 5 },
  condition: { fontSize: 21, fontWeight: '700' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { width: '31%', minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricLabel: { fontSize: 11, fontWeight: '600' },
  metricValue: { fontSize: 15, fontWeight: '600', marginTop: 3 },
  hourlyRow: { flexDirection: 'row', gap: 8 },
  hourCard: {
    borderRadius: 7,
    gap: 6,
    minHeight: 146,
    padding: 10,
    width: 96,
    alignItems: 'center',
  },
  hourTemperature: { fontSize: 20, fontWeight: '700' },
  dayRow: { alignItems: 'center', borderTopWidth: 1, flexDirection: 'row', gap: 12, minHeight: 43 },
  dayDescription: { flex: 1 },
  dayTitle: { fontWeight: '700' },
  dayTemperature: { fontWeight: '700', minWidth: 72, textAlign: 'right' },
  precipitationChart: {
    height: 180,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  precipitationColumn: { flex: 1, height: '100%', alignItems: 'center' },
  precipitationBarArea: { flex: 1, width: '70%', justifyContent: 'flex-end' },
  precipitationBar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  chartTime: { fontSize: 10, marginTop: 5 },
  additionalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sourcePanel: { borderRadius: 10, borderWidth: 1, padding: 16, flexDirection: 'row', gap: 12 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#00000099',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  settingsModal: {
    width: 620,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 22,
    gap: 16,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 23, fontWeight: '700', marginBottom: 3 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end' },
});

import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { filterDepartures } from '@/domain/transit/departures';
import { TransitDeparture, TransitStop } from '@/domain/transit/types';
import { DepartureBoard } from '@/features/transit/DepartureBoard';
import { useTransit } from '@/features/transit/useTransit';
import { useTheme } from '@/theme/ThemeContext';

export default function TransitScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const transit = useTransit(database);
  const [apiKey, setApiKey] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TransitStop[]>([]);
  const [routeFilter, setRouteFilter] = useState('');
  const [headsignFilter, setHeadsignFilter] = useState('');
  const [departureCount, setDepartureCount] = useState(10);
  const [selectedDeparture, setSelectedDeparture] = useState<TransitDeparture | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  useEffect(() => {
    void transit.service.getDepartureCount().then(setDepartureCount);
  }, [transit.service]);

  const departures = useMemo(
    () =>
      filterDepartures(transit.snapshot?.board.departures ?? [], {
        route: routeFilter,
        headsign: headsignFilter,
      }).slice(0, departureCount),
    [departureCount, headsignFilter, routeFilter, transit.snapshot?.board.departures],
  );

  const runAction = async (action: () => Promise<void>) => {
    setIsWorking(true);
    setActionError(null);
    try {
      await action();
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'Transit action failed');
    } finally {
      setIsWorking(false);
    }
  };

  const changeDepartureCount = (change: number) => {
    const nextCount = Math.max(5, Math.min(30, departureCount + change));
    setDepartureCount(nextCount);
    void transit.service.setDepartureCount(nextCount);
  };

  return (
    <ScrollView contentContainerStyle={styles.screen} style={{ backgroundColor: theme.background }}>
      <View style={styles.pageHeader}>
        <View>
          <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>Transit</Text>
          <Text style={{ color: theme.textSecondary }}>Nysse departures from your saved stops</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={isWorking}
          onPress={() => void transit.refresh(true)}
          style={[styles.button, { borderColor: theme.border }]}
        >
          <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>Refresh</Text>
        </Pressable>
      </View>

      {!transit.hasApiKey && (
        <Panel title="Connect Digitransit">
          <Text style={{ color: theme.textSecondary }}>
            Create a subscription in the Digitransit API portal, then save its key securely on this
            tablet.
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              accessibilityLabel="Digitransit API key"
              autoCapitalize="none"
              onChangeText={setApiKey}
              placeholder="Subscription key"
              placeholderTextColor={theme.textSecondary}
              secureTextEntry
              style={inputStyle(theme)}
              value={apiKey}
            />
            <ActionButton
              disabled={apiKey.trim().length === 0 || isWorking}
              label="Save key"
              onPress={() => void runAction(async () => transit.saveApiKey(apiKey))}
            />
          </View>
        </Panel>
      )}

      {transit.hasApiKey && (
        <>
          <View style={styles.columns}>
            <View style={styles.mainColumn}>
              <Panel title="Upcoming departures">
                <View style={styles.filters}>
                  <TextInput
                    accessibilityLabel="Filter by line"
                    onChangeText={setRouteFilter}
                    placeholder="Line"
                    placeholderTextColor={theme.textSecondary}
                    style={[inputStyle(theme), styles.filterInput]}
                    value={routeFilter}
                  />
                  <TextInput
                    accessibilityLabel="Filter by destination"
                    onChangeText={setHeadsignFilter}
                    placeholder="Destination"
                    placeholderTextColor={theme.textSecondary}
                    style={[inputStyle(theme), styles.filterInput]}
                    value={headsignFilter}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setRouteFilter('');
                      setHeadsignFilter('');
                    }}
                    style={[styles.button, { borderColor: theme.border }]}
                  >
                    <Text style={{ color: theme.textPrimary }}>Clear</Text>
                  </Pressable>
                  <View style={styles.countControl}>
                    <Pressable onPress={() => changeDepartureCount(-5)} style={styles.countButton}>
                      <Text style={{ color: theme.accent, fontSize: 20 }}>−</Text>
                    </Pressable>
                    <Text style={{ color: theme.textSecondary }}>{departureCount} rows</Text>
                    <Pressable onPress={() => changeDepartureCount(5)} style={styles.countButton}>
                      <Text style={{ color: theme.accent, fontSize: 20 }}>+</Text>
                    </Pressable>
                  </View>
                </View>
                {transit.snapshot?.selectedStops.length === 0 ? (
                  <Text style={{ color: theme.textSecondary }}>
                    Search for and add a stop first.
                  </Text>
                ) : (
                  <DepartureBoard departures={departures} onSelect={setSelectedDeparture} />
                )}
                {selectedDeparture !== null && (
                  <View style={[styles.detail, { backgroundColor: theme.panelMuted }]}>
                    <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                      {selectedDeparture.routeShortName} · {selectedDeparture.headsign}
                    </Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {selectedDeparture.stopName} · Scheduled{' '}
                      {formatTime(selectedDeparture.scheduledDeparture)}
                      {selectedDeparture.realtimeDeparture === null
                        ? ''
                        : ` · Expected ${formatTime(selectedDeparture.realtimeDeparture)}`}
                    </Text>
                  </View>
                )}
              </Panel>

              {(transit.snapshot?.board.alerts.length ?? 0) > 0 && (
                <Panel title="Service notices">
                  {transit.snapshot?.board.alerts.map((alert) => (
                    <View key={alert.id} style={[styles.alert, { borderColor: theme.border }]}>
                      <Text style={{ color: theme.warning, fontWeight: '700' }}>
                        {alert.header}
                      </Text>
                      {alert.description.length > 0 && (
                        <Text style={{ color: theme.textSecondary }}>{alert.description}</Text>
                      )}
                    </View>
                  ))}
                </Panel>
              )}
            </View>

            <View style={styles.sideColumn}>
              <Panel title="Saved stops">
                {transit.snapshot?.selectedStops.map((stop) => (
                  <View key={stop.id} style={[styles.stopRow, { borderColor: theme.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>
                        {stop.name}
                      </Text>
                      <Text style={{ color: theme.textSecondary }}>{stop.code ?? stop.id}</Text>
                    </View>
                    <Pressable
                      onPress={() => void runAction(async () => transit.removeStop(stop.id))}
                    >
                      <Text style={{ color: theme.error, fontWeight: '700' }}>Remove</Text>
                    </Pressable>
                  </View>
                ))}
              </Panel>
              <Panel title="Add stop">
                <View style={styles.inputRow}>
                  <TextInput
                    accessibilityLabel="Stop search"
                    onChangeText={setSearchQuery}
                    placeholder="Stop name or code"
                    placeholderTextColor={theme.textSecondary}
                    style={inputStyle(theme)}
                    value={searchQuery}
                  />
                  <ActionButton
                    disabled={searchQuery.trim().length < 2 || isWorking}
                    label="Search"
                    onPress={() =>
                      void runAction(async () =>
                        setSearchResults(await transit.service.searchStops(searchQuery)),
                      )
                    }
                  />
                </View>
                {searchResults.map((stop) => (
                  <Pressable
                    key={stop.id}
                    onPress={() =>
                      void runAction(async () => {
                        await transit.addStop(stop);
                        setSearchResults([]);
                        setSearchQuery('');
                      })
                    }
                    style={[styles.searchResult, { borderColor: theme.border }]}
                  >
                    <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{stop.name}</Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {[stop.code, stop.description].filter(Boolean).join(' · ')}
                    </Text>
                  </Pressable>
                ))}
              </Panel>
            </View>
          </View>
          <Panel title="Digitransit access">
            <Text style={{ color: theme.textSecondary }}>
              Replace the securely stored subscription key if it expires or is regenerated.
            </Text>
            <View style={styles.inputRow}>
              <TextInput
                accessibilityLabel="Replacement Digitransit API key"
                autoCapitalize="none"
                onChangeText={setApiKey}
                placeholder="New subscription key"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                style={inputStyle(theme)}
                value={apiKey}
              />
              <ActionButton
                disabled={apiKey.trim().length === 0 || isWorking}
                label="Update key"
                onPress={() => void runAction(async () => transit.saveApiKey(apiKey))}
              />
            </View>
          </Panel>
        </>
      )}

      {(transit.error !== null || actionError !== null || transit.snapshot?.isStale === true) && (
        <Text style={{ color: theme.warning, marginTop: 12 }}>
          {transit.snapshot?.isStale === true ? 'Showing last saved departures. ' : ''}
          {actionError ?? transit.error ?? transit.snapshot?.lastError}
        </Text>
      )}
      {isWorking && <ActivityIndicator color={theme.accent} style={{ marginTop: 12 }} />}
      <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 14 }}>
        Timetable and disruption data: Digitransit / Nysse
      </Text>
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

function ActionButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.primaryButton,
        { backgroundColor: theme.accent, opacity: disabled ? 0.45 : 1 },
      ]}
    >
      <Text style={{ color: '#ffffff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function inputStyle(theme: ReturnType<typeof useTheme>['theme']) {
  return {
    backgroundColor: theme.panelMuted,
    borderColor: theme.border,
    borderRadius: 6,
    borderWidth: 1,
    color: theme.textPrimary,
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 12,
  } as const;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { padding: 24 },
  pageHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  pageTitle: { fontSize: 30, fontWeight: '700' },
  columns: { alignItems: 'flex-start', flexDirection: 'row', gap: 14 },
  mainColumn: { flex: 1.55, gap: 14 },
  sideColumn: { flex: 1, gap: 14 },
  panel: { borderRadius: 10, borderWidth: 1, marginBottom: 14, padding: 16 },
  panelTitle: { fontSize: 19, fontWeight: '700', marginBottom: 12 },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  primaryButton: {
    alignItems: 'center',
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 18,
  },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  filters: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 10 },
  filterInput: { maxWidth: 170 },
  countControl: { alignItems: 'center', flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  countButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 34 },
  detail: { borderRadius: 6, gap: 3, marginTop: 12, padding: 10 },
  alert: { borderBottomWidth: 1, gap: 3, paddingVertical: 9 },
  stopRow: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', minHeight: 54 },
  searchResult: { borderBottomWidth: 1, gap: 3, minHeight: 54, paddingVertical: 8 },
});

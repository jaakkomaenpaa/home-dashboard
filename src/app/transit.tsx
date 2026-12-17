import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import {
  JourneyItinerary,
  TransitDeparture,
  TransitRouteShape,
  TransitStop,
} from '@/domain/transit/types';
import { DepartureBoard } from '@/features/transit/DepartureBoard';
import { TransitMap } from '@/features/transit/TransitMap';
import { useTransit } from '@/features/transit/useTransit';
import { sortDepartures } from '@/integrations/transit/normalization';
import { useTheme } from '@/theme/ThemeContext';

export default function TransitScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const transit = useTransit(database);
  const [apiKey, setApiKey] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TransitStop[]>([]);
  const [routeFilter, setRouteFilter] = useState('');
  const [departureCount, setDepartureCount] = useState(10);
  const [selectedDeparture, setSelectedDeparture] = useState<TransitDeparture | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<TransitRouteShape | null>(null);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [origin, setOrigin] = useState<TransitStop | null>(null);
  const [destination, setDestination] = useState<TransitStop | null>(null);
  const [journeys, setJourneys] = useState<JourneyItinerary[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [isStopsOpen, setIsStopsOpen] = useState(false);
  const [isMapInteracting, setIsMapInteracting] = useState(false);

  useEffect(() => {
    void transit.service.getDepartureCount().then(setDepartureCount);
  }, [transit.service]);
  const savedStops = transit.snapshot?.selectedStops ?? [];
  const effectiveOrigin =
    savedStops.find((stop) => stop.id === origin?.id) ?? savedStops[0] ?? null;
  const effectiveDestination =
    savedStops.find((stop) => stop.id === destination?.id) ?? savedStops[1] ?? null;

  const departures = useMemo(() => {
    const query = routeFilter.trim().toLocaleLowerCase();
    return sortDepartures(transit.snapshot?.board.departures ?? [])
      .filter(
        (departure) =>
          query.length === 0 ||
          departure.routeShortName.toLocaleLowerCase().includes(query) ||
          departure.headsign.toLocaleLowerCase().includes(query),
      )
      .slice(0, departureCount);
  }, [departureCount, routeFilter, transit.snapshot?.board.departures]);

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

  const planJourney = () => {
    if (effectiveOrigin === null || effectiveDestination === null) return;
    void runAction(async () =>
      setJourneys(await transit.service.planJourney(effectiveOrigin, effectiveDestination)),
    );
  };

  const selectDeparture = async (departure: TransitDeparture) => {
    setSelectedDeparture(departure);
    setSelectedRoute(null);
    if (departure.tripId === null) {
      setActionError('Route geometry is unavailable for this departure.');
      return;
    }
    setIsRouteLoading(true);
    setActionError(null);
    try {
      setSelectedRoute(await transit.service.getTripRoute(departure.tripId));
    } catch (reason: unknown) {
      setActionError(
        reason instanceof Error ? reason.message : 'Route geometry could not be loaded',
      );
    } finally {
      setIsRouteLoading(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      scrollEnabled={!isMapInteracting}
      style={{ backgroundColor: theme.background }}
    >
      <View style={styles.pageHeader}>
        <View>
          <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>Transit</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Live departures from nearby stops
          </Text>
        </View>
        <View style={styles.headerActions}>
          <MaterialCommunityIcons color={theme.accent} name="map-marker" size={22} />
          <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>Tampere, Finland</Text>
          <Pressable
            onPress={() => setIsStopsOpen(true)}
            style={[styles.secondaryButton, { borderColor: theme.border }]}
          >
            <MaterialCommunityIcons color={theme.textPrimary} name="cog" size={20} />
            <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>Manage stops</Text>
          </Pressable>
        </View>
      </View>

      {!transit.hasApiKey ? (
        <Panel icon="key" title="Connect Digitransit">
          <Text style={{ color: theme.textSecondary }}>
            Add your Digitransit subscription key to load Tampere departures and journeys.
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              autoCapitalize="none"
              onChangeText={setApiKey}
              placeholder="Subscription key"
              placeholderTextColor={theme.textSecondary}
              secureTextEntry
              style={inputStyle(theme)}
              value={apiKey}
            />
            <PrimaryButton
              disabled={apiKey.trim().length === 0 || isWorking}
              label="Save key"
              onPress={() => void runAction(async () => transit.saveApiKey(apiKey))}
            />
          </View>
        </Panel>
      ) : (
        <>
          <View style={styles.topGrid}>
            <Panel
              action={
                <Pressable onPress={() => setIsStopsOpen(true)} style={styles.linkButton}>
                  <Text style={{ color: theme.accent }}>All stops</Text>
                  <MaterialCommunityIcons color={theme.accent} name="arrow-right" size={18} />
                </Pressable>
              }
              icon="bus-stop"
              style={styles.departurePanel}
              title="Nearby stops"
            >
              <View style={styles.boardTools}>
                <TextInput
                  accessibilityLabel="Filter departures"
                  onChangeText={setRouteFilter}
                  placeholder="Filter line or destination"
                  placeholderTextColor={theme.textSecondary}
                  style={[inputStyle(theme), styles.filterInput]}
                  value={routeFilter}
                />
                <Pressable
                  onPress={() => setRouteFilter('')}
                  style={[styles.iconButton, { borderColor: theme.border }]}
                >
                  <MaterialCommunityIcons
                    color={theme.textSecondary}
                    name="filter-remove"
                    size={19}
                  />
                </Pressable>
                <Pressable
                  disabled={transit.isLoading}
                  onPress={() => void transit.refresh(true)}
                  style={[styles.iconButton, { borderColor: theme.border }]}
                >
                  <MaterialCommunityIcons color={theme.textSecondary} name="refresh" size={19} />
                </Pressable>
              </View>
              <DepartureBoard
                departures={departures}
                onSelect={(departure) => void selectDeparture(departure)}
              />
              {selectedDeparture !== null && (
                <View style={[styles.departureDetail, { backgroundColor: theme.panelMuted }]}>
                  <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                    {selectedDeparture.routeShortName} · {selectedDeparture.headsign}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {selectedDeparture.stopName} ·{' '}
                    {formatTime(selectedDeparture.scheduledDeparture)}
                  </Text>
                </View>
              )}
            </Panel>

            <View style={styles.rightColumn}>
              <Panel icon="map" style={styles.mapPanel} title="Map">
                {isRouteLoading && (
                  <Text style={{ color: theme.textSecondary }}>Loading selected route…</Text>
                )}
                <TransitMap
                  onInteractionChange={setIsMapInteracting}
                  route={selectedRoute}
                  stops={transit.snapshot?.selectedStops ?? []}
                />
              </Panel>
              <Panel icon="transit-connection-variant" title="Journey planner">
                <View style={styles.plannerRow}>
                  <StopPicker
                    label="From"
                    onSelect={setOrigin}
                    selected={effectiveOrigin}
                    stops={transit.snapshot?.selectedStops ?? []}
                  />
                  <Pressable
                    accessibilityLabel="Swap journey endpoints"
                    onPress={() => {
                      setOrigin(effectiveDestination);
                      setDestination(effectiveOrigin);
                    }}
                    style={[styles.swapButton, { borderColor: theme.border }]}
                  >
                    <MaterialCommunityIcons
                      color={theme.textPrimary}
                      name="swap-horizontal"
                      size={24}
                    />
                  </Pressable>
                  <StopPicker
                    label="To"
                    onSelect={setDestination}
                    selected={effectiveDestination}
                    stops={transit.snapshot?.selectedStops ?? []}
                  />
                </View>
                <View style={styles.plannerActions}>
                  <View style={[styles.departNow, { borderColor: theme.border }]}>
                    <MaterialCommunityIcons
                      color={theme.textSecondary}
                      name="clock-outline"
                      size={19}
                    />
                    <Text style={{ color: theme.textPrimary }}>Depart now</Text>
                  </View>
                  <PrimaryButton
                    disabled={
                      effectiveOrigin === null || effectiveDestination === null || isWorking
                    }
                    label="Search"
                    onPress={planJourney}
                  />
                </View>
              </Panel>
            </View>
          </View>

          <View style={styles.bottomGrid}>
            <Panel icon="star" style={styles.savedPanel} title="Favourite stops">
              {(transit.snapshot?.selectedStops ?? []).slice(0, 4).map((stop) => (
                <View key={stop.id} style={[styles.compactRow, { borderColor: theme.border }]}>
                  <MaterialCommunityIcons color={theme.accent} name="map-marker" size={22} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{stop.name}</Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {stop.code ?? stop.description}
                    </Text>
                  </View>
                  <MaterialCommunityIcons color={theme.accent} name="chevron-right" size={22} />
                </View>
              ))}
            </Panel>
            <Panel icon="routes" style={styles.journeyResults} title="Journey results">
              {journeys.length === 0 ? (
                <Text style={{ color: theme.textSecondary }}>
                  Select two saved stops and search to see journey options.
                </Text>
              ) : (
                journeys.map((journey) => <JourneyRow journey={journey} key={journey.id} />)
              )}
            </Panel>
            <Panel icon="alert-circle" style={styles.alertPanel} title="Service alerts">
              {(transit.snapshot?.board.alerts ?? []).length === 0 ? (
                <Text style={{ color: theme.textSecondary }}>No active service alerts.</Text>
              ) : (
                transit.snapshot?.board.alerts.slice(0, 3).map((alert) => (
                  <View key={alert.id} style={[styles.alertRow, { borderColor: theme.border }]}>
                    <MaterialCommunityIcons
                      color={alert.severity === 'severe' ? theme.error : theme.warning}
                      name="alert"
                      size={24}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                        {alert.header}
                      </Text>
                      <Text numberOfLines={2} style={{ color: theme.textSecondary }}>
                        {alert.description}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </Panel>
          </View>
        </>
      )}

      {(transit.error !== null || actionError !== null || transit.snapshot?.isStale === true) && (
        <Text style={{ color: theme.warning }}>
          {transit.snapshot?.isStale === true ? 'Showing last saved departures. ' : ''}
          {actionError ?? transit.error ?? transit.snapshot?.lastError}
        </Text>
      )}
      {isWorking && <ActivityIndicator color={theme.accent} />}
      <StopsModal
        isWorking={isWorking}
        onClose={() => setIsStopsOpen(false)}
        onRun={runAction}
        onSearchQueryChange={setSearchQuery}
        searchQuery={searchQuery}
        searchResults={searchResults}
        setSearchResults={setSearchResults}
        transit={transit}
        visible={isStopsOpen}
      />
    </ScrollView>
  );
}

function Panel({
  title,
  icon,
  action,
  style,
  children,
}: {
  title: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  action?: React.ReactNode;
  style?: object;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }, style]}
    >
      <View style={styles.panelHeader}>
        <MaterialCommunityIcons color={theme.accent} name={icon} size={24} />
        <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>{title}</Text>
        {action !== undefined && <View style={{ marginLeft: 'auto' }}>{action}</View>}
      </View>
      {children}
    </View>
  );
}

function StopPicker({
  label,
  selected,
  stops,
  onSelect,
}: {
  label: string;
  selected: TransitStop | null;
  stops: TransitStop[];
  onSelect: (stop: TransitStop) => void;
}) {
  const { theme } = useTheme();
  const index = selected === null ? -1 : stops.findIndex((stop) => stop.id === selected.id);
  const selectNext = () => {
    const nextStop = stops[(index + 1) % stops.length];
    if (nextStop !== undefined) onSelect(nextStop);
  };
  return (
    <View style={styles.pickerGroup}>
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{label}</Text>
      <Pressable onPress={selectNext} style={[styles.stopPicker, { borderColor: theme.border }]}>
        <MaterialCommunityIcons color={theme.accent} name="map-marker" size={20} />
        <Text
          numberOfLines={1}
          style={{ color: selected === null ? theme.textSecondary : theme.textPrimary, flex: 1 }}
        >
          {selected?.name ?? 'Select saved stop'}
        </Text>
        <MaterialCommunityIcons color={theme.textSecondary} name="chevron-down" size={18} />
      </Pressable>
    </View>
  );
}

function JourneyRow({ journey }: { journey: JourneyItinerary }) {
  const { theme } = useTheme();
  const routes = journey.legs
    .map((leg) => leg.routeShortName ?? (leg.mode === 'WALK' ? 'Walk' : leg.mode))
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(' → ');
  return (
    <View style={[styles.journeyRow, { borderColor: theme.border }]}>
      <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
        {formatTime(journey.startTime)}–{formatTime(journey.endTime)}
      </Text>
      <Text numberOfLines={1} style={{ color: theme.accent, flex: 1 }}>
        {routes}
      </Text>
      <Text style={{ color: theme.textSecondary }}>
        {Math.round(journey.durationSeconds / 60)} min
      </Text>
    </View>
  );
}

type TransitHook = ReturnType<typeof useTransit>;
function StopsModal(props: {
  isWorking: boolean;
  onClose: () => void;
  onRun: (action: () => Promise<void>) => Promise<void>;
  onSearchQueryChange: (value: string) => void;
  searchQuery: string;
  searchResults: TransitStop[];
  setSearchResults: (stops: TransitStop[]) => void;
  transit: TransitHook;
  visible: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Modal animationType="fade" onRequestClose={props.onClose} transparent visible={props.visible}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modal, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <View style={styles.panelHeader}>
            <MaterialCommunityIcons color={theme.accent} name="bus-stop" size={25} />
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Manage stops</Text>
            <Pressable onPress={props.onClose} style={[styles.iconButton, { marginLeft: 'auto' }]}>
              <MaterialCommunityIcons color={theme.textSecondary} name="close" size={24} />
            </Pressable>
          </View>
          <View style={styles.inputRow}>
            <TextInput
              onChangeText={props.onSearchQueryChange}
              placeholder="Search stop name or code"
              placeholderTextColor={theme.textSecondary}
              style={inputStyle(theme)}
              value={props.searchQuery}
            />
            <PrimaryButton
              disabled={props.searchQuery.trim().length < 2 || props.isWorking}
              label="Search"
              onPress={() =>
                void props.onRun(async () =>
                  props.setSearchResults(
                    await props.transit.service.searchStops(props.searchQuery),
                  ),
                )
              }
            />
          </View>
          <ScrollView style={styles.modalList}>
            {props.searchResults.map((stop) => (
              <Pressable
                key={stop.id}
                onPress={() =>
                  void props.onRun(async () => {
                    await props.transit.addStop(stop);
                    props.setSearchResults([]);
                    props.onSearchQueryChange('');
                  })
                }
                style={[styles.manageRow, { borderColor: theme.border }]}
              >
                <MaterialCommunityIcons color={theme.accent} name="plus-circle" size={22} />
                <Text style={{ color: theme.textPrimary, flex: 1 }}>
                  {stop.name} · {stop.code}
                </Text>
              </Pressable>
            ))}
            {(props.transit.snapshot?.selectedStops ?? []).map((stop) => (
              <View key={stop.id} style={[styles.manageRow, { borderColor: theme.border }]}>
                <MaterialCommunityIcons color={theme.accent} name="star" size={22} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{stop.name}</Text>
                  <Text style={{ color: theme.textSecondary }}>{stop.code ?? stop.id}</Text>
                </View>
                <Pressable
                  onPress={() => void props.onRun(async () => props.transit.removeStop(stop.id))}
                >
                  <MaterialCommunityIcons color={theme.error} name="delete-outline" size={23} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Digitransit / Nysse data</Text>
        </View>
      </View>
    </Modal>
  );
}

function PrimaryButton({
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
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, { backgroundColor: theme.accent }, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons color="#fff" name="magnify" size={19} />
      <Text style={{ color: '#fff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
function inputStyle(theme: ReturnType<typeof useTheme>['theme']) {
  return {
    backgroundColor: theme.panelMuted,
    borderColor: theme.border,
    borderRadius: 7,
    borderWidth: 1,
    color: theme.textPrimary,
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
  } as const;
}
function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { gap: 14, padding: 18 },
  pageHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageTitle: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 15, marginTop: 3 },
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  secondaryButton: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  topGrid: { flexDirection: 'row', gap: 14, minHeight: 480 },
  departurePanel: { flex: 1.18 },
  rightColumn: { flex: 1, gap: 14 },
  mapPanel: { flex: 1 },
  bottomGrid: { flexDirection: 'row', gap: 14, minHeight: 200 },
  savedPanel: { flex: 0.8 },
  journeyResults: { flex: 0.8 },
  alertPanel: { flex: 1.2 },
  panel: { borderRadius: 9, borderWidth: 1, gap: 10, padding: 14 },
  panelHeader: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  panelTitle: { fontSize: 18, fontWeight: '700' },
  linkButton: { alignItems: 'center', flexDirection: 'row', gap: 7, minHeight: 34 },
  boardTools: { flexDirection: 'row', gap: 7 },
  filterInput: { maxWidth: 250 },
  iconButton: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  departureDetail: { borderRadius: 7, gap: 3, padding: 9 },
  plannerRow: { alignItems: 'flex-end', flexDirection: 'row', gap: 8 },
  pickerGroup: { flex: 1, gap: 4 },
  stopPicker: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 9,
  },
  swapButton: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  plannerActions: { flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  departNow: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  primaryButton: {
    alignItems: 'center',
    borderRadius: 7,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 120,
    paddingHorizontal: 17,
  },
  compactRow: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 9,
    minHeight: 48,
  },
  journeyRow: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 44,
  },
  alertRow: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 62,
  },
  inputRow: { flexDirection: 'row', gap: 8 },
  disabled: { opacity: 0.45 },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: '#00000099',
    flex: 1,
    justifyContent: 'center',
    padding: 30,
  },
  modal: {
    borderRadius: 12,
    borderWidth: 1,
    gap: 14,
    maxHeight: '90%',
    maxWidth: '94%',
    padding: 20,
    width: 680,
  },
  modalTitle: { fontSize: 22, fontWeight: '700' },
  modalList: { maxHeight: 430 },
  manageRow: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 54,
  },
});

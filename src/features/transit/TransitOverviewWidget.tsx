import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { departureMinutes } from '@/domain/transit/departures';
import { TransitDeparture } from '@/domain/transit/types';
import { useTheme } from '@/theme/ThemeContext';

import { useTransit } from './useTransit';

export function TransitOverviewWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { snapshot, hasApiKey, error } = useTransit(database);
  const departures = snapshot?.board.departures.slice(0, 8) ?? [];

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={[styles.header, { borderColor: theme.border }]}>
        <View style={styles.heading}>
          <MaterialCommunityIcons color={theme.accent} name="bus" size={27} />
          <Text style={[styles.title, { color: theme.textPrimary }]}>Next departures</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/transit')}>
          <Text style={{ color: theme.accent }}>All stops　›</Text>
        </Pressable>
      </View>
      {!hasApiKey ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>
          Configure Digitransit on the Transit page.
        </Text>
      ) : snapshot?.selectedStops.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>
          Add a stop on the Transit page.
        </Text>
      ) : (
        <OverviewDepartureBoard departures={departures} />
      )}
      <View style={styles.footer}>
        <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
          Showing departures from {snapshot?.selectedStops.length ?? 0} stops
        </Text>
        <Text
          style={{
            color:
              snapshot?.isStale === true || error !== null ? theme.warning : theme.textSecondary,
            fontSize: 12,
          }}
        >
          {snapshot?.isStale === true ? 'Saved · ' : ''}Updated{' '}
          {snapshot === null || snapshot === undefined
            ? '—'
            : new Date(snapshot.board.fetchedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
          <Text
            style={{
              color: snapshot?.isStale === true || error !== null ? theme.warning : theme.success,
            }}
          >
            ●
          </Text>
        </Text>
      </View>
    </View>
  );
}

function OverviewDepartureBoard({ departures }: { departures: TransitDeparture[] }) {
  const { theme } = useTheme();
  return (
    <View style={styles.board}>
      <View style={[styles.row, styles.labels, { borderColor: theme.border }]}>
        <Text style={[styles.time, { color: theme.textSecondary }]}>TIME</Text>
        <Text style={[styles.in, { color: theme.textSecondary }]}>IN</Text>
        <Text style={[styles.route, { color: theme.textSecondary }]}>ROUTE</Text>
        <Text style={[styles.destination, { color: theme.textSecondary }]}>DESTINATION</Text>
        <Text style={[styles.stop, { color: theme.textSecondary }]}>STOP</Text>
        <Text style={[styles.platform, { color: theme.textSecondary }]}>PLAT.</Text>
      </View>
      {departures.map((departure) => {
        const date = new Date(departure.realtimeDeparture ?? departure.scheduledDeparture);
        const minutes = departureMinutes(departure, new Date());
        return (
          <View key={departure.id} style={[styles.row, { borderColor: theme.border }]}>
            <Text style={[styles.time, styles.strong, { color: theme.textPrimary }]}>
              {date.toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <Text style={[styles.in, { color: theme.textPrimary }]}>
              {minutes <= 0 ? 'Due' : `${minutes} min`}
            </Text>
            <View style={styles.route}>
              <Text style={[styles.routeBadge, { backgroundColor: theme.accent }]}>
                {departure.routeShortName}
              </Text>
            </View>
            <Text numberOfLines={1} style={[styles.destination, { color: theme.textPrimary }]}>
              {departure.headsign}
            </Text>
            <Text numberOfLines={1} style={[styles.stop, { color: theme.textSecondary }]}>
              {departure.stopName}
            </Text>
            <Text style={[styles.platform, { color: theme.textPrimary }]}>
              {departure.platformCode ?? '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, flex: 1, overflow: 'hidden' },
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 55,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  heading: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  title: { fontSize: 18, fontWeight: '700' },
  empty: { padding: 16 },
  board: { flex: 1, paddingHorizontal: 14 },
  row: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', minHeight: 42 },
  labels: { minHeight: 34 },
  strong: { fontWeight: '700' },
  time: { fontSize: 12, width: 51 },
  in: { fontSize: 12, width: 48 },
  route: { alignItems: 'flex-start', width: 49 },
  routeBadge: {
    borderRadius: 5,
    color: '#fff',
    fontWeight: '700',
    minWidth: 34,
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 4,
    textAlign: 'center',
  },
  destination: { flex: 1, fontSize: 12, paddingLeft: 3, paddingRight: 6 },
  stop: { fontSize: 11, paddingRight: 5, width: 95 },
  platform: { fontSize: 11, textAlign: 'center', width: 34 },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 40,
    paddingHorizontal: 16,
  },
});

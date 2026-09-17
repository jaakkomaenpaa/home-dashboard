import { Pressable, StyleSheet, Text, View } from 'react-native';

import { departureMinutes } from '@/domain/transit/departures';
import { TransitDeparture } from '@/domain/transit/types';
import { useTheme } from '@/theme/ThemeContext';

type Props = {
  departures: TransitDeparture[];
  now?: Date;
  compact?: boolean;
  onSelect?: (departure: TransitDeparture) => void;
};

export function DepartureBoard({ departures, now = new Date(), compact = false, onSelect }: Props) {
  const { theme } = useTheme();
  if (departures.length === 0) {
    return <Text style={{ color: theme.textSecondary }}>No upcoming departures found.</Text>;
  }
  return (
    <View accessibilityRole="list">
      <View style={[styles.row, styles.header, { borderColor: theme.border }]}>
        <Text style={[styles.route, { color: theme.textSecondary }]}>LINE</Text>
        <Text style={[styles.destination, { color: theme.textSecondary }]}>DESTINATION</Text>
        {!compact && <Text style={[styles.stop, { color: theme.textSecondary }]}>STOP</Text>}
        <Text style={[styles.time, { color: theme.textSecondary }]}>DEPARTS</Text>
      </View>
      {departures.map((departure) => {
        const minutes = departureMinutes(departure, now);
        const time = new Date(
          departure.realtimeDeparture ?? departure.scheduledDeparture,
        ).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });
        const status = departure.isCancelled
          ? 'Cancelled'
          : minutes <= 0
            ? 'Due'
            : `${minutes} min`;
        return (
          <Pressable
            accessibilityLabel={`${departure.routeShortName} to ${departure.headsign}, ${status}`}
            accessibilityRole={onSelect === undefined ? 'text' : 'button'}
            disabled={onSelect === undefined}
            key={departure.id}
            onPress={() => onSelect?.(departure)}
            style={[styles.row, { borderColor: theme.border }]}
          >
            <Text style={[styles.routeValue, { color: theme.accent }]}>
              {departure.routeShortName}
            </Text>
            <View style={styles.destination}>
              <Text numberOfLines={1} style={{ color: theme.textPrimary, fontWeight: '600' }}>
                {departure.headsign}
              </Text>
              {departure.delaySeconds !== null && Math.abs(departure.delaySeconds) >= 60 && (
                <Text style={{ color: theme.warning, fontSize: 12 }}>
                  {Math.round(departure.delaySeconds / 60)} min delay
                </Text>
              )}
            </View>
            {!compact && (
              <Text numberOfLines={1} style={[styles.stop, { color: theme.textSecondary }]}>
                {departure.stopName}
                {departure.platformCode === null ? '' : ` · ${departure.platformCode}`}
              </Text>
            )}
            <View style={styles.time}>
              <Text
                style={{
                  color: departure.isCancelled ? theme.error : theme.textPrimary,
                  fontWeight: '700',
                  textDecorationLine: departure.isCancelled ? 'line-through' : 'none',
                }}
              >
                {status}
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{time}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row' },
  header: { minHeight: 32 },
  route: { fontSize: 11, fontWeight: '700', width: 70 },
  routeValue: { fontSize: 19, fontWeight: '800', width: 70 },
  destination: { flex: 1, paddingRight: 12 },
  stop: { fontSize: 13, paddingRight: 12, width: 190 },
  time: { alignItems: 'flex-end', width: 80 },
});

import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { DepartureBoard } from '@/features/transit/DepartureBoard';
import { useTransit } from '@/features/transit/useTransit';
import { useTheme } from '@/theme/ThemeContext';

export function TransitOverviewWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const { snapshot, hasApiKey, error } = useTransit(database);
  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Departures</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/transit')}>
          <Text style={{ color: theme.accent, fontWeight: '700' }}>Details</Text>
        </Pressable>
      </View>
      {!hasApiKey ? (
        <Text style={{ color: theme.textSecondary }}>
          Configure Digitransit on the Transit page.
        </Text>
      ) : snapshot?.selectedStops.length === 0 ? (
        <Text style={{ color: theme.textSecondary }}>Add a stop on the Transit page.</Text>
      ) : (
        <DepartureBoard compact departures={snapshot?.board.departures.slice(0, 5) ?? []} />
      )}
      {(snapshot?.isStale === true || error !== null) && (
        <Text style={{ color: theme.warning, marginTop: 8 }}>
          {snapshot?.isStale === true ? 'Showing saved departures · ' : ''}
          {error ?? snapshot?.lastError}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, marginTop: 16, padding: 20, width: 900 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: { fontSize: 20, fontWeight: '700' },
});

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import {
  UpcomingAlarm,
  getAlarmScheduleLabel,
  getUpcomingAlarms,
} from '@/features/alarms/presentation';
import { getOverviewAlarmActionSummary } from '@/features/overview/presentation';
import { useTheme } from '@/theme/ThemeContext';

export function UpcomingAlarmWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const repository = useMemo(() => new AlarmRepository(database), [database]);
  const [upcoming, setUpcoming] = useState<UpcomingAlarm[]>([]);
  const load = useCallback(async () => {
    setUpcoming(getUpcomingAlarms(await repository.listEnabledAlarms(), new Date()).slice(0, 2));
  }, [repository]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(timer);
    };
  }, [load]);

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <MaterialCommunityIcons color={theme.warning} name="alarm" size={25} />
          <Text style={[styles.title, { color: theme.textPrimary }]}>Upcoming alarm</Text>
        </View>
        <Pressable onPress={() => router.push('/alarms')}>
          <Text style={{ color: theme.accent }}>All alarms　›</Text>
        </Pressable>
      </View>
      {upcoming.length === 0 ? (
        <Text style={{ color: theme.textSecondary }}>No upcoming enabled alarms.</Text>
      ) : (
        upcoming.map(({ alarm, occurrence }) => (
          <Pressable
            key={occurrence.occurrenceKey}
            onPress={() => router.push('/alarms')}
            style={[styles.alarm, { borderColor: theme.border }]}
          >
            <View style={styles.timeRow}>
              <Text style={[styles.window, { color: theme.textPrimary }]}>
                {alarm.startTimeLocal}–{alarm.endTimeLocal}
              </Text>
              <Text style={{ color: theme.success, fontSize: 12, fontWeight: '700' }}>Enabled</Text>
            </View>
            <Text style={{ color: theme.textSecondary }}>
              {occurrence.start.toLocaleDateString('fi-FI', {
                weekday: 'short',
                day: 'numeric',
                month: 'numeric',
              })}{' '}
              · {getAlarmScheduleLabel(alarm)}
            </Text>
            <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12 }}>
              {getOverviewAlarmActionSummary(alarm)}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, flex: 1, padding: 14 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  heading: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  title: { fontSize: 18, fontWeight: '700' },
  alarm: { borderRadius: 8, borderWidth: 1, gap: 4, marginTop: 7, minHeight: 76, padding: 10 },
  timeRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  window: { fontSize: 19, fontVariant: ['tabular-nums'], fontWeight: '700' },
});

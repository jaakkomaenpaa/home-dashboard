import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatOverviewDate, formatOverviewTime } from './presentation';
import { useTheme } from '@/theme/ThemeContext';

export function ClockHeader() {
  const { theme } = useTheme();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);
  const time = formatOverviewTime(now);
  return (
    <View style={styles.header}>
      <View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Overview</Text>
        <Text style={[styles.date, { color: theme.textSecondary }]}>{formatOverviewDate(now)}</Text>
      </View>
      <View accessibilityLabel={`${time.hoursMinutes}:${time.seconds}`} style={styles.clock}>
        <Text style={[styles.hours, { color: theme.textPrimary }]}>{time.hoursMinutes}</Text>
        <Text style={[styles.seconds, { color: theme.textSecondary }]}>:{time.seconds}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 70,
    justifyContent: 'space-between',
  },
  title: { fontSize: 27, fontWeight: '700' },
  date: { fontSize: 15, marginTop: 1 },
  clock: { alignItems: 'baseline', flexDirection: 'row' },
  hours: { fontSize: 43, fontVariant: ['tabular-nums'], fontWeight: '700', letterSpacing: 1 },
  seconds: { fontSize: 25, fontVariant: ['tabular-nums'], fontWeight: '500' },
});

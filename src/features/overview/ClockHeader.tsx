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
    <View style={[styles.card, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <Text style={[styles.date, { color: theme.textSecondary }]}>{formatOverviewDate(now)}</Text>
      <Text style={[styles.weekday, { color: theme.textSecondary }]}>
        {now.toLocaleDateString('en-GB', { weekday: 'long' })}
      </Text>
      <View accessibilityLabel={`${time.hoursMinutes}:${time.seconds}`} style={styles.clock}>
        <Text style={[styles.hours, { color: theme.textPrimary }]}>{time.hoursMinutes}</Text>
        <Text style={[styles.seconds, { color: theme.textSecondary }]}>:{time.seconds}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  date: { fontSize: 24, fontWeight: '600' },
  weekday: { fontSize: 17, marginTop: 2 },
  clock: { alignItems: 'baseline', flexDirection: 'row' },
  hours: { fontSize: 58, fontVariant: ['tabular-nums'], fontWeight: '700', letterSpacing: 1 },
  seconds: { fontSize: 34, fontVariant: ['tabular-nums'], fontWeight: '500' },
});

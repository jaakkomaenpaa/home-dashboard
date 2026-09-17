import Constants from 'expo-constants';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import ExpoDedicatedDevice, {
  DedicatedDeviceStatus,
} from '../../../modules/expo-dedicated-device/src/ExpoDedicatedDeviceModule';
import { useDatabase } from '@/db/DatabaseContext';
import {
  DiagnosticCategory,
  DiagnosticEvent,
  DiagnosticEventRepository,
} from '@/db/repositories/DiagnosticEventRepository';
import { useMotionListener } from '@/integrations/motion/MotionListenerContext';
import { SecureStorage } from '@/security/SecureStorage';
import { DiagnosticsService, IntegrationHealth } from '@/services/DiagnosticsService';
import { useTheme } from '@/theme/ThemeContext';

import { SettingsPanel } from './SettingsPanel';

const categories: (DiagnosticCategory | 'all')[] = [
  'all',
  'system',
  'database',
  'motion',
  'alarm',
  'wiz',
  'spotify',
  'weather',
  'transit',
  'backup',
];

export function DiagnosticsSettings() {
  const database = useDatabase();
  const { theme } = useTheme();
  const motion = useMotionListener();
  const repository = useMemo(() => new DiagnosticEventRepository(database), [database]);
  const service = useMemo(() => new DiagnosticsService(database, new SecureStorage()), [database]);
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [category, setCategory] = useState<DiagnosticCategory | 'all'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dedicatedStatus, setDedicatedStatus] = useState<DedicatedDeviceStatus | null>(null);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [nextHealth, nextEvents] = await Promise.all([
        service.getHealth(Constants.expoConfig?.version ?? 'unknown'),
        repository.list(100),
      ]);
      setHealth(nextHealth);
      setEvents(nextEvents);
      setDedicatedStatus(ExpoDedicatedDevice.getStatus());
    } finally {
      setIsRefreshing(false);
    }
  }, [repository, service]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(initialLoad);
  }, [refresh]);

  const visibleEvents =
    category === 'all' ? events : events.filter((event) => event.category === category);
  const clearLogs = () =>
    Alert.alert('Clear diagnostics?', 'This permanently removes all diagnostic log entries.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => void repository.clear().then(refresh) },
    ]);

  return (
    <View style={styles.stack}>
      <SettingsPanel title="System health" description="Current integration and device status">
        <View style={styles.healthGrid}>
          <Health
            label="App / database"
            value={`${health?.appVersion ?? '…'} / schema ${health?.databaseVersion ?? '…'}`}
          />
          <Health
            label="Internet"
            value={health?.internet ?? 'checking'}
            warning={health?.internet === 'offline'}
          />
          <Health
            label="Spotify"
            value={
              health?.spotifyLastError ??
              (health?.spotifyConnected
                ? `Connected${health.spotifyDefaultDevice === null ? '' : ` · ${health.spotifyDefaultDevice}`}`
                : 'Disconnected')
            }
            warning={health?.spotifyLastError !== null || health?.spotifyConnected === false}
          />
          <Health
            label="Motion"
            value={`${motion.health.isRunning ? 'Running' : 'Stopped'} · port ${motion.health.port}`}
            warning={!motion.health.isRunning}
          />
          <Health
            label="WiZ"
            value={`${health?.wizReachable ?? 0}/${health?.wizTotal ?? 0} reachable`}
            warning={(health?.wizTotal ?? 0) > (health?.wizReachable ?? 0)}
          />
          <Health
            label="Weather"
            value={health?.weatherLastError ?? formatTimestamp(health?.weatherLastSuccess)}
            warning={health?.weatherLastError !== null || health?.weatherLastSuccess === null}
          />
          <Health
            label="Transit"
            value={health?.transitLastError ?? formatTimestamp(health?.transitLastSuccess)}
            warning={health?.transitLastError !== null || health?.transitLastSuccess === null}
          />
          <Health
            label="Last motion"
            value={
              motion.health.lastMotion === null
                ? 'None'
                : formatTimestamp(motion.health.lastMotion.receivedAt)
            }
          />
          <Health
            label="Dedicated mode"
            value={
              dedicatedStatus?.isInLockTaskMode
                ? 'Lock task active'
                : dedicatedStatus?.isDefaultHome
                  ? 'Default Home · boot ready'
                  : 'Setup required'
            }
            warning={!dedicatedStatus?.isDefaultHome}
          />
        </View>
        <Pressable
          onPress={() => void refresh()}
          style={[styles.button, { borderColor: theme.border }]}
        >
          <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
            {isRefreshing ? 'Checking…' : 'Run health checks'}
          </Text>
        </Pressable>
      </SettingsPanel>
      <SettingsPanel title="Diagnostic logs" description="The 100 most recent sanitized events">
        <View style={styles.toolbar}>
          <View style={styles.filters}>
            {categories.map((item) => (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[
                  styles.filter,
                  { backgroundColor: category === item ? theme.accentMuted : theme.panelMuted },
                ]}
              >
                <Text
                  style={{
                    color: category === item ? theme.textPrimary : theme.textSecondary,
                    fontSize: 12,
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={clearLogs}>
            <Text style={{ color: theme.error, fontWeight: '700' }}>Clear logs</Text>
          </Pressable>
        </View>
        {visibleEvents.length === 0 ? (
          <Text style={{ color: theme.textSecondary }}>No matching diagnostic events.</Text>
        ) : (
          visibleEvents.slice(0, 40).map((event) => (
            <View key={event.id} style={[styles.logRow, { borderColor: theme.border }]}>
              <Text style={[styles.logTime, { color: theme.textSecondary }]}>
                {new Date(event.timestamp).toLocaleString()}
              </Text>
              <Text
                style={[
                  styles.logLevel,
                  {
                    color:
                      event.level === 'error'
                        ? theme.error
                        : event.level === 'warn'
                          ? theme.warning
                          : theme.textSecondary,
                  },
                ]}
              >
                {event.level.toUpperCase()}
              </Text>
              <Text style={[styles.logCategory, { color: theme.accent }]}>{event.category}</Text>
              <Text style={[styles.logMessage, { color: theme.textPrimary }]}>{event.message}</Text>
            </View>
          ))
        )}
      </SettingsPanel>
    </View>
  );
}

function Health({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.health, { backgroundColor: theme.panelMuted }]}>
      <Text
        style={{
          color: theme.textSecondary,
          fontSize: 11,
          fontWeight: '700',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
      <Text
        numberOfLines={2}
        style={{ color: warning ? theme.warning : theme.textPrimary, marginTop: 4 }}
      >
        {value}
      </Text>
    </View>
  );
}

function formatTimestamp(value: string | null | undefined): string {
  return value == null ? 'No successful update' : new Date(value).toLocaleString();
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  healthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  health: { borderRadius: 7, minHeight: 65, padding: 10, width: '23.8%' },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  toolbar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  filters: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  filter: { borderRadius: 5, paddingHorizontal: 8, paddingVertical: 6 },
  logRow: { alignItems: 'center', borderTopWidth: 1, flexDirection: 'row', minHeight: 38 },
  logTime: { fontSize: 11, width: 130 },
  logLevel: { fontSize: 11, fontWeight: '700', width: 55 },
  logCategory: { fontSize: 12, width: 70 },
  logMessage: { flex: 1, fontSize: 13 },
});

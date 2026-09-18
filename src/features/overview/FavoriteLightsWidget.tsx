import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { getGroupOverviewState } from '@/features/overview/presentation';
import { nativeUdpTransport } from '@/integrations/wiz/UdpTransport';
import { WizClient } from '@/integrations/wiz/WizClient';
import { WizDevice, WizGroup } from '@/integrations/wiz/types';
import { WizService } from '@/services/WizService';
import { useTheme } from '@/theme/ThemeContext';

const REFRESH_INTERVAL_MS = 30_000;

export function FavoriteLightsWidget() {
  const database = useDatabase();
  const { theme } = useTheme();
  const repository = useMemo(() => new WizRepository(database), [database]);
  const service = useMemo(
    () =>
      new WizService(
        repository,
        new WizClient(nativeUdpTransport),
        new DiagnosticEventRepository(database),
      ),
    [database, repository],
  );
  const [groups, setGroups] = useState<WizGroup[]>([]);
  const [devices, setDevices] = useState<WizDevice[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [nextGroups, nextDevices] = await Promise.all([
      repository.listGroups(),
      repository.listDevices(),
    ]);
    setGroups(nextGroups.filter((group) => group.isFavorite));
    setDevices(nextDevices);
  }, [repository]);

  useEffect(() => {
    let isMounted = true;
    const refresh = async () => {
      const currentDevices = await repository.listDevices();
      await service.refreshAllDevices(currentDevices);
      if (isMounted) await load();
    };
    const initialLoad = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      isMounted = false;
      clearTimeout(initialLoad);
      clearInterval(timer);
    };
  }, [load, repository, service]);

  const updateGroup = async (group: WizGroup, update: { isOn?: boolean; brightness?: number }) => {
    setBusyGroupId(group.id);
    setMessage(null);
    try {
      const result = await service.setGroupState(group, update);
      if (result.isPartialFailure) setMessage('Some bulbs did not respond');
      await load();
    } catch (reason: unknown) {
      setMessage(reason instanceof Error ? reason.message : 'Light command failed');
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <MaterialCommunityIcons color={theme.warning} name="lightbulb" size={25} />
          <Text style={[styles.title, { color: theme.textPrimary }]}>Lights</Text>
        </View>
        <Pressable onPress={() => router.push('/lights')}>
          <Text style={{ color: theme.accent }}>All lights　›</Text>
        </Pressable>
      </View>
      {groups.length === 0 ? (
        <Text style={{ color: theme.textSecondary }}>Mark a light group as favorite.</Text>
      ) : (
        groups.slice(0, 3).map((group) => {
          const state = getGroupOverviewState(group, devices);
          const isBusy = busyGroupId === group.id;
          return (
            <View key={group.id} style={[styles.group, { borderColor: theme.border }]}>
              <Pressable onPress={() => router.push('/lights')} style={styles.groupName}>
                <Text numberOfLines={1} style={{ color: theme.textPrimary, fontWeight: '700' }}>
                  {group.name}
                </Text>
                <Text
                  style={{
                    color: state.reachableCount === 0 ? theme.warning : theme.textSecondary,
                    fontSize: 12,
                  }}
                >
                  {state.reachableCount}/{state.deviceCount} reachable
                  {state.brightness === null ? '' : ` · ${state.brightness}%`}
                </Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Decrease ${group.name} brightness`}
                disabled={isBusy || state.brightness === null}
                onPress={() =>
                  void updateGroup(group, {
                    brightness: Math.max(10, (state.brightness ?? 10) - 10),
                  })
                }
                style={styles.smallButton}
              >
                <Text style={{ color: theme.textSecondary }}>−</Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Increase ${group.name} brightness`}
                disabled={isBusy || state.brightness === null}
                onPress={() =>
                  void updateGroup(group, {
                    brightness: Math.min(100, (state.brightness ?? 90) + 10),
                  })
                }
                style={styles.smallButton}
              >
                <Text style={{ color: theme.textSecondary }}>+</Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Turn ${group.name} ${state.isOn ? 'off' : 'on'}`}
                disabled={isBusy}
                onPress={() => void updateGroup(group, { isOn: !state.isOn })}
                style={[
                  styles.toggle,
                  {
                    backgroundColor: state.isOn ? theme.accent : theme.panelMuted,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text
                  style={{ color: state.isOn ? '#ffffff' : theme.textSecondary, fontWeight: '700' }}
                >
                  {isBusy ? '…' : state.isOn ? 'On' : 'Off'}
                </Text>
              </Pressable>
            </View>
          );
        })
      )}
      {message !== null && <Text style={{ color: theme.warning, fontSize: 12 }}>{message}</Text>}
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
  group: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 7,
    minHeight: 58,
    paddingHorizontal: 9,
  },
  groupName: { flex: 1, justifyContent: 'center', minHeight: 48 },
  smallButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, width: 30 },
  toggle: {
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    width: 52,
  },
});

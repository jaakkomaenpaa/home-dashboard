import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AlarmRepository, SaveAlarmActionInput } from '@/db/repositories/AlarmRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { useDatabase } from '@/db/DatabaseContext';
import { Alarm, AlarmRunHistory, AlarmScheduleType } from '@/domain/alarms/types';
import {
  formatActionDelay,
  getAlarmActionLabel,
  getAlarmScheduleLabel,
  getRunWindowLabel,
  getUpcomingAlarms,
} from '@/features/alarms/presentation';
import { WizScene } from '@/integrations/wiz/types';
import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { SpotifyDevice, SpotifyTrack } from '@/integrations/spotify/types';
import { SecureStorage } from '@/security/SecureStorage';
import { createAlarmEngine } from '@/services/createAlarmEngine';
import { SpotifyService } from '@/services/SpotifyService';
import { useTheme } from '@/theme/ThemeContext';
import { ThemeTokens } from '@/theme/tokens';

const weekdays = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
] as const;

type ActionDraft = SaveAlarmActionInput & { localId: string };

export default function AlarmsScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const repository = useMemo(() => new AlarmRepository(database), [database]);
  const engine = useMemo(() => createAlarmEngine(database), [database]);
  const wizRepository = useMemo(() => new WizRepository(database), [database]);
  const spotifyService = useMemo(
    () =>
      new SpotifyService(
        new SettingsRepository(database),
        new SpotifyRepository(database),
        new SpotifyAuthService(new SecureStorage()),
      ),
    [database],
  );
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [history, setHistory] = useState<AlarmRunHistory[]>([]);
  const [scenes, setScenes] = useState<WizScene[]>([]);
  const [spotifyTracks, setSpotifyTracks] = useState<SpotifyTrack[]>([]);
  const [spotifyDevices, setSpotifyDevices] = useState<SpotifyDevice[]>([]);
  const [trackSearch, setTrackSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scheduleType, setScheduleType] = useState<AlarmScheduleType>('recurring');
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('08:00');
  const [oneTimeDate, setOneTimeDate] = useState(formatLocalDate(new Date()));
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [actions, setActions] = useState<ActionDraft[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [nextAlarms, nextHistory, nextScenes, nextTracks] = await Promise.all([
      repository.listAlarms(),
      repository.listHistory(),
      wizRepository.listScenes(),
      spotifyService.getConfiguredTracks(),
    ]);
    setAlarms(nextAlarms);
    setHistory(nextHistory);
    setScenes(nextScenes);
    setSpotifyTracks(nextTracks);
  }, [repository, spotifyService, wizRepository]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      repository.listAlarms(),
      repository.listHistory(),
      wizRepository.listScenes(),
      spotifyService.getConfiguredTracks(),
      spotifyService.refreshDevices().catch(() => []),
    ]).then(([nextAlarms, nextHistory, nextScenes, nextTracks, nextDevices]) => {
      if (!isMounted) return;
      setAlarms(nextAlarms);
      setHistory(nextHistory);
      setScenes(nextScenes);
      setSpotifyTracks(nextTracks);
      setSpotifyDevices(nextDevices);
    });
    return () => {
      isMounted = false;
    };
  }, [repository, spotifyService, wizRepository]);

  const resetEditor = () => {
    setEditingId(null);
    setScheduleType('recurring');
    setStartTime('07:30');
    setEndTime('08:00');
    setOneTimeDate(formatLocalDate(new Date()));
    setSelectedWeekdays([1, 2, 3, 4, 5]);
    setActions([]);
    setTrackSearch('');
  };

  const editAlarm = (alarm: Alarm) => {
    setEditingId(alarm.id);
    setScheduleType(alarm.scheduleType);
    setStartTime(alarm.startTimeLocal);
    setEndTime(alarm.endTimeLocal);
    setOneTimeDate(alarm.oneTimeDate ?? formatLocalDate(new Date()));
    setSelectedWeekdays(alarm.weekdays);
    setActions(alarm.actions.map((action) => ({ ...action, localId: action.id })));
  };

  const saveAlarm = async () => {
    setFeedback(null);
    try {
      await repository.saveAlarm({
        id: editingId ?? undefined,
        isEnabled:
          editingId === null
            ? true
            : (alarms.find((alarm) => alarm.id === editingId)?.isEnabled ?? true),
        scheduleType,
        startTimeLocal: startTime,
        endTimeLocal: endTime,
        oneTimeDate: scheduleType === 'one_time' ? oneTimeDate : null,
        weekdays: scheduleType === 'recurring' ? selectedWeekdays : [],
        actions: actions.map(({ localId: _localId, ...action }) => action),
      });
      resetEditor();
      await refresh();
      setFeedback('Alarm saved.');
    } catch (error: unknown) {
      setFeedback(error instanceof Error ? error.message : 'Unable to save alarm');
    }
  };

  const addSceneAction = (scene: WizScene) => {
    setActions((current) => [
      ...current,
      {
        localId: `draft-${Date.now()}`,
        type: 'wiz_activate_scene',
        isEnabled: true,
        delayMs: 0,
        config: { type: 'wiz_activate_scene', sceneId: scene.id },
      },
    ]);
  };

  const addSpotifyAction = (track: SpotifyTrack) => {
    setActions((current) => [
      ...current,
      {
        localId: `draft-${Date.now()}`,
        type: 'spotify_play_track',
        isEnabled: true,
        delayMs: 0,
        config: {
          type: 'spotify_play_track',
          trackId: track.id,
          trackUri: track.uri,
          deviceId: null,
        },
      },
    ]);
  };

  const filteredSpotifyTracks = spotifyTracks.filter((track) => {
    const query = trackSearch.trim().toLocaleLowerCase();
    return (
      query === '' || `${track.name} ${track.artists.join(' ')}`.toLocaleLowerCase().includes(query)
    );
  });
  const upcomingAlarms = getUpcomingAlarms(alarms, new Date());

  const moveAction = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= actions.length) return;
    setActions((current) => {
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target]!, copy[index]!];
      return copy;
    });
  };

  const runAlarmNow = async (alarm: Alarm) => {
    setFeedback('Running alarm actions…');
    try {
      const status = await engine.runNow(alarm);
      setFeedback(`Manual run finished: ${status.replace('_', ' ')}.`);
      await refresh();
    } catch (error: unknown) {
      setFeedback(error instanceof Error ? error.message : 'Unable to run alarm');
    }
  };

  const confirmDeleteAlarm = (alarm: Alarm) => {
    Alert.alert(
      'Delete alarm?',
      `${alarm.startTimeLocal}–${alarm.endTimeLocal} and its run history will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void repository.deleteAlarm(alarm.id).then(refresh),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.screen} style={{ backgroundColor: theme.background }}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>Alarms</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Motion-triggered schedule windows
      </Text>
      <View style={styles.columns}>
        <View style={styles.column}>
          <Panel title={editingId === null ? 'Create alarm' : 'Edit alarm'}>
            <View style={styles.row}>
              {(['recurring', 'one_time'] as const).map((type) => (
                <Choice
                  key={type}
                  label={type === 'recurring' ? 'Recurring' : 'One-time'}
                  selected={scheduleType === type}
                  onPress={() => setScheduleType(type)}
                />
              ))}
            </View>
            <View style={styles.row}>
              <Field label="Start (HH:mm)" value={startTime} onChange={setStartTime} />
              <Field label="End (HH:mm)" value={endTime} onChange={setEndTime} />
            </View>
            {scheduleType === 'recurring' ? (
              <View style={styles.wrap}>
                {weekdays.map((day) => (
                  <Choice
                    key={day.value}
                    label={day.label}
                    selected={selectedWeekdays.includes(day.value)}
                    onPress={() =>
                      setSelectedWeekdays((current) =>
                        current.includes(day.value)
                          ? current.filter((value) => value !== day.value)
                          : [...current, day.value],
                      )
                    }
                  />
                ))}
              </View>
            ) : (
              <Field label="Date (YYYY-MM-DD)" value={oneTimeDate} onChange={setOneTimeDate} />
            )}
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Actions</Text>
            {actions.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>
                Add at least one WiZ scene or Spotify track.
              </Text>
            )}
            {actions.map((action, index) => (
              <View key={action.localId} style={[styles.actionRow, { borderColor: theme.border }]}>
                <View style={styles.actionContent}>
                  <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                    {getAlarmActionLabel(action, scenes, spotifyTracks)}
                  </Text>
                  <View style={styles.actionSettingsRow}>
                    <Choice
                      label={action.isEnabled ? 'Enabled' : 'Disabled'}
                      selected={action.isEnabled}
                      onPress={() =>
                        setActions((current) =>
                          current.map((item) =>
                            item.localId === action.localId
                              ? { ...item, isEnabled: !item.isEnabled }
                              : item,
                          ),
                        )
                      }
                    />
                    <View style={styles.delayField}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Delay (seconds)
                      </Text>
                      <TextInput
                        accessibilityLabel="Action delay seconds"
                        keyboardType="number-pad"
                        onChangeText={(value) =>
                          setActions((current) =>
                            current.map((item) =>
                              item.localId === action.localId
                                ? {
                                    ...item,
                                    delayMs: Math.max(0, Math.round(Number(value) * 1000)) || 0,
                                  }
                                : item,
                            ),
                          )
                        }
                        style={[
                          styles.delayInput,
                          { color: theme.textPrimary, borderColor: theme.border },
                        ]}
                        value={String(action.delayMs / 1000)}
                      />
                    </View>
                    <Text style={[styles.delaySummary, { color: theme.textSecondary }]}>
                      {formatActionDelay(action.delayMs)}
                    </Text>
                  </View>
                  {action.config.type === 'spotify_play_track' && (
                    <View style={styles.wrap}>
                      <Choice
                        label="Default device"
                        selected={action.config.deviceId === null}
                        onPress={() => setSpotifyDeviceOverride(action.localId, null, setActions)}
                      />
                      {spotifyDevices
                        .filter((device) => !device.isRestricted)
                        .map((device) => (
                          <Choice
                            key={device.id}
                            label={device.name}
                            selected={
                              action.config.type === 'spotify_play_track' &&
                              action.config.deviceId === device.id
                            }
                            onPress={() =>
                              setSpotifyDeviceOverride(action.localId, device.id, setActions)
                            }
                          />
                        ))}
                    </View>
                  )}
                </View>
                <SmallButton
                  accessibilityLabel="Move action earlier"
                  disabled={index === 0}
                  label="↑"
                  onPress={() => moveAction(index, -1)}
                />
                <SmallButton
                  accessibilityLabel="Move action later"
                  disabled={index === actions.length - 1}
                  label="↓"
                  onPress={() => moveAction(index, 1)}
                />
                <SmallButton
                  label="Remove"
                  onPress={() =>
                    setActions((current) =>
                      current.filter((item) => item.localId !== action.localId),
                    )
                  }
                />
              </View>
            ))}
            <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>Add WiZ scene</Text>
            <View style={styles.wrap}>
              {scenes.map((scene) => (
                <SmallButton
                  key={scene.id}
                  label={`+ ${scene.name}`}
                  onPress={() => addSceneAction(scene)}
                />
              ))}
            </View>
            <Field
              label="Search configured Spotify playlist"
              value={trackSearch}
              onChange={setTrackSearch}
            />
            <View style={styles.trackList}>
              {filteredSpotifyTracks.slice(0, 20).map((track) => (
                <SmallButton
                  key={track.id}
                  label={`+ ${track.name} · ${track.artists.join(', ')}`}
                  onPress={() => addSpotifyAction(track)}
                />
              ))}
              {spotifyTracks.length === 0 && (
                <Text style={{ color: theme.textSecondary }}>
                  Connect Spotify and load a playlist in Settings.
                </Text>
              )}
            </View>
            <View style={styles.row}>
              <PrimaryButton label="Save alarm" onPress={() => void saveAlarm()} />
              {editingId !== null && <SmallButton label="Cancel" onPress={resetEditor} />}
            </View>
            {feedback !== null && <Text style={{ color: theme.textSecondary }}>{feedback}</Text>}
          </Panel>
        </View>
        <View style={styles.column}>
          <Panel title={`Saved alarms (${alarms.length})`}>
            {alarms.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>No alarms configured.</Text>
            )}
            {alarms.map((alarm) => {
              const upcoming = upcomingAlarms.find((item) => item.alarm.id === alarm.id);
              return (
                <View
                  key={alarm.id}
                  style={[
                    styles.card,
                    {
                      borderColor: editingId === alarm.id ? theme.accent : theme.border,
                      backgroundColor: editingId === alarm.id ? theme.accentMuted : theme.panel,
                    },
                  ]}
                >
                  <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                    {alarm.startTimeLocal}–{alarm.endTimeLocal} · {getAlarmScheduleLabel(alarm)}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {alarm.isEnabled
                      ? upcoming === undefined
                        ? 'Enabled · no future occurrence'
                        : `Next: ${upcoming.occurrence.start.toLocaleString()}`
                      : 'Disabled'}{' '}
                    · {alarm.actions.filter((action) => action.isEnabled).length} enabled actions
                  </Text>
                  <View style={styles.wrap}>
                    <SmallButton
                      label={alarm.isEnabled ? 'Disable' : 'Enable'}
                      onPress={() =>
                        void repository.setEnabled(alarm.id, !alarm.isEnabled).then(refresh)
                      }
                    />
                    <SmallButton label="Edit" onPress={() => editAlarm(alarm)} />
                    <SmallButton label="Run now" onPress={() => void runAlarmNow(alarm)} />
                    <SmallButton
                      destructive
                      label="Delete"
                      onPress={() => confirmDeleteAlarm(alarm)}
                    />
                  </View>
                </View>
              );
            })}
          </Panel>
          <Panel title="Upcoming occurrences">
            {upcomingAlarms.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>No enabled upcoming alarms.</Text>
            )}
            {upcomingAlarms.slice(0, 6).map(({ alarm, occurrence }) => (
              <View
                key={occurrence.occurrenceKey}
                style={[styles.upcomingRow, { borderColor: theme.border }]}
              >
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  {occurrence.start.toLocaleDateString()} · {alarm.startTimeLocal}–
                  {alarm.endTimeLocal}
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  {getAlarmScheduleLabel(alarm)} ·{' '}
                  {alarm.actions.filter((action) => action.isEnabled).length} actions
                </Text>
              </View>
            ))}
          </Panel>
          <Panel title="Recent history">
            {history.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>No alarm runs yet.</Text>
            )}
            {history.slice(0, 12).map((run) => (
              <View key={run.id} style={[styles.historyRow, { borderColor: theme.border }]}>
                <Text style={{ color: theme.textPrimary }}>
                  {new Date(run.startedAt).toLocaleString()} · {getRunWindowLabel(run, alarms)} ·{' '}
                  {run.runType}
                </Text>
                <Text style={{ color: getStatusColor(run.overallStatus, theme) }}>
                  {run.overallStatus.replace('_', ' ')} · {run.actionRuns.length} actions
                </Text>
                {run.actionRuns.map((actionRun, index) => (
                  <Text key={actionRun.id} style={{ color: theme.textSecondary }}>
                    Action {index + 1}: {actionRun.status} · {actionRun.attemptCount}{' '}
                    {actionRun.attemptCount === 1 ? 'attempt' : 'attempts'}
                    {actionRun.errorMessage === null ? '' : ` · ${actionRun.errorMessage}`}
                  </Text>
                ))}
              </View>
            ))}
          </Panel>
        </View>
      </View>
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
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange(value: string): void;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
      <TextInput
        onChangeText={onChange}
        style={[
          styles.input,
          {
            backgroundColor: theme.panelMuted,
            borderColor: theme.border,
            color: theme.textPrimary,
          },
        ]}
        value={value}
      />
    </View>
  );
}
function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress(): void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.choice,
        {
          borderColor: selected ? theme.accent : theme.border,
          backgroundColor: selected ? theme.accentMuted : theme.panelMuted,
        },
      ]}
    >
      <Text style={{ color: theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}
function SmallButton({
  label,
  onPress,
  accessibilityLabel,
  destructive = false,
  disabled = false,
}: {
  label: string;
  onPress(): void;
  accessibilityLabel?: string;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallButton,
        { borderColor: destructive ? theme.error : theme.border },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={{ color: destructive ? theme.error : theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}
function PrimaryButton({ label, onPress }: { label: string; onPress(): void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        { backgroundColor: theme.accent },
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}
function setSpotifyDeviceOverride(
  localId: string,
  deviceId: string | null,
  setActions: React.Dispatch<React.SetStateAction<ActionDraft[]>>,
) {
  setActions((current) =>
    current.map((item) => {
      if (item.localId !== localId || item.config.type !== 'spotify_play_track') return item;
      return { ...item, config: { ...item.config, deviceId } };
    }),
  );
}
function formatLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function getStatusColor(status: AlarmRunHistory['overallStatus'], theme: ThemeTokens): string {
  if (status === 'success') return theme.success;
  if (status === 'partial_failure' || status === 'running') return theme.warning;
  return theme.error;
}

const styles = StyleSheet.create({
  screen: { padding: 24 },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
  columns: { flexDirection: 'row', gap: 14, marginTop: 18 },
  column: { flex: 1, gap: 14 },
  panel: { borderRadius: 10, borderWidth: 1, gap: 12, padding: 16 },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  row: { alignItems: 'flex-end', flexDirection: 'row', gap: 9 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  field: { flex: 1 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 5 },
  input: {
    borderRadius: 7,
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  choice: {
    borderRadius: 7,
    borderWidth: 1,
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  smallButton: {
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 10,
  },
  primaryButton: {
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  actionRow: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingTop: 9,
  },
  actionContent: { flex: 1 },
  actionTitle: { fontSize: 14, fontWeight: '700' },
  actionSettingsRow: { alignItems: 'flex-end', flexDirection: 'row', gap: 8, marginTop: 8 },
  delayField: { width: 110 },
  delayInput: { borderBottomWidth: 1, minHeight: 40, paddingHorizontal: 6 },
  delaySummary: { flex: 1, fontSize: 12, paddingBottom: 12 },
  pickerLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  card: { borderRadius: 7, borderWidth: 1, gap: 7, padding: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  historyRow: { borderTopWidth: 1, gap: 3, paddingTop: 9 },
  upcomingRow: { borderTopWidth: 1, gap: 3, paddingTop: 9 },
  disabled: { opacity: 0.42 },
  pressed: { opacity: 0.72 },
  trackList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    maxHeight: 160,
    overflow: 'hidden',
  },
});

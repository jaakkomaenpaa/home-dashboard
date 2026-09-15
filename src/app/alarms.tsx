import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AlarmRepository,
  SaveAlarmActionInput,
} from '@/db/repositories/AlarmRepository';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { useDatabase } from '@/db/DatabaseContext';
import { getNextOccurrence } from '@/domain/alarms/occurrences';
import {
  Alarm,
  AlarmRunHistory,
  AlarmScheduleType,
} from '@/domain/alarms/types';
import { WizScene } from '@/integrations/wiz/types';
import {
  AlarmActionRunner,
  FakeAlarmActionExecutor,
} from '@/services/AlarmActionRunner';
import { AlarmEngine } from '@/services/AlarmEngine';
import { useTheme } from '@/theme/ThemeContext';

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
  const engine = useMemo(() => {
    const fake = new FakeAlarmActionExecutor();
    return new AlarmEngine(
      repository,
      new AlarmActionRunner(repository, {
        spotify_play_track: fake,
        wiz_activate_scene: fake,
      }),
      new DiagnosticEventRepository(database),
    );
  }, [database, repository]);
  const wizRepository = useMemo(() => new WizRepository(database), [database]);
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [history, setHistory] = useState<AlarmRunHistory[]>([]);
  const [scenes, setScenes] = useState<WizScene[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scheduleType, setScheduleType] =
    useState<AlarmScheduleType>('recurring');
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('08:00');
  const [oneTimeDate, setOneTimeDate] = useState(formatLocalDate(new Date()));
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [actions, setActions] = useState<ActionDraft[]>([]);
  const [spotifyTrackId, setSpotifyTrackId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [nextAlarms, nextHistory, nextScenes] = await Promise.all([
      repository.listAlarms(),
      repository.listHistory(),
      wizRepository.listScenes(),
    ]);
    setAlarms(nextAlarms);
    setHistory(nextHistory);
    setScenes(nextScenes);
  }, [repository, wizRepository]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      repository.listAlarms(),
      repository.listHistory(),
      wizRepository.listScenes(),
    ]).then(([nextAlarms, nextHistory, nextScenes]) => {
      if (!isMounted) return;
      setAlarms(nextAlarms);
      setHistory(nextHistory);
      setScenes(nextScenes);
    });
    return () => {
      isMounted = false;
    };
  }, [repository, wizRepository]);

  const resetEditor = () => {
    setEditingId(null);
    setScheduleType('recurring');
    setStartTime('07:30');
    setEndTime('08:00');
    setOneTimeDate(formatLocalDate(new Date()));
    setSelectedWeekdays([1, 2, 3, 4, 5]);
    setActions([]);
    setSpotifyTrackId('');
  };

  const editAlarm = (alarm: Alarm) => {
    setEditingId(alarm.id);
    setScheduleType(alarm.scheduleType);
    setStartTime(alarm.startTimeLocal);
    setEndTime(alarm.endTimeLocal);
    setOneTimeDate(alarm.oneTimeDate ?? formatLocalDate(new Date()));
    setSelectedWeekdays(alarm.weekdays);
    setActions(
      alarm.actions.map((action) => ({ ...action, localId: action.id })),
    );
  };

  const saveAlarm = async () => {
    setFeedback(null);
    try {
      await repository.saveAlarm({
        id: editingId ?? undefined,
        isEnabled:
          editingId === null
            ? true
            : (alarms.find((alarm) => alarm.id === editingId)?.isEnabled ??
              true),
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
      setFeedback(
        error instanceof Error ? error.message : 'Unable to save alarm',
      );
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

  const addSpotifyAction = () => {
    const trackId = spotifyTrackId.trim();
    if (trackId === '') {
      setFeedback('Enter a Spotify track ID first.');
      return;
    }
    setActions((current) => [
      ...current,
      {
        localId: `draft-${Date.now()}`,
        type: 'spotify_play_track',
        isEnabled: true,
        delayMs: 0,
        config: {
          type: 'spotify_play_track',
          trackId,
          trackUri: `spotify:track:${trackId}`,
          deviceId: null,
        },
      },
    ]);
    setSpotifyTrackId('');
  };

  const moveAction = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= actions.length) return;
    setActions((current) => {
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target]!, copy[index]!];
      return copy;
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      style={{ backgroundColor: theme.background }}
    >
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
              <Field
                label="Start (HH:mm)"
                value={startTime}
                onChange={setStartTime}
              />
              <Field
                label="End (HH:mm)"
                value={endTime}
                onChange={setEndTime}
              />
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
              <Field
                label="Date (YYYY-MM-DD)"
                value={oneTimeDate}
                onChange={setOneTimeDate}
              />
            )}
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Actions
            </Text>
            {actions.map((action, index) => (
              <View
                key={action.localId}
                style={[styles.actionRow, { borderColor: theme.border }]}
              >
                <View style={styles.actionContent}>
                  <Text style={{ color: theme.textPrimary }}>
                    {describeAction(action, scenes)}
                  </Text>
                  <TextInput
                    accessibilityLabel="Action delay milliseconds"
                    keyboardType="number-pad"
                    onChangeText={(value) =>
                      setActions((current) =>
                        current.map((item) =>
                          item.localId === action.localId
                            ? { ...item, delayMs: Number(value) || 0 }
                            : item,
                        ),
                      )
                    }
                    style={[
                      styles.delayInput,
                      { color: theme.textPrimary, borderColor: theme.border },
                    ]}
                    value={String(action.delayMs)}
                  />
                </View>
                <SmallButton label="↑" onPress={() => moveAction(index, -1)} />
                <SmallButton label="↓" onPress={() => moveAction(index, 1)} />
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
            <View style={styles.wrap}>
              {scenes.map((scene) => (
                <SmallButton
                  key={scene.id}
                  label={`+ ${scene.name}`}
                  onPress={() => addSceneAction(scene)}
                />
              ))}
            </View>
            <View style={styles.row}>
              <Field
                label="Spotify track ID (fake executor)"
                value={spotifyTrackId}
                onChange={setSpotifyTrackId}
              />
              <SmallButton label="Add track" onPress={addSpotifyAction} />
            </View>
            <View style={styles.row}>
              <PrimaryButton
                label="Save alarm"
                onPress={() => void saveAlarm()}
              />
              {editingId !== null && (
                <SmallButton label="Cancel" onPress={resetEditor} />
              )}
            </View>
            {feedback !== null && (
              <Text style={{ color: theme.textSecondary }}>{feedback}</Text>
            )}
          </Panel>
        </View>
        <View style={styles.column}>
          <Panel title={`Saved alarms (${alarms.length})`}>
            {alarms.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>
                No alarms configured.
              </Text>
            )}
            {alarms.map((alarm) => {
              const next = getNextOccurrence(alarm, new Date());
              return (
                <View
                  key={alarm.id}
                  style={[styles.card, { borderColor: theme.border }]}
                >
                  <Text
                    style={[styles.cardTitle, { color: theme.textPrimary }]}
                  >
                    {alarm.startTimeLocal}–{alarm.endTimeLocal} ·{' '}
                    {alarm.scheduleType === 'recurring'
                      ? alarm.weekdays
                          .map(
                            (day) =>
                              weekdays.find((item) => item.value === day)
                                ?.label,
                          )
                          .join(', ')
                      : alarm.oneTimeDate}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {alarm.isEnabled
                      ? next === null
                        ? 'Enabled · no future occurrence'
                        : `Next: ${next.start.toLocaleString()}`
                      : 'Disabled'}{' '}
                    · {alarm.actions.length} actions
                  </Text>
                  <View style={styles.wrap}>
                    <SmallButton
                      label={alarm.isEnabled ? 'Disable' : 'Enable'}
                      onPress={() =>
                        void repository
                          .setEnabled(alarm.id, !alarm.isEnabled)
                          .then(refresh)
                      }
                    />
                    <SmallButton
                      label="Edit"
                      onPress={() => editAlarm(alarm)}
                    />
                    <SmallButton
                      label="Run now"
                      onPress={() =>
                        void engine.runNow(alarm).then(async (status) => {
                          setFeedback(`Manual run: ${status}`);
                          await refresh();
                        })
                      }
                    />
                    <SmallButton
                      label="Delete"
                      onPress={() =>
                        void repository.deleteAlarm(alarm.id).then(refresh)
                      }
                    />
                  </View>
                </View>
              );
            })}
          </Panel>
          <Panel title="Recent history">
            {history.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>
                No alarm runs yet.
              </Text>
            )}
            {history.slice(0, 12).map((run) => (
              <View
                key={run.id}
                style={[styles.historyRow, { borderColor: theme.border }]}
              >
                <Text style={{ color: theme.textPrimary }}>
                  {new Date(run.startedAt).toLocaleString()} · {run.runType}
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  {run.overallStatus} · {run.actionRuns.length} actions
                </Text>
              </View>
            ))}
          </Panel>
        </View>
      </View>
    </ScrollView>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.panel, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
        {title}
      </Text>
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
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
      </Text>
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
function SmallButton({ label, onPress }: { label: string; onPress(): void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.smallButton, { borderColor: theme.border }]}
    >
      <Text style={{ color: theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}
function PrimaryButton({ label, onPress }: { label: string; onPress(): void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.primaryButton, { backgroundColor: theme.accent }]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}
function describeAction(action: ActionDraft, scenes: WizScene[]): string {
  if (action.config.type === 'wiz_activate_scene') {
    const sceneId = action.config.sceneId;
    return `WiZ scene: ${scenes.find((scene) => scene.id === sceneId)?.name ?? sceneId}`;
  }
  return `Spotify track: ${action.config.trackId}`;
}
function formatLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  smallButton: {
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 10,
  },
  primaryButton: {
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 44,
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
  delayInput: { borderBottomWidth: 1, marginTop: 4, minHeight: 36 },
  card: { borderTopWidth: 1, gap: 7, paddingTop: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  historyRow: { borderTopWidth: 1, gap: 3, paddingTop: 9 },
});

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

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
import { ensureDefaultWizScenes } from '@/services/DefaultWizScenes';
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
  const [isActionPickerOpen, setIsActionPickerOpen] = useState(false);
  const [isAlarmEditorOpen, setIsAlarmEditorOpen] = useState(false);

  const refresh = useCallback(async () => {
    await ensureDefaultWizScenes(wizRepository);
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
    void ensureDefaultWizScenes(wizRepository)
      .then(() =>
        Promise.all([
          repository.listAlarms(),
          repository.listHistory(),
          wizRepository.listScenes(),
          spotifyService.getConfiguredTracks(),
          spotifyService.refreshDevices().catch(() => []),
        ]),
      )
      .then(([nextAlarms, nextHistory, nextScenes, nextTracks, nextDevices]) => {
        if (!isMounted) return;
        setAlarms(nextAlarms);
        setHistory(nextHistory);
        setScenes(nextScenes);
        setSpotifyTracks(nextTracks);
        setSpotifyDevices(nextDevices);
        const firstAlarm = nextAlarms[0];
        if (firstAlarm !== undefined) {
          setEditingId(firstAlarm.id);
          setScheduleType(firstAlarm.scheduleType);
          setStartTime(firstAlarm.startTimeLocal);
          setEndTime(firstAlarm.endTimeLocal);
          setOneTimeDate(firstAlarm.oneTimeDate ?? formatLocalDate(new Date()));
          setSelectedWeekdays(firstAlarm.weekdays);
          setActions(firstAlarm.actions.map((action) => ({ ...action, localId: action.id })));
        }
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
    setIsActionPickerOpen(false);
  };

  const editAlarm = (alarm: Alarm) => {
    setEditingId(alarm.id);
    setScheduleType(alarm.scheduleType);
    setStartTime(alarm.startTimeLocal);
    setEndTime(alarm.endTimeLocal);
    setOneTimeDate(alarm.oneTimeDate ?? formatLocalDate(new Date()));
    setSelectedWeekdays(alarm.weekdays);
    setActions(alarm.actions.map((action) => ({ ...action, localId: action.id })));
    setIsActionPickerOpen(false);
  };

  const saveAlarm = async () => {
    setFeedback(null);
    try {
      const savedAlarm = await repository.saveAlarm({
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
      await refresh();
      editAlarm(savedAlarm);
      setIsAlarmEditorOpen(false);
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
    setIsActionPickerOpen(false);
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
    setIsActionPickerOpen(false);
  };

  const filteredSpotifyTracks = spotifyTracks.filter((track) => {
    const query = trackSearch.trim().toLocaleLowerCase();
    return (
      query === '' || `${track.name} ${track.artists.join(' ')}`.toLocaleLowerCase().includes(query)
    );
  });
  const upcomingAlarms = getUpcomingAlarms(alarms, new Date());
  const selectedAlarm = alarms.find((alarm) => alarm.id === editingId) ?? null;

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
      <View style={styles.pageHeader}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Alarms</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Motion-triggered alarms that activate within time windows
          </Text>
        </View>
        <PrimaryButton
          icon="plus"
          label="Add alarm"
          onPress={() => {
            resetEditor();
            setIsAlarmEditorOpen(true);
          }}
        />
      </View>
      <View style={styles.columns}>
        <View style={styles.editorColumn}>
          <Panel icon="alarm-light-outline" title="Alarm details">
            {selectedAlarm === null ? (
              <Text style={{ color: theme.textSecondary }}>Select an alarm from the list.</Text>
            ) : (
              <>
                <View style={styles.detailSummaryHeader}>
                  <View>
                    <Text style={[styles.detailTime, { color: theme.textPrimary }]}>
                      {selectedAlarm.startTimeLocal} – {selectedAlarm.endTimeLocal}
                    </Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {getAlarmScheduleLabel(selectedAlarm)}
                    </Text>
                  </View>
                  <Switch
                    value={selectedAlarm.isEnabled}
                    onValueChange={(enabled) =>
                      void repository.setEnabled(selectedAlarm.id, enabled).then(refresh)
                    }
                    trackColor={{ false: theme.border, true: theme.accent }}
                  />
                </View>
                <View style={[styles.summarySection, { borderColor: theme.border }]}>
                  <View style={styles.sectionHeading}>
                    <MaterialCommunityIcons color={theme.accent} name="play" size={24} />
                    <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Actions</Text>
                  </View>
                  {selectedAlarm.actions.map((action) => (
                    <View
                      key={action.id}
                      style={[
                        styles.summaryAction,
                        { backgroundColor: theme.panelMuted, borderColor: theme.border },
                      ]}
                    >
                      <MaterialCommunityIcons
                        color={action.type === 'spotify_play_track' ? '#1ed760' : theme.warning}
                        name={action.type === 'spotify_play_track' ? 'spotify' : 'lightbulb-on'}
                        size={27}
                      />
                      <View style={styles.actionContent}>
                        <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                          {getAlarmActionLabel(action, scenes, spotifyTracks)}
                        </Text>
                        <Text style={{ color: theme.textSecondary }}>
                          {formatActionDelay(action.delayMs)}
                        </Text>
                      </View>
                    </View>
                  ))}
                  {selectedAlarm.actions.length === 0 && (
                    <Text style={{ color: theme.textSecondary }}>No actions configured.</Text>
                  )}
                </View>
                <View style={styles.summaryButtons}>
                  <SmallButton
                    icon="pencil-outline"
                    label="Edit alarm"
                    onPress={() => setIsAlarmEditorOpen(true)}
                  />
                  <SmallButton
                    icon="play"
                    label="Run now (test)"
                    onPress={() => void runAlarmNow(selectedAlarm)}
                  />
                  <Pressable
                    onPress={() => confirmDeleteAlarm(selectedAlarm)}
                    style={styles.detailDeleteAction}
                  >
                    <MaterialCommunityIcons color={theme.error} name="delete-outline" size={20} />
                    <Text style={{ color: theme.error }}>Delete</Text>
                  </Pressable>
                </View>
              </>
            )}
          </Panel>
          <Modal
            animationType="fade"
            onRequestClose={() => setIsAlarmEditorOpen(false)}
            transparent
            visible={isAlarmEditorOpen}
          >
            <View style={styles.modalBackdrop}>
              <ScrollView
                contentContainerStyle={styles.alarmModalScroll}
                nestedScrollEnabled
                style={[
                  styles.alarmModal,
                  { backgroundColor: theme.panel, borderColor: theme.border },
                ]}
              >
                <Panel
                  icon="alarm-light-outline"
                  title={editingId === null ? 'New alarm' : 'Alarm details'}
                  unframed
                >
                  <View style={styles.detailToolbar}>
                    <View style={styles.sectionHeading}>
                      <MaterialCommunityIcons color={theme.accent} name="clock-outline" size={24} />
                      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                        Time window
                      </Text>
                    </View>
                    {editingId !== null && (
                      <Pressable
                        onPress={() => {
                          const alarm = alarms.find((item) => item.id === editingId);
                          if (alarm !== undefined) confirmDeleteAlarm(alarm);
                        }}
                        style={styles.deleteAction}
                      >
                        <MaterialCommunityIcons
                          color={theme.error}
                          name="delete-outline"
                          size={20}
                        />
                        <Text style={{ color: theme.error }}>Delete</Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => setIsAlarmEditorOpen(false)}
                      style={styles.closeButton}
                    >
                      <MaterialCommunityIcons color={theme.textSecondary} name="close" size={24} />
                    </Pressable>
                  </View>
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
                    <TimeInput label="Start time" value={startTime} onChange={setStartTime} />
                    <TimeInput label="End time" value={endTime} onChange={setEndTime} />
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
                  <View style={styles.actionsHeading}>
                    <View style={styles.sectionHeading}>
                      <MaterialCommunityIcons color={theme.accent} name="play" size={24} />
                      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                        Actions
                      </Text>
                    </View>
                    <SmallButton
                      icon="plus"
                      label="Add action"
                      onPress={() => setIsActionPickerOpen((current) => !current)}
                    />
                  </View>
                  {actions.length === 0 && (
                    <Text style={{ color: theme.textSecondary }}>
                      Add at least one WiZ scene or Spotify track.
                    </Text>
                  )}
                  {actions.map((action, index) => (
                    <View
                      key={action.localId}
                      style={[styles.actionRow, { borderColor: theme.border }]}
                    >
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
                          <DelaySelect
                            value={action.delayMs / 1000}
                            onChange={(seconds) =>
                              setActions((current) =>
                                current.map((item) =>
                                  item.localId === action.localId
                                    ? { ...item, delayMs: seconds * 1000 }
                                    : item,
                                ),
                              )
                            }
                          />
                        </View>
                        {action.config.type === 'spotify_play_track' && (
                          <View style={styles.wrap}>
                            <Choice
                              label="Default device"
                              selected={action.config.deviceId === null}
                              onPress={() =>
                                setSpotifyDeviceOverride(action.localId, null, setActions)
                              }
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
                  {isActionPickerOpen && (
                    <View style={[styles.actionPicker, { borderColor: theme.border }]}>
                      <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>
                        WiZ scene
                      </Text>
                      <View style={styles.wrap}>
                        {scenes.map((scene) => (
                          <SmallButton
                            key={scene.id}
                            label={scene.name}
                            onPress={() => addSceneAction(scene)}
                          />
                        ))}
                      </View>
                      <Field
                        label="Search configured Spotify playlist"
                        value={trackSearch}
                        onChange={setTrackSearch}
                      />
                      <ScrollView nestedScrollEnabled style={styles.songDropdown}>
                        {filteredSpotifyTracks.map((track) => (
                          <SmallButton
                            key={track.id}
                            label={`${track.name} · ${track.artists.join(', ')}`}
                            onPress={() => addSpotifyAction(track)}
                          />
                        ))}
                        {spotifyTracks.length === 0 && (
                          <Text style={{ color: theme.textSecondary }}>
                            Connect Spotify and load a playlist in Settings.
                          </Text>
                        )}
                      </ScrollView>
                    </View>
                  )}
                  <View style={styles.row}>
                    <PrimaryButton label="Save alarm" onPress={() => void saveAlarm()} />
                    {editingId !== null && (
                      <SmallButton
                        icon="play"
                        label="Run now (test)"
                        onPress={() => {
                          const alarm = alarms.find((item) => item.id === editingId);
                          if (alarm !== undefined) void runAlarmNow(alarm);
                        }}
                      />
                    )}
                  </View>
                  {feedback !== null && (
                    <Text style={{ color: theme.textSecondary }}>{feedback}</Text>
                  )}
                </Panel>
              </ScrollView>
            </View>
          </Modal>
          <Panel icon="calendar-blank-outline" title="Upcoming occurrences">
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
        </View>
        <View style={styles.listColumn}>
          <Panel icon="alarm" title={`Alarms (${alarms.length})`}>
            {alarms.length === 0 && (
              <Text style={{ color: theme.textSecondary }}>No alarms configured.</Text>
            )}
            {alarms.map((alarm) => {
              const hour = Number(alarm.startTimeLocal.slice(0, 2));
              return (
                <Pressable
                  key={alarm.id}
                  onPress={() => editAlarm(alarm)}
                  style={[
                    styles.card,
                    {
                      borderColor: editingId === alarm.id ? theme.accent : theme.border,
                      backgroundColor: editingId === alarm.id ? theme.accentMuted : theme.panel,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    color={hour >= 20 ? '#806cff' : theme.warning}
                    name={hour >= 20 ? 'weather-night' : 'white-balance-sunny'}
                    size={31}
                  />
                  <View style={styles.alarmRowContent}>
                    <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                      {alarm.startTimeLocal} – {alarm.endTimeLocal}
                    </Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {getAlarmScheduleLabel(alarm)}
                    </Text>
                  </View>
                  <Switch
                    value={alarm.isEnabled}
                    onValueChange={(enabled) =>
                      void repository.setEnabled(alarm.id, enabled).then(refresh)
                    }
                    trackColor={{ false: theme.border, true: theme.accent }}
                  />
                  <MaterialCommunityIcons
                    color={theme.textSecondary}
                    name="chevron-right"
                    size={23}
                  />
                </Pressable>
              );
            })}
          </Panel>
          <Panel icon="history" title="Recent activity">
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

function Panel({
  title,
  icon,
  unframed = false,
  children,
}: {
  title: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  unframed?: boolean;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.panel, borderColor: theme.border },
        unframed && styles.unframedPanel,
      ]}
    >
      <View style={styles.panelHeading}>
        {icon !== undefined && (
          <MaterialCommunityIcons color={theme.accent} name={icon} size={25} />
        )}
        <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>{title}</Text>
      </View>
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

function TimeInput({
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
      <View
        style={[styles.timeInput, { backgroundColor: theme.panelMuted, borderColor: theme.border }]}
      >
        <Pressable
          accessibilityLabel={`Move ${label} five minutes earlier`}
          onPress={() => onChange(shiftTime(value, -5))}
          style={styles.timeStepButton}
        >
          <MaterialCommunityIcons color={theme.textSecondary} name="minus" size={20} />
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          onChangeText={onChange}
          selectTextOnFocus
          style={[styles.timeTextInput, { color: theme.textPrimary }]}
          value={value}
        />
        <MaterialCommunityIcons color={theme.textSecondary} name="clock-outline" size={19} />
        <Pressable
          accessibilityLabel={`Move ${label} five minutes later`}
          onPress={() => onChange(shiftTime(value, 5))}
          style={styles.timeStepButton}
        >
          <MaterialCommunityIcons color={theme.textSecondary} name="plus" size={20} />
        </Pressable>
      </View>
    </View>
  );
}

function DelaySelect({ value, onChange }: { value: number; onChange(value: number): void }) {
  const { theme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <View style={styles.delayField}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Delay</Text>
        <Pressable
          accessibilityLabel="Select action delay"
          onPress={() => setIsOpen(true)}
          style={[
            styles.delaySelect,
            { backgroundColor: theme.panelMuted, borderColor: theme.border },
          ]}
        >
          <Text style={{ color: theme.textPrimary }}>{value} s</Text>
          <MaterialCommunityIcons color={theme.textSecondary} name="chevron-down" size={20} />
        </Pressable>
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
        transparent
        visible={isOpen}
      >
        <Pressable onPress={() => setIsOpen(false)} style={styles.selectBackdrop}>
          <View
            style={[styles.selectMenu, { backgroundColor: theme.panel, borderColor: theme.border }]}
          >
            <Text style={[styles.selectTitle, { color: theme.textPrimary }]}>Action delay</Text>
            <ScrollView nestedScrollEnabled>
              {Array.from({ length: 31 }, (_, seconds) => (
                <Pressable
                  key={seconds}
                  onPress={() => {
                    onChange(seconds);
                    setIsOpen(false);
                  }}
                  style={[
                    styles.selectOption,
                    { borderColor: theme.border },
                    value === seconds && { backgroundColor: theme.accentMuted },
                  ]}
                >
                  <Text style={{ color: theme.textPrimary }}>
                    {seconds === 0 ? 'At trigger' : `${seconds} seconds`}
                  </Text>
                  {value === seconds && (
                    <MaterialCommunityIcons color={theme.accent} name="check" size={20} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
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
  icon,
  onPress,
  accessibilityLabel,
  destructive = false,
  disabled = false,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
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
      {icon !== undefined && (
        <MaterialCommunityIcons color={theme.textPrimary} name={icon} size={18} />
      )}
      <Text style={{ color: destructive ? theme.error : theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}
function PrimaryButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress(): void;
}) {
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
      {icon !== undefined && <MaterialCommunityIcons color="#ffffff" name={icon} size={20} />}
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
function shiftTime(value: string, minutes: number): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (match === null) return value;
  const hours = Number(match[1]);
  const currentMinutes = Number(match[2]);
  if (hours > 23 || currentMinutes > 59) return value;
  const minutesPerDay = 24 * 60;
  const shifted = (hours * 60 + currentMinutes + minutes + minutesPerDay) % minutesPerDay;
  return `${String(Math.floor(shifted / 60)).padStart(2, '0')}:${String(shifted % 60).padStart(2, '0')}`;
}
function getStatusColor(status: AlarmRunHistory['overallStatus'], theme: ThemeTokens): string {
  if (status === 'success') return theme.success;
  if (status === 'partial_failure' || status === 'running') return theme.warning;
  return theme.error;
}

const styles = StyleSheet.create({
  screen: { minHeight: 752, padding: 22 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
  columns: { flexDirection: 'row-reverse', gap: 14, marginTop: 18, alignItems: 'flex-start' },
  editorColumn: { flex: 1.7, gap: 14 },
  listColumn: { flex: 1, gap: 14 },
  panel: { borderRadius: 10, borderWidth: 1, gap: 12, padding: 16 },
  unframedPanel: { borderWidth: 0, borderRadius: 0, padding: 0 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  actionsHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actionPicker: { borderTopWidth: 1, paddingTop: 12, gap: 10 },
  detailToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  deleteAction: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryButton: {
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
  delaySelect: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeInput: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  timeStepButton: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  timeTextInput: { flex: 1, minHeight: 46, textAlign: 'center', fontSize: 17, fontWeight: '600' },
  pickerLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  card: {
    minHeight: 66,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  alarmRowContent: { flex: 1, gap: 3 },
  detailSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailTime: { fontSize: 25, fontWeight: '700', marginBottom: 4 },
  summarySection: { borderTopWidth: 1, paddingTop: 14, gap: 10 },
  summaryAction: {
    minHeight: 66,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  detailDeleteAction: {
    minHeight: 46,
    marginLeft: 'auto',
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#00000099',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 26,
  },
  alarmModal: { width: 760, maxWidth: '100%', maxHeight: '92%', borderWidth: 1, borderRadius: 12 },
  alarmModalScroll: { padding: 26 },
  selectBackdrop: {
    flex: 1,
    backgroundColor: '#00000099',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  selectMenu: {
    width: 340,
    maxWidth: '100%',
    maxHeight: 560,
    borderWidth: 1,
    borderRadius: 11,
    padding: 14,
  },
  selectTitle: { fontSize: 19, fontWeight: '700', marginBottom: 8 },
  selectOption: {
    minHeight: 46,
    borderTopWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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
  songDropdown: { maxHeight: 220 },
});

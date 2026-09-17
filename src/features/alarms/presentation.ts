import { getNextOccurrence } from '@/domain/alarms/occurrences';
import { Alarm, AlarmAction, AlarmOccurrence, AlarmRunHistory } from '@/domain/alarms/types';
import { SpotifyTrack } from '@/integrations/spotify/types';
import { WizScene } from '@/integrations/wiz/types';

const weekdayLabels = new Map([
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [7, 'Sun'],
]);

export type UpcomingAlarm = { alarm: Alarm; occurrence: AlarmOccurrence };

export function getUpcomingAlarms(alarms: Alarm[], after: Date): UpcomingAlarm[] {
  return alarms
    .map((alarm) => ({ alarm, occurrence: getNextOccurrence(alarm, after) }))
    .filter((item): item is UpcomingAlarm => item.occurrence !== null)
    .sort(
      (left, right) =>
        left.occurrence.start.getTime() - right.occurrence.start.getTime() ||
        left.alarm.createdAt.localeCompare(right.alarm.createdAt) ||
        left.alarm.id.localeCompare(right.alarm.id),
    );
}

export function getAlarmScheduleLabel(alarm: Alarm): string {
  if (alarm.scheduleType === 'one_time') return alarm.oneTimeDate ?? 'Date required';
  return alarm.weekdays.map((weekday) => weekdayLabels.get(weekday) ?? String(weekday)).join(', ');
}

export function getAlarmActionLabel(
  action: Pick<AlarmAction, 'config'>,
  scenes: WizScene[],
  tracks: SpotifyTrack[],
): string {
  const config = action.config;
  if (config.type === 'wiz_activate_scene') {
    return `WiZ · ${scenes.find((scene) => scene.id === config.sceneId)?.name ?? config.sceneId}`;
  }
  const track = tracks.find((item) => item.id === config.trackId);
  return track === undefined
    ? `Spotify · ${config.trackId}`
    : `Spotify · ${track.name} — ${track.artists.join(', ')}`;
}

export function formatActionDelay(delayMs: number): string {
  return delayMs === 0 ? 'At trigger' : `${delayMs / 1000}s after trigger`;
}

export function getRunWindowLabel(run: AlarmRunHistory, alarms: Alarm[]): string {
  const alarm = alarms.find((item) => item.id === run.alarmId);
  return alarm === undefined ? 'Removed alarm' : `${alarm.startTimeLocal}–${alarm.endTimeLocal}`;
}

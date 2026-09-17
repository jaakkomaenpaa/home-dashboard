import {
  formatActionDelay,
  getAlarmActionLabel,
  getAlarmScheduleLabel,
  getUpcomingAlarms,
} from '@/features/alarms/presentation';
import { Alarm } from '@/domain/alarms/types';

function alarm(overrides: Partial<Alarm> = {}): Alarm {
  return {
    id: 'alarm-1',
    isEnabled: true,
    scheduleType: 'recurring',
    startTimeLocal: '07:30',
    endTimeLocal: '08:00',
    oneTimeDate: null,
    weekdays: [1, 3, 5],
    actions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('alarm UI presentation', () => {
  it('sorts upcoming enabled occurrences chronologically', () => {
    const later = alarm({ id: 'later', startTimeLocal: '08:00' });
    const earlier = alarm({ id: 'earlier', startTimeLocal: '07:00' });
    expect(
      getUpcomingAlarms([later, earlier], new Date(2026, 8, 14, 6, 0)).map((item) => item.alarm.id),
    ).toEqual(['earlier', 'later']);
  });

  it('formats schedule and relative action delay clearly', () => {
    expect(getAlarmScheduleLabel(alarm())).toBe('Mon, Wed, Fri');
    expect(formatActionDelay(0)).toBe('At trigger');
    expect(formatActionDelay(30_000)).toBe('30s after trigger');
  });

  it('uses cached track metadata in action summaries', () => {
    expect(
      getAlarmActionLabel(
        {
          config: {
            type: 'spotify_play_track',
            trackId: 'track',
            trackUri: 'spotify:track:track',
            deviceId: null,
          },
        },
        [],
        [
          {
            id: 'track',
            uri: 'spotify:track:track',
            name: 'Morning',
            artists: ['Artist'],
            albumName: null,
            imageUrl: null,
            externalUrl: null,
            playlistId: 'playlist',
          },
        ],
      ),
    ).toBe('Spotify · Morning — Artist');
  });
});

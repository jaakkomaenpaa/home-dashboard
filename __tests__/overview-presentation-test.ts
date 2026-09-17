import {
  formatOverviewDate,
  formatOverviewTime,
  getGroupOverviewState,
  getOverviewAlarmActionSummary,
} from '@/features/overview/presentation';
import { Alarm } from '@/domain/alarms/types';
import { WizDevice, WizGroup } from '@/integrations/wiz/types';

describe('overview presentation', () => {
  test('formats the required date and time including seconds', () => {
    const date = new Date(2026, 8, 14, 7, 5, 9);
    expect(formatOverviewDate(date)).toBe('14.9.2026');
    expect(formatOverviewTime(date)).toEqual({ hoursMinutes: '07:05', seconds: '09' });
  });

  test('summarizes group reachability, power, and brightness', () => {
    const group = { id: 'group', deviceIds: ['one', 'two'] } as WizGroup;
    const devices = [
      { id: 'one', lastError: null, state: { isOn: true, brightness: 60 } },
      { id: 'two', lastError: 'offline', state: { isOn: false, brightness: 10 } },
    ] as WizDevice[];
    expect(getGroupOverviewState(group, devices)).toEqual({
      isOn: true,
      reachableCount: 1,
      deviceCount: 2,
      brightness: 60,
    });
  });

  test('summarizes enabled alarm actions', () => {
    const alarm = {
      actions: [
        { type: 'wiz_activate_scene', isEnabled: true },
        { type: 'spotify_play_track', isEnabled: true },
        { type: 'spotify_play_track', isEnabled: false },
      ],
    } as Alarm;
    expect(getOverviewAlarmActionSummary(alarm)).toBe('1 light · 1 Spotify');
  });
});

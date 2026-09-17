import { Alarm } from '@/domain/alarms/types';
import { WizDevice, WizGroup } from '@/integrations/wiz/types';

export function formatOverviewDate(date: Date): string {
  return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
}

export function formatOverviewTime(date: Date): { hoursMinutes: string; seconds: string } {
  const padded = (value: number) => String(value).padStart(2, '0');
  return {
    hoursMinutes: `${padded(date.getHours())}:${padded(date.getMinutes())}`,
    seconds: padded(date.getSeconds()),
  };
}

export function getGroupOverviewState(group: WizGroup, devices: WizDevice[]) {
  const groupDevices = devices.filter((device) => group.deviceIds.includes(device.id));
  const reachableDevices = groupDevices.filter(
    (device) => device.lastError === null && device.state !== null,
  );
  const onDevices = reachableDevices.filter((device) => device.state?.isOn === true);
  const brightnessValues = onDevices.flatMap((device) =>
    device.state?.brightness === null || device.state?.brightness === undefined
      ? []
      : [device.state.brightness],
  );
  return {
    isOn: onDevices.length > 0,
    reachableCount: reachableDevices.length,
    deviceCount: groupDevices.length,
    brightness:
      brightnessValues.length === 0
        ? null
        : Math.round(
            brightnessValues.reduce((total, brightness) => total + brightness, 0) /
              brightnessValues.length,
          ),
  };
}

export function getOverviewAlarmActionSummary(alarm: Alarm): string {
  const enabledActions = alarm.actions.filter((action) => action.isEnabled);
  const lightCount = enabledActions.filter((action) => action.type === 'wiz_activate_scene').length;
  const spotifyCount = enabledActions.filter(
    (action) => action.type === 'spotify_play_track',
  ).length;
  const labels = [
    lightCount > 0 ? `${lightCount} light${lightCount === 1 ? '' : 's'}` : null,
    spotifyCount > 0 ? `${spotifyCount} Spotify` : null,
  ].filter((label): label is string => label !== null);
  return labels.length === 0 ? 'No enabled actions' : labels.join(' · ');
}

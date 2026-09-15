export type AlarmScheduleType = 'recurring' | 'one_time';
export type AlarmActionType = 'spotify_play_track' | 'wiz_activate_scene';

export type AlarmActionConfig =
  | {
      type: 'spotify_play_track';
      trackId: string;
      trackUri: string;
      deviceId: string | null;
    }
  | { type: 'wiz_activate_scene'; sceneId: string };

export type AlarmAction = {
  id: string;
  alarmId: string;
  type: AlarmActionType;
  isEnabled: boolean;
  sortOrder: number;
  delayMs: number;
  config: AlarmActionConfig;
  createdAt: string;
  updatedAt: string;
};

export type Alarm = {
  id: string;
  isEnabled: boolean;
  scheduleType: AlarmScheduleType;
  startTimeLocal: string;
  endTimeLocal: string;
  oneTimeDate: string | null;
  weekdays: number[];
  actions: AlarmAction[];
  createdAt: string;
  updatedAt: string;
};

export type AlarmOccurrence = {
  alarmId: string;
  occurrenceKey: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  start: Date;
  end: Date;
};

export type AlarmRunStatus =
  'running' | 'success' | 'partial_failure' | 'failed';
export type AlarmRunType = 'scheduled' | 'manual';

export type AlarmRun = {
  id: string;
  alarmId: string;
  occurrenceId: string | null;
  runType: AlarmRunType;
  startedAt: string;
  completedAt: string | null;
  overallStatus: AlarmRunStatus;
  triggerSource: 'motion' | 'manual';
  triggerMetadata: Record<string, unknown>;
};

export type AlarmActionRun = {
  id: string;
  alarmRunId: string;
  alarmActionId: string;
  attemptCount: number;
  startedAt: string | null;
  completedAt: string | null;
  status: 'pending' | 'success' | 'failed';
  errorCode: string | null;
  errorMessage: string | null;
};

export type AlarmRunHistory = AlarmRun & { actionRuns: AlarmActionRun[] };

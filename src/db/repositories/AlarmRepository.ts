import { DatabaseConnection } from '@/db/connection';
import {
  Alarm,
  AlarmAction,
  AlarmActionConfig,
  AlarmActionRun,
  AlarmActionType,
  AlarmOccurrence,
  AlarmRun,
  AlarmRunHistory,
  AlarmRunStatus,
  AlarmRunType,
  AlarmScheduleType,
} from '@/domain/alarms/types';
import { validateAlarmSchedule } from '@/domain/alarms/occurrences';
import { createEntityId } from '@/utils/createEntityId';

export type SaveAlarmInput = {
  id?: string;
  isEnabled: boolean;
  scheduleType: AlarmScheduleType;
  startTimeLocal: string;
  endTimeLocal: string;
  oneTimeDate: string | null;
  weekdays: number[];
  actions: SaveAlarmActionInput[];
};

export type SaveAlarmActionInput = {
  id?: string;
  type: AlarmActionType;
  isEnabled: boolean;
  delayMs: number;
  config: AlarmActionConfig;
};

type AlarmRow = {
  id: string;
  enabled: number;
  schedule_type: AlarmScheduleType;
  start_time_local: string;
  end_time_local: string;
  one_time_date: string | null;
  created_at: string;
  updated_at: string;
};
type WeekdayRow = { weekday: number };
type ActionRow = {
  id: string;
  alarm_id: string;
  type: AlarmActionType;
  enabled: number;
  sort_order: number;
  delay_ms: number;
  config_json: string;
  created_at: string;
  updated_at: string;
};
type RunRow = {
  id: string;
  alarm_id: string;
  occurrence_id: string | null;
  run_type: AlarmRunType;
  started_at: string;
  completed_at: string | null;
  overall_status: AlarmRunStatus;
  trigger_source: 'motion' | 'manual';
  trigger_metadata_json: string;
};
type ActionRunRow = {
  id: string;
  alarm_run_id: string;
  alarm_action_id: string;
  attempt_count: number;
  started_at: string | null;
  completed_at: string | null;
  status: 'pending' | 'success' | 'failed';
  error_code: string | null;
  error_message: string | null;
};

export class AlarmRepository {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async listAlarms(): Promise<Alarm[]> {
    const rows = await this.database.getAllAsync<AlarmRow>(
      'SELECT * FROM alarms ORDER BY created_at, id',
    );
    return Promise.all(rows.map((row) => this.hydrateAlarm(row)));
  }

  public async listEnabledAlarms(): Promise<Alarm[]> {
    const rows = await this.database.getAllAsync<AlarmRow>(
      'SELECT * FROM alarms WHERE enabled = 1 ORDER BY created_at, id',
    );
    return Promise.all(rows.map((row) => this.hydrateAlarm(row)));
  }

  public async getAlarm(id: string): Promise<Alarm | null> {
    const row = await this.database.getFirstAsync<AlarmRow>(
      'SELECT * FROM alarms WHERE id = ?',
      id,
    );
    return row === null ? null : this.hydrateAlarm(row);
  }

  public async saveAlarm(input: SaveAlarmInput): Promise<Alarm> {
    validateAlarmSchedule(input);
    input.actions.forEach(validateActionInput);
    const id = input.id ?? createEntityId('alarm');
    const timestamp = this.getCurrentDate().toISOString();
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        `INSERT INTO alarms (id, enabled, schedule_type, start_time_local, end_time_local, one_time_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled, schedule_type=excluded.schedule_type,
           start_time_local=excluded.start_time_local, end_time_local=excluded.end_time_local,
           one_time_date=excluded.one_time_date, updated_at=excluded.updated_at`,
        id,
        input.isEnabled ? 1 : 0,
        input.scheduleType,
        input.startTimeLocal,
        input.endTimeLocal,
        input.oneTimeDate,
        timestamp,
        timestamp,
      );
      await transaction.runAsync(
        'DELETE FROM alarm_weekdays WHERE alarm_id = ?',
        id,
      );
      for (const weekday of [...new Set(input.weekdays)].sort()) {
        await transaction.runAsync(
          'INSERT INTO alarm_weekdays (alarm_id, weekday) VALUES (?, ?)',
          id,
          weekday,
        );
      }
      const existingActions = await transaction.getAllAsync<{ id: string }>(
        'SELECT id FROM alarm_actions WHERE alarm_id = ?',
        id,
      );
      const retainedIds = new Set<string>();
      for (const [sortOrder, action] of input.actions.entries()) {
        const actionId = action.id ?? createEntityId('action');
        retainedIds.add(actionId);
        await transaction.runAsync(
          `INSERT INTO alarm_actions (id, alarm_id, type, enabled, sort_order, delay_ms, config_json, created_at, updated_at, archived)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
           ON CONFLICT(id) DO UPDATE SET type=excluded.type, enabled=excluded.enabled,
             sort_order=excluded.sort_order, delay_ms=excluded.delay_ms, config_json=excluded.config_json,
             updated_at=excluded.updated_at, archived=0`,
          actionId,
          id,
          action.type,
          action.isEnabled ? 1 : 0,
          sortOrder,
          action.delayMs,
          JSON.stringify(action.config),
          timestamp,
          timestamp,
        );
      }
      for (const existing of existingActions) {
        if (!retainedIds.has(existing.id)) {
          const hasHistory = await transaction.getFirstAsync<{ id: string }>(
            'SELECT id FROM alarm_action_runs WHERE alarm_action_id = ? LIMIT 1',
            existing.id,
          );
          if (hasHistory === null) {
            await transaction.runAsync(
              'DELETE FROM alarm_actions WHERE id = ?',
              existing.id,
            );
          } else {
            await transaction.runAsync(
              'UPDATE alarm_actions SET archived = 1, enabled = 0, updated_at = ? WHERE id = ?',
              timestamp,
              existing.id,
            );
          }
        }
      }
    });
    const alarm = await this.getAlarm(id);
    if (alarm === null) throw new Error('Saved alarm could not be reloaded');
    return alarm;
  }

  public async setEnabled(id: string, isEnabled: boolean): Promise<void> {
    await this.database.runAsync(
      'UPDATE alarms SET enabled = ?, updated_at = ? WHERE id = ?',
      isEnabled ? 1 : 0,
      this.getCurrentDate().toISOString(),
      id,
    );
  }

  public async deleteAlarm(id: string): Promise<boolean> {
    const result = await this.database.runAsync(
      'DELETE FROM alarms WHERE id = ?',
      id,
    );
    return result.changes > 0;
  }

  public async isOccurrenceConsumed(occurrenceKey: string): Promise<boolean> {
    return (
      (await this.database.getFirstAsync<{ id: string }>(
        'SELECT id FROM alarm_occurrences WHERE occurrence_key = ?',
        occurrenceKey,
      )) !== null
    );
  }

  public async consumeOccurrenceAndCreateRun(
    alarm: Alarm,
    occurrence: AlarmOccurrence,
    motionDevice: string,
    triggeredAt: string,
  ): Promise<AlarmRun | null> {
    const occurrenceId = createEntityId('occurrence');
    const runId = createEntityId('run');
    let wasConsumed = false;
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const insert = await transaction.runAsync(
        `INSERT OR IGNORE INTO alarm_occurrences
          (id, alarm_id, occurrence_key, scheduled_start_at, scheduled_end_at, status, triggered_at, motion_device, created_at)
         VALUES (?, ?, ?, ?, ?, 'fired', ?, ?, ?)`,
        occurrenceId,
        alarm.id,
        occurrence.occurrenceKey,
        occurrence.scheduledStartAt,
        occurrence.scheduledEndAt,
        triggeredAt,
        motionDevice,
        triggeredAt,
      );
      if (insert.changes === 0) return;
      wasConsumed = true;
      if (alarm.scheduleType === 'one_time') {
        await transaction.runAsync(
          'UPDATE alarms SET enabled = 0, updated_at = ? WHERE id = ?',
          triggeredAt,
          alarm.id,
        );
      }
      await insertRun(
        transaction,
        runId,
        alarm.id,
        occurrenceId,
        'scheduled',
        triggeredAt,
        'motion',
        { device: motionDevice, occurrenceKey: occurrence.occurrenceKey },
      );
    });
    return wasConsumed ? this.getRun(runId) : null;
  }

  public async createManualRun(
    alarmId: string,
    startedAt: string,
  ): Promise<AlarmRun> {
    const id = createEntityId('run');
    await insertRun(
      this.database,
      id,
      alarmId,
      null,
      'manual',
      startedAt,
      'manual',
      {},
    );
    const run = await this.getRun(id);
    if (run === null) throw new Error('Manual alarm run could not be reloaded');
    return run;
  }

  public async createActionRun(
    alarmRunId: string,
    actionId: string,
  ): Promise<AlarmActionRun> {
    const id = createEntityId('action-run');
    await this.database.runAsync(
      `INSERT INTO alarm_action_runs (id, alarm_run_id, alarm_action_id, attempt_count, status)
       VALUES (?, ?, ?, 0, 'pending')`,
      id,
      alarmRunId,
      actionId,
    );
    return (await this.getActionRun(id))!;
  }

  public async markActionAttempt(
    id: string,
    attemptCount: number,
    startedAt: string,
  ): Promise<void> {
    await this.database.runAsync(
      'UPDATE alarm_action_runs SET attempt_count = ?, started_at = COALESCE(started_at, ?) WHERE id = ?',
      attemptCount,
      startedAt,
      id,
    );
  }

  public async completeActionRun(
    id: string,
    status: 'success' | 'failed',
    completedAt: string,
    errorCode: string | null,
    errorMessage: string | null,
  ): Promise<void> {
    await this.database.runAsync(
      'UPDATE alarm_action_runs SET status = ?, completed_at = ?, error_code = ?, error_message = ? WHERE id = ?',
      status,
      completedAt,
      errorCode,
      errorMessage,
      id,
    );
  }

  public async completeRun(
    id: string,
    status: Exclude<AlarmRunStatus, 'running'>,
    completedAt: string,
  ): Promise<void> {
    await this.database.runAsync(
      'UPDATE alarm_runs SET overall_status = ?, completed_at = ? WHERE id = ?',
      status,
      completedAt,
      id,
    );
  }

  public async listHistory(limit = 50): Promise<AlarmRunHistory[]> {
    const rows = await this.database.getAllAsync<RunRow>(
      'SELECT * FROM alarm_runs ORDER BY started_at DESC, id DESC LIMIT ?',
      limit,
    );
    return Promise.all(
      rows.map(async (row) => ({
        ...this.toRun(row),
        actionRuns: await this.listActionRuns(row.id),
      })),
    );
  }

  private async hydrateAlarm(row: AlarmRow): Promise<Alarm> {
    const weekdays = await this.database.getAllAsync<WeekdayRow>(
      'SELECT weekday FROM alarm_weekdays WHERE alarm_id = ? ORDER BY weekday',
      row.id,
    );
    const actions = await this.database.getAllAsync<ActionRow>(
      'SELECT * FROM alarm_actions WHERE alarm_id = ? AND archived = 0 ORDER BY sort_order, id',
      row.id,
    );
    return {
      id: row.id,
      isEnabled: row.enabled === 1,
      scheduleType: row.schedule_type,
      startTimeLocal: row.start_time_local,
      endTimeLocal: row.end_time_local,
      oneTimeDate: row.one_time_date,
      weekdays: weekdays.map((item) => item.weekday),
      actions: actions.map(toAction),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async getRun(id: string): Promise<AlarmRun | null> {
    const row = await this.database.getFirstAsync<RunRow>(
      'SELECT * FROM alarm_runs WHERE id = ?',
      id,
    );
    return row === null ? null : this.toRun(row);
  }

  private async getActionRun(id: string): Promise<AlarmActionRun | null> {
    const row = await this.database.getFirstAsync<ActionRunRow>(
      'SELECT * FROM alarm_action_runs WHERE id = ?',
      id,
    );
    return row === null ? null : toActionRun(row);
  }

  private async listActionRuns(runId: string): Promise<AlarmActionRun[]> {
    return (
      await this.database.getAllAsync<ActionRunRow>(
        'SELECT * FROM alarm_action_runs WHERE alarm_run_id = ? ORDER BY id',
        runId,
      )
    ).map(toActionRun);
  }

  private toRun(row: RunRow): AlarmRun {
    const metadata = JSON.parse(row.trigger_metadata_json) as Record<
      string,
      unknown
    >;
    return {
      id: row.id,
      alarmId: row.alarm_id,
      occurrenceId: row.occurrence_id,
      runType: row.run_type,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      overallStatus: row.overall_status,
      triggerSource: row.trigger_source,
      triggerMetadata: metadata,
    };
  }
}

async function insertRun(
  database: DatabaseConnection,
  id: string,
  alarmId: string,
  occurrenceId: string | null,
  runType: AlarmRunType,
  startedAt: string,
  source: 'motion' | 'manual',
  metadata: Record<string, unknown>,
): Promise<void> {
  await database.runAsync(
    `INSERT INTO alarm_runs (id, alarm_id, occurrence_id, run_type, started_at, overall_status, trigger_source, trigger_metadata_json)
     VALUES (?, ?, ?, ?, ?, 'running', ?, ?)`,
    id,
    alarmId,
    occurrenceId,
    runType,
    startedAt,
    source,
    JSON.stringify(metadata),
  );
}

function validateActionInput(action: SaveAlarmActionInput): void {
  if (!Number.isInteger(action.delayMs) || action.delayMs < 0)
    throw new Error('Alarm action delay must be a non-negative integer');
  if (action.type !== action.config.type)
    throw new Error('Alarm action type and configuration do not match');
  if (
    action.type === 'wiz_activate_scene' &&
    action.config.type === 'wiz_activate_scene' &&
    action.config.sceneId.trim() === ''
  )
    throw new Error('WiZ alarm actions require a scene');
  if (
    action.type === 'spotify_play_track' &&
    action.config.type === 'spotify_play_track' &&
    (action.config.trackId.trim() === '' ||
      action.config.trackUri.trim() === '')
  )
    throw new Error('Spotify alarm actions require a track');
}

function toAction(row: ActionRow): AlarmAction {
  const config = JSON.parse(row.config_json) as AlarmActionConfig;
  validateActionInput({
    id: row.id,
    type: row.type,
    isEnabled: row.enabled === 1,
    delayMs: row.delay_ms,
    config,
  });
  return {
    id: row.id,
    alarmId: row.alarm_id,
    type: row.type,
    isEnabled: row.enabled === 1,
    sortOrder: row.sort_order,
    delayMs: row.delay_ms,
    config,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toActionRun(row: ActionRunRow): AlarmActionRun {
  return {
    id: row.id,
    alarmRunId: row.alarm_run_id,
    alarmActionId: row.alarm_action_id,
    attemptCount: row.attempt_count,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    status: row.status,
    errorCode: row.error_code,
    errorMessage: row.error_message,
  };
}

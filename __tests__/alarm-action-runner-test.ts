import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import { migrateDatabase } from '@/db/migrations';
import {
  AlarmActionExecutionResult,
  AlarmActionExecutor,
  AlarmActionRunner,
} from '@/services/AlarmActionRunner';
import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

describe('AlarmActionRunner', () => {
  it('uses trigger-relative action delays and retries independently', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new AlarmRepository(database);
    const alarm = await repository.saveAlarm({
      isEnabled: true,
      scheduleType: 'recurring',
      startTimeLocal: '07:00',
      endTimeLocal: '08:00',
      oneTimeDate: null,
      weekdays: [1],
      actions: [
        {
          type: 'wiz_activate_scene',
          isEnabled: true,
          delayMs: 30_000,
          config: { type: 'wiz_activate_scene', sceneId: 'scene' },
        },
        {
          type: 'spotify_play_track',
          isEnabled: true,
          delayMs: 0,
          config: {
            type: 'spotify_play_track',
            trackId: 'track',
            trackUri: 'spotify:track:track',
            deviceId: null,
          },
        },
      ],
    });
    const run = await repository.createManualRun(
      alarm.id,
      '2026-09-15T07:00:00.000Z',
    );
    const calls = new Map<string, number>();
    const executor: AlarmActionExecutor = {
      execute: jest.fn(async (action): Promise<AlarmActionExecutionResult> => {
        const count = (calls.get(action.id) ?? 0) + 1;
        calls.set(action.id, count);
        return count < 3
          ? {
              isSuccess: false,
              errorCode: 'temporary',
              errorMessage: 'Temporary failure',
              isRetryable: true,
            }
          : { isSuccess: true };
      }),
    };
    const sleeps: number[] = [];
    const runner = new AlarmActionRunner(
      repository,
      { spotify_play_track: executor, wiz_activate_scene: executor },
      async (milliseconds) => {
        sleeps.push(milliseconds);
      },
    );
    expect(await runner.executeRun(alarm, run)).toBe('success');
    expect(sleeps).toEqual(
      expect.arrayContaining([30_000, 2_000, 5_000, 2_000, 5_000]),
    );
    const history = await repository.listHistory();
    expect(history[0]?.actionRuns.map((item) => item.attemptCount)).toEqual([
      3, 3,
    ]);
    database.close();
  });

  it('does not retry a permanent failure and reports partial failure', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new AlarmRepository(database);
    const alarm = await repository.saveAlarm({
      isEnabled: true,
      scheduleType: 'recurring',
      startTimeLocal: '07:00',
      endTimeLocal: '08:00',
      oneTimeDate: null,
      weekdays: [1],
      actions: [
        {
          type: 'wiz_activate_scene',
          isEnabled: true,
          delayMs: 0,
          config: { type: 'wiz_activate_scene', sceneId: 'scene' },
        },
        {
          type: 'spotify_play_track',
          isEnabled: true,
          delayMs: 0,
          config: {
            type: 'spotify_play_track',
            trackId: 'track',
            trackUri: 'spotify:track:track',
            deviceId: null,
          },
        },
      ],
    });
    const run = await repository.createManualRun(
      alarm.id,
      new Date().toISOString(),
    );
    const executor: AlarmActionExecutor = {
      execute: jest.fn(async (action): Promise<AlarmActionExecutionResult> =>
        action.type === 'wiz_activate_scene'
          ? { isSuccess: true }
          : {
              isSuccess: false,
              errorCode: 'invalid',
              errorMessage: 'Invalid configuration',
              isRetryable: false,
            },
      ),
    };
    const runner = new AlarmActionRunner(
      repository,
      { spotify_play_track: executor, wiz_activate_scene: executor },
      async () => undefined,
    );
    expect(await runner.executeRun(alarm, run)).toBe('partial_failure');
    const history = await repository.listHistory();
    expect(history[0]?.actionRuns.map((item) => item.attemptCount)).toEqual([
      1, 1,
    ]);
    database.close();
  });

  it('archives removed actions that are referenced by history', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new AlarmRepository(database);
    const alarm = await repository.saveAlarm({
      isEnabled: true,
      scheduleType: 'recurring',
      startTimeLocal: '07:00',
      endTimeLocal: '08:00',
      oneTimeDate: null,
      weekdays: [1],
      actions: [
        {
          type: 'wiz_activate_scene',
          isEnabled: true,
          delayMs: 0,
          config: { type: 'wiz_activate_scene', sceneId: 'scene' },
        },
      ],
    });
    const run = await repository.createManualRun(
      alarm.id,
      new Date().toISOString(),
    );
    const executor: AlarmActionExecutor = {
      execute: async () => ({ isSuccess: true }),
    };
    await new AlarmActionRunner(
      repository,
      { spotify_play_track: executor, wiz_activate_scene: executor },
      async () => undefined,
    ).executeRun(alarm, run);
    await repository.saveAlarm({
      id: alarm.id,
      isEnabled: true,
      scheduleType: alarm.scheduleType,
      startTimeLocal: alarm.startTimeLocal,
      endTimeLocal: alarm.endTimeLocal,
      oneTimeDate: null,
      weekdays: alarm.weekdays,
      actions: [],
    });
    expect((await repository.getAlarm(alarm.id))?.actions).toEqual([]);
    expect((await repository.listHistory())[0]?.actionRuns).toHaveLength(1);
    database.close();
  });
});

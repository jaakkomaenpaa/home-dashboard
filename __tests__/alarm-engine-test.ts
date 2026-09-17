import { AlarmRepository, SaveAlarmInput } from '@/db/repositories/AlarmRepository';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { migrateDatabase } from '@/db/migrations';
import {
  AlarmActionExecutionResult,
  AlarmActionExecutor,
  AlarmActionRunner,
} from '@/services/AlarmActionRunner';
import { AlarmEngine } from '@/services/AlarmEngine';
import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

const successfulExecutor: AlarmActionExecutor = {
  execute: jest.fn(async (): Promise<AlarmActionExecutionResult> => ({
    isSuccess: true,
  })),
};

function input(overrides: Partial<SaveAlarmInput> = {}): SaveAlarmInput {
  return {
    isEnabled: true,
    scheduleType: 'recurring',
    startTimeLocal: '07:30',
    endTimeLocal: '08:00',
    oneTimeDate: null,
    weekdays: [1],
    actions: [
      {
        type: 'wiz_activate_scene',
        isEnabled: true,
        delayMs: 0,
        config: { type: 'wiz_activate_scene', sceneId: 'scene-1' },
      },
    ],
    ...overrides,
  };
}

async function harness(executor: AlarmActionExecutor = successfulExecutor) {
  const database = new TestDatabaseConnection();
  await migrateDatabase(database);
  const repository = new AlarmRepository(database, () => new Date('2026-01-01T00:00:00.000Z'));
  const diagnostics = new DiagnosticEventRepository(database);
  const runner = new AlarmActionRunner(
    repository,
    {
      spotify_play_track: executor,
      wiz_activate_scene: executor,
    },
    async () => undefined,
  );
  return {
    database,
    repository,
    engine: new AlarmEngine(repository, runner, diagnostics),
  };
}

describe('AlarmEngine', () => {
  it('keeps an occurrence consumed when its playback action fails', async () => {
    const failingExecutor: AlarmActionExecutor = {
      execute: jest.fn(async () => ({
        isSuccess: false,
        errorCode: 'not_found',
        errorMessage: 'Spotify device is unavailable',
        isRetryable: false,
      })),
    };
    const { database, repository, engine } = await harness(failingExecutor);
    await repository.saveAlarm(input());
    const event = {
      device: 'esp32',
      receivedAt: new Date(2026, 8, 14, 7, 30).toISOString(),
    };
    expect(await engine.handleMotion(event)).toMatchObject({
      didTrigger: true,
      status: 'failed',
    });
    expect((await engine.handleMotion(event)).didTrigger).toBe(false);
    expect((await repository.listHistory())[0]?.actionRuns[0]).toMatchObject({
      attemptCount: 1,
      errorCode: 'not_found',
    });
    database.close();
  });

  it('consumes an occurrence persistently and does not re-fire it', async () => {
    const { database, repository, engine } = await harness();
    await repository.saveAlarm(input());
    const event = {
      device: 'esp32',
      receivedAt: new Date(2026, 8, 14, 7, 30).toISOString(),
    };
    expect((await engine.handleMotion(event)).didTrigger).toBe(true);
    const restartedRunner = new AlarmActionRunner(
      repository,
      {
        spotify_play_track: successfulExecutor,
        wiz_activate_scene: successfulExecutor,
      },
      async () => undefined,
    );
    const restartedEngine = new AlarmEngine(
      repository,
      restartedRunner,
      new DiagnosticEventRepository(database),
    );
    expect((await restartedEngine.handleMotion(event)).didTrigger).toBe(false);
    expect(await repository.listHistory()).toHaveLength(1);
    database.close();
  });

  it('selects only the earliest overlapping occurrence', async () => {
    const { database, repository, engine } = await harness();
    const later = await repository.saveAlarm(input({ startTimeLocal: '07:30' }));
    const earlier = await repository.saveAlarm(input({ startTimeLocal: '07:00' }));
    const result = await engine.handleMotion({
      device: 'esp32',
      receivedAt: new Date(2026, 8, 14, 7, 45).toISOString(),
    });
    expect(result).toMatchObject({ didTrigger: true, alarmId: earlier.id });
    expect(result).not.toMatchObject({ alarmId: later.id });
    database.close();
  });

  it('disables a one-time alarm after firing', async () => {
    const { database, repository, engine } = await harness();
    const saved = await repository.saveAlarm(
      input({
        scheduleType: 'one_time',
        oneTimeDate: '2026-09-15',
        weekdays: [],
      }),
    );
    await engine.handleMotion({
      device: 'esp32',
      receivedAt: new Date(2026, 8, 15, 7, 45).toISOString(),
    });
    expect((await repository.getAlarm(saved.id))?.isEnabled).toBe(false);
    database.close();
  });

  it('disables a missed expired one-time alarm without history', async () => {
    const { database, repository, engine } = await harness();
    const saved = await repository.saveAlarm(
      input({
        scheduleType: 'one_time',
        oneTimeDate: '2026-09-15',
        weekdays: [],
      }),
    );
    expect(
      (
        await engine.handleMotion({
          device: 'esp32',
          receivedAt: new Date(2026, 8, 15, 9).toISOString(),
        })
      ).didTrigger,
    ).toBe(false);
    expect((await repository.getAlarm(saved.id))?.isEnabled).toBe(false);
    expect(await repository.listHistory()).toHaveLength(0);
    database.close();
  });

  it('manual run creates history without consuming the scheduled occurrence', async () => {
    const { database, repository, engine } = await harness();
    const saved = await repository.saveAlarm(input());
    expect(await engine.runNow(saved)).toBe('success');
    const event = {
      device: 'esp32',
      receivedAt: new Date(2026, 8, 14, 7, 45).toISOString(),
    };
    expect((await engine.handleMotion(event)).didTrigger).toBe(true);
    const history = await repository.listHistory();
    expect(history.map((run) => run.runType).sort()).toEqual(['manual', 'scheduled']);
    database.close();
  });
});

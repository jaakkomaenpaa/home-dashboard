import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { AlarmAction } from '@/domain/alarms/types';
import { WizAlarmActionExecutor } from '@/services/WizAlarmActionExecutor';
import { WizService } from '@/services/WizService';

const action: AlarmAction = {
  id: 'action-1',
  alarmId: 'alarm-1',
  type: 'wiz_activate_scene',
  isEnabled: true,
  sortOrder: 0,
  delayMs: 0,
  config: { type: 'wiz_activate_scene', sceneId: 'scene-1' },
  createdAt: '2026-09-15T00:00:00.000Z',
  updatedAt: '2026-09-15T00:00:00.000Z',
};

function createExecutor(
  options: { hasScene?: boolean; hasFailure?: boolean } = {},
) {
  const scene = {
    id: 'scene-1',
    name: 'Morning',
    kind: 'custom' as const,
    nativeSceneId: null,
    targets: [],
    createdAt: '2026-09-15T00:00:00.000Z',
    updatedAt: '2026-09-15T00:00:00.000Z',
  };
  const repository = {
    listScenes: jest.fn(async () =>
      options.hasScene === false ? [] : [scene],
    ),
  };
  const wizService = {
    activateScene: jest.fn(async () => ({
      sceneId: scene.id,
      isPartialFailure: options.hasFailure === true,
      results:
        options.hasFailure === true
          ? [{ deviceId: 'bulb-1', isSuccess: false, errorMessage: 'offline' }]
          : [{ deviceId: 'bulb-1', isSuccess: true, errorMessage: null }],
    })),
  };
  const diagnostics = { add: jest.fn(async () => 1) };
  return {
    executor: new WizAlarmActionExecutor(
      repository as unknown as WizRepository,
      wizService as unknown as WizService,
      diagnostics as unknown as DiagnosticEventRepository,
    ),
    repository,
    wizService,
    diagnostics,
  };
}

describe('WizAlarmActionExecutor', () => {
  it('activates the configured scene exactly once on success', async () => {
    const harness = createExecutor();
    await expect(harness.executor.execute(action)).resolves.toEqual({
      isSuccess: true,
    });
    expect(harness.wizService.activateScene).toHaveBeenCalledTimes(1);
  });

  it('classifies a deleted scene as a permanent failure', async () => {
    const harness = createExecutor({ hasScene: false });
    await expect(harness.executor.execute(action)).resolves.toMatchObject({
      isSuccess: false,
      errorCode: 'scene_not_found',
      isRetryable: false,
    });
    expect(harness.wizService.activateScene).not.toHaveBeenCalled();
  });

  it('classifies device failures as retryable and records safe diagnostics', async () => {
    const harness = createExecutor({ hasFailure: true });
    await expect(harness.executor.execute(action)).resolves.toMatchObject({
      isSuccess: false,
      errorCode: 'wiz_partial_failure',
      isRetryable: true,
    });
    expect(harness.diagnostics.add).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'alarm',
        message: 'Alarm WiZ scene had device failures',
      }),
    );
  });
});

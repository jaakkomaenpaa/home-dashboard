import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { AlarmAction } from '@/domain/alarms/types';

import {
  AlarmActionExecutionResult,
  AlarmActionExecutor,
} from './AlarmActionRunner';
import { WizService } from './WizService';

export class WizAlarmActionExecutor implements AlarmActionExecutor {
  public constructor(
    private readonly repository: WizRepository,
    private readonly wizService: WizService,
    private readonly diagnostics: DiagnosticEventRepository,
  ) {}

  public async execute(
    action: AlarmAction,
  ): Promise<AlarmActionExecutionResult> {
    if (action.config.type !== 'wiz_activate_scene') {
      return {
        isSuccess: false,
        errorCode: 'invalid_action_config',
        errorMessage: 'WiZ executor received an incompatible action',
        isRetryable: false,
      };
    }
    const sceneId = action.config.sceneId;
    const scene = (await this.repository.listScenes()).find(
      (item) => item.id === sceneId,
    );
    if (scene === undefined) {
      return {
        isSuccess: false,
        errorCode: 'scene_not_found',
        errorMessage: 'Configured WiZ scene no longer exists',
        isRetryable: false,
      };
    }
    const result = await this.wizService.activateScene(scene);
    const failedDeviceIds = result.results
      .filter((item) => !item.isSuccess)
      .map((item) => item.deviceId);
    if (failedDeviceIds.length === 0) {
      await this.diagnostics.add({
        level: 'info',
        category: 'alarm',
        message: 'Alarm WiZ scene activated',
        metadata: { actionId: action.id, sceneId: scene.id },
      });
      return { isSuccess: true };
    }
    await this.diagnostics.add({
      level: 'warn',
      category: 'alarm',
      message: 'Alarm WiZ scene had device failures',
      metadata: { actionId: action.id, sceneId: scene.id, failedDeviceIds },
    });
    return {
      isSuccess: false,
      errorCode: 'wiz_partial_failure',
      errorMessage: `${failedDeviceIds.length} WiZ scene target(s) failed`,
      isRetryable: true,
    };
  }
}

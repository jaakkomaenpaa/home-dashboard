import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import {
  Alarm,
  AlarmAction,
  AlarmRun,
  AlarmRunStatus,
} from '@/domain/alarms/types';

export type AlarmActionExecutionResult =
  | { isSuccess: true }
  | {
      isSuccess: false;
      errorCode: string;
      errorMessage: string;
      isRetryable: boolean;
    };

export interface AlarmActionExecutor {
  execute(action: AlarmAction): Promise<AlarmActionExecutionResult>;
}

export const ALARM_ACTION_RETRY_DELAYS_MS = [2_000, 5_000] as const;

export class AlarmActionRunner {
  public constructor(
    private readonly repository: AlarmRepository,
    private readonly executors: Record<
      AlarmAction['type'],
      AlarmActionExecutor
    >,
    private readonly sleep: (milliseconds: number) => Promise<void> = (
      milliseconds,
    ) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async executeRun(
    alarm: Alarm,
    run: AlarmRun,
  ): Promise<AlarmRunStatus> {
    const actions = alarm.actions.filter((action) => action.isEnabled);
    const outcomes = await Promise.all(
      actions.map((action) => this.executeAction(run, action)),
    );
    const successCount = outcomes.filter(Boolean).length;
    const overallStatus: Exclude<AlarmRunStatus, 'running'> =
      successCount === outcomes.length
        ? 'success'
        : successCount === 0
          ? 'failed'
          : 'partial_failure';
    await this.repository.completeRun(
      run.id,
      overallStatus,
      this.getCurrentDate().toISOString(),
    );
    return overallStatus;
  }

  private async executeAction(
    run: AlarmRun,
    action: AlarmAction,
  ): Promise<boolean> {
    const actionRun = await this.repository.createActionRun(run.id, action.id);
    if (action.delayMs > 0) await this.sleep(action.delayMs);

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await this.repository.markActionAttempt(
        actionRun.id,
        attempt,
        this.getCurrentDate().toISOString(),
      );
      let result: AlarmActionExecutionResult;
      try {
        result = await this.executors[action.type].execute(action);
      } catch (error: unknown) {
        result = {
          isSuccess: false,
          errorCode: 'unexpected_error',
          errorMessage:
            error instanceof Error ? error.message : 'Unknown action error',
          isRetryable: true,
        };
      }
      if (result.isSuccess) {
        await this.repository.completeActionRun(
          actionRun.id,
          'success',
          this.getCurrentDate().toISOString(),
          null,
          null,
        );
        return true;
      }
      const isFinalAttempt = attempt === 3 || !result.isRetryable;
      if (isFinalAttempt) {
        await this.repository.completeActionRun(
          actionRun.id,
          'failed',
          this.getCurrentDate().toISOString(),
          result.errorCode,
          sanitizeError(result.errorMessage),
        );
        return false;
      }
      await this.sleep(ALARM_ACTION_RETRY_DELAYS_MS[attempt - 1]!);
    }
    return false;
  }
}

export class FakeAlarmActionExecutor implements AlarmActionExecutor {
  public async execute(
    _action: AlarmAction,
  ): Promise<AlarmActionExecutionResult> {
    return { isSuccess: true };
  }
}

function sanitizeError(message: string): string {
  return message
    .replace(/(token|secret|authorization)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    .slice(0, 500);
}

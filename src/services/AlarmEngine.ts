import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import {
  getEligibleOccurrence,
  getNextOccurrence,
  isExpiredOneTimeAlarm,
  selectWinningOccurrence,
} from '@/domain/alarms/occurrences';
import { Alarm, AlarmOccurrence, AlarmRunStatus } from '@/domain/alarms/types';
import { MotionEvent } from '@/integrations/motion/types';

import { AlarmActionRunner } from './AlarmActionRunner';

export type MotionAlarmResult =
  | { didTrigger: false }
  | {
      didTrigger: true;
      alarmId: string;
      occurrenceKey: string;
      status: AlarmRunStatus;
    };

export class AlarmEngine {
  public constructor(
    private readonly repository: AlarmRepository,
    private readonly actionRunner: AlarmActionRunner,
    private readonly diagnostics: DiagnosticEventRepository,
  ) {}

  public async handleMotion(event: MotionEvent): Promise<MotionAlarmResult> {
    const instant = new Date(event.receivedAt);
    if (Number.isNaN(instant.getTime()))
      throw new Error('Motion event timestamp is invalid');
    const alarms = await this.repository.listEnabledAlarms();
    await this.disableExpiredOneTimeAlarms(alarms, instant);
    const candidates: { alarm: Alarm; occurrence: AlarmOccurrence }[] = [];
    for (const alarm of alarms) {
      if (isExpiredOneTimeAlarm(alarm, instant)) continue;
      const occurrence = getEligibleOccurrence(alarm, instant);
      if (
        occurrence !== null &&
        !(await this.repository.isOccurrenceConsumed(occurrence.occurrenceKey))
      ) {
        candidates.push({ alarm, occurrence });
      }
    }

    while (candidates.length > 0) {
      const winner = selectWinningOccurrence(candidates);
      if (winner === null) break;
      const run = await this.repository.consumeOccurrenceAndCreateRun(
        winner.alarm,
        winner.occurrence,
        event.device,
        event.receivedAt,
      );
      if (run !== null) {
        await this.diagnostics.add({
          level: 'info',
          category: 'alarm',
          message: 'Alarm occurrence consumed',
          metadata: {
            alarmId: winner.alarm.id,
            occurrenceKey: winner.occurrence.occurrenceKey,
          },
        });
        const status = await this.actionRunner.executeRun(winner.alarm, run);
        return {
          didTrigger: true,
          alarmId: winner.alarm.id,
          occurrenceKey: winner.occurrence.occurrenceKey,
          status,
        };
      }
      candidates.splice(candidates.indexOf(winner), 1);
    }
    return { didTrigger: false };
  }

  public async runNow(alarm: Alarm): Promise<AlarmRunStatus> {
    const startedAt = new Date().toISOString();
    const run = await this.repository.createManualRun(alarm.id, startedAt);
    return this.actionRunner.executeRun(alarm, run);
  }

  public getNextOccurrence(
    alarm: Alarm,
    after = new Date(),
  ): AlarmOccurrence | null {
    return getNextOccurrence(alarm, after);
  }

  private async disableExpiredOneTimeAlarms(
    alarms: Alarm[],
    instant: Date,
  ): Promise<void> {
    await Promise.all(
      alarms
        .filter((alarm) => isExpiredOneTimeAlarm(alarm, instant))
        .map((alarm) => this.repository.setEnabled(alarm.id, false)),
    );
  }
}

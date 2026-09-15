import { DatabaseConnection } from '@/db/connection';
import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { nativeUdpTransport } from '@/integrations/wiz/UdpTransport';
import { WizClient } from '@/integrations/wiz/WizClient';

import {
  AlarmActionRunner,
  FakeAlarmActionExecutor,
} from './AlarmActionRunner';
import { AlarmEngine } from './AlarmEngine';
import { WizAlarmActionExecutor } from './WizAlarmActionExecutor';
import { WizService } from './WizService';

export function createAlarmEngine(database: DatabaseConnection): AlarmEngine {
  const alarmRepository = new AlarmRepository(database);
  const diagnostics = new DiagnosticEventRepository(database);
  const wizRepository = new WizRepository(database);
  const wizService = new WizService(
    wizRepository,
    new WizClient(nativeUdpTransport),
    diagnostics,
  );
  return new AlarmEngine(
    alarmRepository,
    new AlarmActionRunner(alarmRepository, {
      spotify_play_track: new FakeAlarmActionExecutor(),
      wiz_activate_scene: new WizAlarmActionExecutor(
        wizRepository,
        wizService,
        diagnostics,
      ),
    }),
    diagnostics,
  );
}

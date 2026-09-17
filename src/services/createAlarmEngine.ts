import { DatabaseConnection } from '@/db/connection';
import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { nativeUdpTransport } from '@/integrations/wiz/UdpTransport';
import { WizClient } from '@/integrations/wiz/WizClient';
import { SecureStorage } from '@/security/SecureStorage';

import { AlarmActionRunner } from './AlarmActionRunner';
import { AlarmEngine } from './AlarmEngine';
import { SpotifyAlarmActionExecutor } from './SpotifyAlarmActionExecutor';
import { SpotifyService } from './SpotifyService';
import { WizAlarmActionExecutor } from './WizAlarmActionExecutor';
import { WizService } from './WizService';

export function createAlarmEngine(database: DatabaseConnection): AlarmEngine {
  const alarmRepository = new AlarmRepository(database);
  const diagnostics = new DiagnosticEventRepository(database);
  const wizRepository = new WizRepository(database);
  const spotifyService = new SpotifyService(
    new SettingsRepository(database),
    new SpotifyRepository(database),
    new SpotifyAuthService(new SecureStorage()),
  );
  const wizService = new WizService(wizRepository, new WizClient(nativeUdpTransport), diagnostics);
  return new AlarmEngine(
    alarmRepository,
    new AlarmActionRunner(alarmRepository, {
      spotify_play_track: new SpotifyAlarmActionExecutor(spotifyService),
      wiz_activate_scene: new WizAlarmActionExecutor(wizRepository, wizService, diagnostics),
    }),
    diagnostics,
  );
}

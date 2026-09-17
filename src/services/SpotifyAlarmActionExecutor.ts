import { AlarmAction } from '@/domain/alarms/types';
import { SpotifyApiError } from '@/integrations/spotify/types';

import { AlarmActionExecutionResult, AlarmActionExecutor } from './AlarmActionRunner';
import { SpotifyService } from './SpotifyService';

export class SpotifyAlarmActionExecutor implements AlarmActionExecutor {
  public constructor(private readonly spotify: SpotifyService) {}

  public async execute(action: AlarmAction): Promise<AlarmActionExecutionResult> {
    if (action.config.type !== 'spotify_play_track') {
      return {
        isSuccess: false,
        errorCode: 'invalid_action_config',
        errorMessage: 'Expected a Spotify playback action',
        isRetryable: false,
      };
    }
    try {
      await this.spotify.playTrack(action.config.trackUri, action.config.deviceId);
      return { isSuccess: true };
    } catch (error: unknown) {
      if (error instanceof SpotifyApiError) {
        return {
          isSuccess: false,
          errorCode: error.code,
          errorMessage: error.message,
          isRetryable: error.isRetryable,
        };
      }
      return {
        isSuccess: false,
        errorCode: 'spotify_configuration_error',
        errorMessage: error instanceof Error ? error.message : 'Spotify playback failed',
        isRetryable: false,
      };
    }
  }
}

import { AlarmAction } from '@/domain/alarms/types';
import { SpotifyApiError } from '@/integrations/spotify/types';
import { SpotifyAlarmActionExecutor } from '@/services/SpotifyAlarmActionExecutor';
import { SpotifyService } from '@/services/SpotifyService';

const action: AlarmAction = {
  id: 'action',
  alarmId: 'alarm',
  sortOrder: 0,
  type: 'spotify_play_track',
  isEnabled: true,
  delayMs: 0,
  config: {
    type: 'spotify_play_track',
    trackId: 'track',
    trackUri: 'spotify:track:track',
    deviceId: 'speaker',
  },
  createdAt: '2026-09-15T08:00:00.000Z',
  updatedAt: '2026-09-15T08:00:00.000Z',
};

describe('SpotifyAlarmActionExecutor', () => {
  it('passes the URI and optional device override to Spotify', async () => {
    const spotify = {
      playTrack: jest.fn().mockResolvedValue(undefined),
    } as unknown as SpotifyService;
    await expect(new SpotifyAlarmActionExecutor(spotify).execute(action)).resolves.toEqual({
      isSuccess: true,
    });
    expect(spotify.playTrack).toHaveBeenCalledWith('spotify:track:track', 'speaker');
  });

  it('preserves retryable Spotify errors for the action runner', async () => {
    const spotify = {
      playTrack: jest.fn().mockRejectedValue(new SpotifyApiError('Offline', 'network_error', true)),
    } as unknown as SpotifyService;
    await expect(new SpotifyAlarmActionExecutor(spotify).execute(action)).resolves.toEqual({
      isSuccess: false,
      errorCode: 'network_error',
      errorMessage: 'Offline',
      isRetryable: true,
    });
  });
});

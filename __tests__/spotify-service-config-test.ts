import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { SpotifyService } from '@/services/SpotifyService';

describe('SpotifyService environment precedence', () => {
  it('prefers environment configuration over saved and entered values', async () => {
    const settings = {
      get: jest.fn(async (key: string) => ({ key, value: 'stored-value', updatedAt: 'now' })),
      set: jest.fn(async () => ({ key: 'key', value: 'value', updatedAt: 'now' })),
    } as unknown as SettingsRepository;
    const tracks = {
      replacePlaylistTracks: jest.fn(async () => undefined),
    } as unknown as SpotifyRepository;
    const auth = {
      connect: jest.fn(async () => undefined),
      getValidAccessToken: jest.fn(async () => 'token'),
    } as unknown as SpotifyAuthService;
    const service = new SpotifyService(
      settings,
      tracks,
      auth,
      'environment-client',
      'environment-playlist',
    );

    await expect(service.getClientId()).resolves.toBe('environment-client');
    await expect(service.getPlaylistId()).resolves.toBe('environment-playlist');
    await service.connect('entered-client');
    expect(auth.connect).toHaveBeenCalledWith('environment-client');
  });
});

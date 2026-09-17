import { SpotifyApiClient, SpotifyTokenProvider } from '@/integrations/spotify/SpotifyApiClient';
import { SpotifyApiError } from '@/integrations/spotify/types';

function response(status: number, body: unknown = null): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}
function tokens(): jest.Mocked<SpotifyTokenProvider> {
  return {
    getValidAccessToken: jest.fn().mockResolvedValue('access'),
    refresh: jest.fn().mockResolvedValue('refreshed'),
  };
}

describe('SpotifyApiClient', () => {
  it('plays the configured track on the selected device', async () => {
    const fetcher = jest.fn().mockResolvedValue(response(204));
    await new SpotifyApiClient('client', tokens(), fetcher).playTrack(
      'spotify:track:1',
      'living room',
    );
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/player/play?device_id=living%20room',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ uris: ['spotify:track:1'] }),
      }),
    );
  });

  it('refreshes once after an unauthorized response', async () => {
    const tokenProvider = tokens();
    const fetcher = jest
      .fn()
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(200, { devices: [] }));
    await expect(
      new SpotifyApiClient('client', tokenProvider, fetcher).getDevices(),
    ).resolves.toEqual([]);
    expect(tokenProvider.refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    [404, 'not_found', false],
    [429, 'rate_limited', true],
    [503, 'http_503', true],
  ])('classifies HTTP %i errors', async (status, code, retryable) => {
    const client = new SpotifyApiClient(
      'client',
      tokens(),
      jest.fn().mockResolvedValue(response(status)),
    );
    const error = await client.getDevices().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(SpotifyApiError);
    expect(error).toMatchObject({ code, isRetryable: retryable });
  });
});

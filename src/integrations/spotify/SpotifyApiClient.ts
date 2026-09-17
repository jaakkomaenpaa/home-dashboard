import { normalizeDevices, normalizePlaylistPage } from './normalization';
import { SpotifyApiError, SpotifyDevice, SpotifyTrack } from './types';

export interface SpotifyTokenProvider {
  getValidAccessToken(clientId: string): Promise<string>;
  refresh(clientId: string): Promise<string>;
}
export class SpotifyApiClient {
  public constructor(
    private readonly clientId: string,
    private readonly tokens: SpotifyTokenProvider,
    private readonly fetcher: typeof fetch = fetch,
  ) {}
  public async getDevices(): Promise<SpotifyDevice[]> {
    return normalizeDevices(await this.request('/me/player/devices'));
  }
  public async getPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
    if (!/^[A-Za-z0-9]+$/.test(playlistId))
      throw new SpotifyApiError('Enter a valid Spotify playlist ID', 'invalid_playlist_id', false);
    const tracks: SpotifyTrack[] = [];
    let url: string | null = `/playlists/${playlistId}/items?limit=50&additional_types=track`;
    while (url !== null) {
      const page = normalizePlaylistPage(await this.request(url), playlistId);
      tracks.push(...page.tracks);
      url = page.next;
    }
    return tracks;
  }
  public async playTrack(trackUri: string, deviceId: string): Promise<void> {
    if (deviceId.trim() === '')
      throw new SpotifyApiError('Select a Spotify playback device', 'device_required', false);
    await this.request(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uris: [trackUri] }),
    });
  }
  private async request(
    pathOrUrl: string,
    init: RequestInit = {},
    didRefresh = false,
  ): Promise<unknown> {
    const token = didRefresh
      ? await this.tokens.refresh(this.clientId)
      : await this.tokens.getValidAccessToken(this.clientId);
    let response: Response;
    try {
      response = await this.fetcher(
        pathOrUrl.startsWith('http') ? pathOrUrl : `https://api.spotify.com/v1${pathOrUrl}`,
        {
          ...init,
          headers: { ...init.headers, Authorization: `Bearer ${token}` },
        },
      );
    } catch {
      throw new SpotifyApiError('Spotify network request failed', 'network_error', true);
    }
    if (response.status === 401 && !didRefresh) return this.request(pathOrUrl, init, true);
    if (!response.ok) throw classifyResponse(response.status);
    if (response.status === 204) return null;
    return response.json() as Promise<unknown>;
  }
}
function classifyResponse(status: number): SpotifyApiError {
  if (status === 401)
    return new SpotifyApiError(
      'Spotify sign-in must be renewed',
      'authentication_required',
      false,
      status,
    );
  if (status === 403)
    return new SpotifyApiError(
      'Spotify denied playback or playlist access; verify Premium and playlist ownership',
      'forbidden',
      false,
      status,
    );
  if (status === 404)
    return new SpotifyApiError(
      'Spotify device or resource is unavailable',
      'not_found',
      false,
      status,
    );
  if (status === 429)
    return new SpotifyApiError('Spotify rate limit reached', 'rate_limited', true, status);
  return new SpotifyApiError('Spotify request failed', `http_${status}`, status >= 500, status);
}

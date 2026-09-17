import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { SpotifyApiClient } from '@/integrations/spotify/SpotifyApiClient';
import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { SPOTIFY_CLIENT_ID, SPOTIFY_DEFAULT_PLAYLIST_ID } from '@/integrations/spotify/config';
import { SpotifyDevice, SpotifyTrack } from '@/integrations/spotify/types';

export const spotifySettingKeys = {
  clientId: 'spotify.client_id',
  playlistId: 'spotify.playlist_id',
  defaultDeviceId: 'spotify.default_device_id',
  defaultDeviceName: 'spotify.default_device_name',
} as const;

export class SpotifyService {
  public constructor(
    private readonly settings: SettingsRepository,
    private readonly tracks: SpotifyRepository,
    private readonly auth: SpotifyAuthService,
    private readonly environmentClientId: string | null = SPOTIFY_CLIENT_ID,
    private readonly environmentPlaylistId: string | null = SPOTIFY_DEFAULT_PLAYLIST_ID,
  ) {}

  public async connect(clientId: string): Promise<void> {
    const normalizedClientId = this.environmentClientId ?? clientId.trim();
    await this.auth.connect(normalizedClientId);
    await this.settings.set(spotifySettingKeys.clientId, normalizedClientId);
  }

  public async disconnect(): Promise<void> {
    await this.auth.disconnect();
  }

  public async isConnected(): Promise<boolean> {
    return this.auth.isConnected();
  }

  public async getClientId(): Promise<string | null> {
    return this.environmentClientId ?? (await this.getStringSetting(spotifySettingKeys.clientId));
  }

  public async getPlaylistId(): Promise<string | null> {
    return (
      this.environmentPlaylistId ?? (await this.getStringSetting(spotifySettingKeys.playlistId))
    );
  }

  public async configurePlaylist(playlistId: string): Promise<SpotifyTrack[]> {
    const normalizedPlaylistId = this.environmentPlaylistId ?? playlistId.trim();
    const api = await this.createApiClient();
    const playlistTracks = await api.getPlaylistTracks(normalizedPlaylistId);
    await this.tracks.replacePlaylistTracks(
      normalizedPlaylistId,
      playlistTracks,
      new Date().toISOString(),
    );
    await this.settings.set(spotifySettingKeys.playlistId, normalizedPlaylistId);
    return playlistTracks;
  }

  public async getConfiguredTracks(): Promise<SpotifyTrack[]> {
    const playlistId = await this.getPlaylistId();
    return playlistId === null ? [] : this.tracks.listPlaylistTracks(playlistId);
  }

  public async refreshDevices(): Promise<SpotifyDevice[]> {
    return (await this.createApiClient()).getDevices();
  }

  public async setDefaultDevice(device: SpotifyDevice): Promise<void> {
    await Promise.all([
      this.settings.set(spotifySettingKeys.defaultDeviceId, device.id),
      this.settings.set(spotifySettingKeys.defaultDeviceName, device.name),
    ]);
  }

  public async getDefaultDeviceId(): Promise<string | null> {
    return this.getStringSetting(spotifySettingKeys.defaultDeviceId);
  }

  public async playTrack(trackUri: string, deviceOverrideId: string | null): Promise<void> {
    const deviceId = deviceOverrideId ?? (await this.getDefaultDeviceId());
    if (deviceId === null) throw new Error('Select a default Spotify device');
    await (await this.createApiClient()).playTrack(trackUri, deviceId);
  }

  private async createApiClient(): Promise<SpotifyApiClient> {
    const clientId = await this.getClientId();
    if (clientId === null) throw new Error('Configure Spotify in Settings');
    return new SpotifyApiClient(clientId, this.auth);
  }

  private async getStringSetting(key: string): Promise<string | null> {
    const setting = await this.settings.get(key);
    return typeof setting?.value === 'string' && setting.value.length > 0 ? setting.value : null;
  }
}

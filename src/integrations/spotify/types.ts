export const SPOTIFY_SCOPES = [
  'playlist-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
] as const;
export type SpotifyTokenMetadata = {
  expiresAt: string;
  tokenType: string;
  scopes: string[];
};
export type SpotifyDevice = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  isRestricted: boolean;
};
export type SpotifyTrack = {
  id: string;
  uri: string;
  name: string;
  artists: string[];
  albumName: string | null;
  imageUrl: string | null;
  externalUrl: string | null;
  playlistId: string;
};
export class SpotifyApiError extends Error {
  public constructor(
    message: string,
    public readonly code: string,
    public readonly isRetryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'SpotifyApiError';
  }
}

const DEFAULT_SPOTIFY_REDIRECT_URI = 'home-hub://spotify-callback';

export const SPOTIFY_CLIENT_ID = normalizeOptionalValue(process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID);
export const SPOTIFY_DEFAULT_PLAYLIST_ID = normalizeOptionalValue(
  process.env.EXPO_PUBLIC_SPOTIFY_DEFAULT_PLAYLIST_ID,
);
export const SPOTIFY_REDIRECT_URI = normalizeSpotifyRedirectUri(
  process.env.EXPO_PUBLIC_SPOTIFY_REDIRECT_URI ?? DEFAULT_SPOTIFY_REDIRECT_URI,
);

export function normalizeSpotifyRedirectUri(value: string): string {
  const normalizedValue = value.trim();
  const separatorIndex = normalizedValue.indexOf('://');
  const scheme = separatorIndex === -1 ? '' : normalizedValue.slice(0, separatorIndex);
  if (!/^[a-z][a-z0-9+.-]*$/.test(scheme) || normalizedValue.length <= separatorIndex + 3) {
    throw new Error(
      'EXPO_PUBLIC_SPOTIFY_REDIRECT_URI must be an absolute URI with a valid lowercase custom scheme',
    );
  }
  return normalizedValue;
}

function normalizeOptionalValue(value: string | undefined): string | null {
  const normalizedValue = value?.trim();
  return normalizedValue === undefined || normalizedValue === '' ? null : normalizedValue;
}

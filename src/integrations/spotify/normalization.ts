import { SpotifyApiError, SpotifyDevice, SpotifyTrack } from './types';

type JsonObject = Record<string, unknown>;
function object(value: unknown, context: string): JsonObject {
  if (value === null || Array.isArray(value) || typeof value !== 'object')
    throw new SpotifyApiError(`Spotify returned invalid ${context}`, 'invalid_response', false);
  return value as JsonObject;
}
function string(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function normalizeDevices(payload: unknown): SpotifyDevice[] {
  const devices = object(payload, 'device response').devices;
  if (!Array.isArray(devices))
    throw new SpotifyApiError('Spotify returned invalid devices', 'invalid_response', false);
  return devices.map((value) => {
    const item = object(value, 'device');
    const id = string(item.id);
    const name = string(item.name);
    const type = string(item.type);
    if (id === null || name === null || type === null)
      throw new SpotifyApiError('Spotify returned an incomplete device', 'invalid_response', false);
    return {
      id,
      name,
      type,
      isActive: item.is_active === true,
      isRestricted: item.is_restricted === true,
    };
  });
}

export function normalizePlaylistPage(
  payload: unknown,
  playlistId: string,
): { tracks: SpotifyTrack[]; next: string | null } {
  const page = object(payload, 'playlist response');
  if (!Array.isArray(page.items))
    throw new SpotifyApiError(
      'Playlist items are unavailable; use a playlist you own or collaborate on',
      'playlist_items_unavailable',
      false,
      403,
    );
  const tracks: SpotifyTrack[] = [];
  for (const value of page.items) {
    const wrapper = object(value, 'playlist item');
    const itemValue = wrapper.item ?? wrapper.track;
    if (itemValue === null || itemValue === undefined) continue;
    const item = object(itemValue, 'track');
    if (item.type !== 'track') continue;
    const id = string(item.id);
    const uri = string(item.uri);
    const name = string(item.name);
    if (id === null || uri === null || name === null) continue;
    const album =
      item.album === null || item.album === undefined ? null : object(item.album, 'album');
    const artists = Array.isArray(item.artists)
      ? item.artists
          .map((artist) => string(object(artist, 'artist').name))
          .filter((artist): artist is string => artist !== null)
      : [];
    const images = album !== null && Array.isArray(album.images) ? album.images : [];
    const externalUrls =
      item.external_urls === null || item.external_urls === undefined
        ? null
        : object(item.external_urls, 'external URLs');
    tracks.push({
      id,
      uri,
      name,
      artists,
      albumName: album === null ? null : string(album.name),
      imageUrl: images.length === 0 ? null : string(object(images[0], 'image').url),
      externalUrl: externalUrls === null ? null : string(externalUrls.spotify),
      playlistId,
    });
  }
  return { tracks, next: string(page.next) };
}

import { DatabaseConnection } from '@/db/connection';
import { SpotifyTrack } from '@/integrations/spotify/types';

type TrackRow = {
  track_id: string;
  uri: string;
  name: string;
  artists_json: string;
  album_name: string | null;
  image_url: string | null;
  playlist_id: string;
  updated_at: string;
};
export class SpotifyRepository {
  public constructor(private readonly database: DatabaseConnection) {}
  public async replacePlaylistTracks(
    playlistId: string,
    tracks: SpotifyTrack[],
    updatedAt: string,
  ): Promise<void> {
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        'DELETE FROM spotify_track_cache WHERE playlist_id = ?',
        playlistId,
      );
      for (const track of tracks)
        await transaction.runAsync(
          `INSERT INTO spotify_track_cache (track_id, uri, name, artists_json, album_name, image_url, playlist_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(track_id) DO UPDATE SET uri=excluded.uri, name=excluded.name, artists_json=excluded.artists_json, album_name=excluded.album_name, image_url=excluded.image_url, playlist_id=excluded.playlist_id, updated_at=excluded.updated_at`,
          track.id,
          track.uri,
          track.name,
          JSON.stringify(track.artists),
          track.albumName,
          track.imageUrl,
          playlistId,
          updatedAt,
        );
    });
  }
  public async listPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
    const rows = await this.database.getAllAsync<TrackRow>(
      'SELECT * FROM spotify_track_cache WHERE playlist_id = ? ORDER BY name',
      playlistId,
    );
    return rows.map((row) => ({
      id: row.track_id,
      uri: row.uri,
      name: row.name,
      artists: JSON.parse(row.artists_json) as string[],
      albumName: row.album_name,
      imageUrl: row.image_url,
      externalUrl: null,
      playlistId: row.playlist_id,
    }));
  }
}

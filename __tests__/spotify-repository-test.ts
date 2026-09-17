import { migrateDatabase } from '@/db/migrations';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { SpotifyTrack } from '@/integrations/spotify/types';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

const track: SpotifyTrack = {
  id: 'track-1',
  uri: 'spotify:track:track-1',
  name: 'Morning',
  artists: ['Artist'],
  albumName: 'Album',
  imageUrl: null,
  externalUrl: null,
  playlistId: 'playlist-1',
};

describe('SpotifyRepository', () => {
  it('atomically replaces and reads a playlist cache', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new SpotifyRepository(database);
    await repository.replacePlaylistTracks('playlist-1', [track], '2026-09-15T08:00:00.000Z');
    await expect(repository.listPlaylistTracks('playlist-1')).resolves.toEqual([track]);
    await repository.replacePlaylistTracks('playlist-1', [], '2026-09-15T09:00:00.000Z');
    await expect(repository.listPlaylistTracks('playlist-1')).resolves.toEqual([]);
    database.close();
  });
});

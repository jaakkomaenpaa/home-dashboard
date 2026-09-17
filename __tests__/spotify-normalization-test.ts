import { normalizeDevices, normalizePlaylistPage } from '@/integrations/spotify/normalization';

describe('Spotify payload normalization', () => {
  it('normalizes devices and current playlist item payloads', () => {
    expect(
      normalizeDevices({
        devices: [
          {
            id: 'speaker',
            name: 'Kitchen',
            type: 'Speaker',
            is_active: true,
            is_restricted: false,
          },
        ],
      }),
    ).toEqual([
      {
        id: 'speaker',
        name: 'Kitchen',
        type: 'Speaker',
        isActive: true,
        isRestricted: false,
      },
    ]);
    expect(
      normalizePlaylistPage(
        {
          next: null,
          items: [
            {
              item: {
                type: 'track',
                id: 'track-1',
                uri: 'spotify:track:track-1',
                name: 'Wake Up',
                artists: [{ name: 'Artist' }],
                album: { name: 'Album', images: [{ url: 'https://image' }] },
                external_urls: {
                  spotify: 'https://open.spotify.com/track/track-1',
                },
              },
            },
          ],
        },
        'playlist-1',
      ),
    ).toEqual({
      next: null,
      tracks: [
        {
          id: 'track-1',
          uri: 'spotify:track:track-1',
          name: 'Wake Up',
          artists: ['Artist'],
          albumName: 'Album',
          imageUrl: 'https://image',
          externalUrl: 'https://open.spotify.com/track/track-1',
          playlistId: 'playlist-1',
        },
      ],
    });
  });

  it('rejects a payload without playlist items', () => {
    expect(() => normalizePlaylistPage({}, 'playlist-1')).toThrow(/own or collaborate/i);
  });
});

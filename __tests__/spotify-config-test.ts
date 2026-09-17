import { normalizeSpotifyRedirectUri } from '@/integrations/spotify/config';

describe('Spotify environment configuration', () => {
  it('accepts an absolute custom redirect URI', () => {
    expect(normalizeSpotifyRedirectUri(' home-hub-dev://oauth/spotify ')).toBe(
      'home-hub-dev://oauth/spotify',
    );
  });

  it.each([
    'spotify-callback',
    'Home-Hub://spotify-callback',
    'home_hub://spotify-callback',
    'home-hub://',
  ])('rejects invalid redirect URI %s', (redirectUri) => {
    expect(() => normalizeSpotifyRedirectUri(redirectUri)).toThrow(/absolute URI/i);
  });
});

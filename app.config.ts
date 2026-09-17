import { ConfigContext, ExpoConfig } from 'expo/config';

const DEFAULT_SPOTIFY_REDIRECT_URI = 'home-hub://spotify-callback';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Home Hub',
  slug: config.slug ?? 'home-hub',
  plugins: [
    ...(config.plugins ?? []),
    'expo-sharing',
    ['expo-navigation-bar', { enforceContrast: false, hidden: true, style: 'dark' }],
  ],
  scheme: getScheme(process.env.EXPO_PUBLIC_SPOTIFY_REDIRECT_URI ?? DEFAULT_SPOTIFY_REDIRECT_URI),
});

function getScheme(redirectUri: string): string {
  const separatorIndex = redirectUri.indexOf('://');
  const scheme = separatorIndex === -1 ? '' : redirectUri.slice(0, separatorIndex);
  if (!/^[a-z][a-z0-9+.-]*$/.test(scheme)) {
    throw new Error(
      'EXPO_PUBLIC_SPOTIFY_REDIRECT_URI must be an absolute URI with a valid lowercase custom scheme',
    );
  }
  return scheme;
}

import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

import { SecureStorage } from '@/security/SecureStorage';
import { SPOTIFY_REDIRECT_URI } from './config';
import { SPOTIFY_SCOPES, SpotifyTokenMetadata } from './types';

WebBrowser.maybeCompleteAuthSession();

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

export class SpotifyAuthService {
  public constructor(private readonly secureStorage: SecureStorage) {}

  public async connect(clientId: string): Promise<void> {
    if (clientId.trim() === '') throw new Error('Spotify client ID is required');
    const request = new AuthSession.AuthRequest({
      clientId: clientId.trim(),
      scopes: [...SPOTIFY_SCOPES],
      redirectUri: SPOTIFY_REDIRECT_URI,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
    });
    await request.makeAuthUrlAsync(discovery);
    const result = await request.promptAsync(discovery);
    if (result.type !== 'success' || typeof result.params.code !== 'string')
      throw new Error(
        result.type === 'cancel' ? 'Spotify sign-in was cancelled' : 'Spotify sign-in failed',
      );
    if (request.codeVerifier === undefined)
      throw new Error('Spotify PKCE verifier was not created');
    const token = await AuthSession.exchangeCodeAsync(
      {
        clientId: clientId.trim(),
        code: result.params.code,
        redirectUri: SPOTIFY_REDIRECT_URI,
        extraParams: { code_verifier: request.codeVerifier },
      },
      discovery,
    );
    await this.storeToken(token);
  }

  public async getValidAccessToken(clientId: string): Promise<string> {
    const accessToken = await this.secureStorage.get('spotify.access_token');
    const metadataText = await this.secureStorage.get('spotify.token_metadata');
    if (accessToken === null || metadataText === null) throw new Error('Spotify is not connected');
    const metadata = parseMetadata(metadataText);
    if (Date.parse(metadata.expiresAt) - Date.now() > 60_000) return accessToken;
    return this.refresh(clientId);
  }

  public async refresh(clientId: string): Promise<string> {
    const refreshToken = await this.secureStorage.get('spotify.refresh_token');
    if (refreshToken === null) throw new Error('Spotify sign-in must be renewed');
    const token = await AuthSession.refreshAsync({ clientId, refreshToken }, discovery);
    await this.storeToken(token, refreshToken);
    return token.accessToken;
  }

  public async isConnected(): Promise<boolean> {
    return (await this.secureStorage.get('spotify.refresh_token')) !== null;
  }

  public async disconnect(): Promise<void> {
    await Promise.all([
      this.secureStorage.delete('spotify.access_token'),
      this.secureStorage.delete('spotify.refresh_token'),
      this.secureStorage.delete('spotify.token_metadata'),
    ]);
  }

  private async storeToken(
    token: AuthSession.TokenResponse,
    fallbackRefreshToken?: string,
  ): Promise<void> {
    const refreshToken = token.refreshToken ?? fallbackRefreshToken;
    if (refreshToken === undefined) throw new Error('Spotify did not provide a refresh token');
    const expiresAt = new Date(Date.now() + (token.expiresIn ?? 3600) * 1000).toISOString();
    const metadata: SpotifyTokenMetadata = {
      expiresAt,
      tokenType: token.tokenType ?? 'Bearer',
      scopes: token.scope?.split(' ').filter(Boolean) ?? [...SPOTIFY_SCOPES],
    };
    await Promise.all([
      this.secureStorage.set('spotify.access_token', token.accessToken),
      this.secureStorage.set('spotify.refresh_token', refreshToken),
      this.secureStorage.set('spotify.token_metadata', JSON.stringify(metadata)),
    ]);
  }
}

function parseMetadata(value: string): SpotifyTokenMetadata {
  const parsed: unknown = JSON.parse(value);
  if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object')
    throw new Error('Stored Spotify token metadata is invalid');
  const record = parsed as Record<string, unknown>;
  if (typeof record.expiresAt !== 'string' || Number.isNaN(Date.parse(record.expiresAt)))
    throw new Error('Stored Spotify token expiry is invalid');
  return {
    expiresAt: record.expiresAt,
    tokenType: typeof record.tokenType === 'string' ? record.tokenType : 'Bearer',
    scopes: Array.isArray(record.scopes)
      ? record.scopes.filter((scope): scope is string => typeof scope === 'string')
      : [],
  };
}

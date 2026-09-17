import * as AuthSession from 'expo-auth-session';

import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { SecureStorage, SecureStorageDriver } from '@/security/SecureStorage';

jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock('expo-auth-session', () => ({
  ResponseType: { Code: 'code' },
  refreshAsync: jest.fn(),
  exchangeCodeAsync: jest.fn(),
  AuthRequest: jest.fn(),
}));

class MemoryDriver implements SecureStorageDriver {
  public readonly values = new Map<string, string>();
  public async deleteItemAsync(key: string) {
    this.values.delete(key);
  }
  public async getItemAsync(key: string) {
    return this.values.get(key) ?? null;
  }
  public async isAvailableAsync() {
    return true;
  }
  public async setItemAsync(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe('SpotifyAuthService', () => {
  it('restores a valid access token after service restart', async () => {
    const driver = new MemoryDriver();
    driver.values.set('spotify.access_token', 'persisted-access');
    driver.values.set('spotify.refresh_token', 'persisted-refresh');
    driver.values.set(
      'spotify.token_metadata',
      JSON.stringify({
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        tokenType: 'Bearer',
        scopes: [],
      }),
    );
    const restartedService = new SpotifyAuthService(new SecureStorage(driver));
    await expect(restartedService.getValidAccessToken('client')).resolves.toBe('persisted-access');
  });

  it('refreshes an expired token and retains the existing refresh token', async () => {
    const driver = new MemoryDriver();
    driver.values.set('spotify.access_token', 'expired');
    driver.values.set('spotify.refresh_token', 'persisted-refresh');
    driver.values.set(
      'spotify.token_metadata',
      JSON.stringify({
        expiresAt: new Date(0).toISOString(),
        tokenType: 'Bearer',
        scopes: [],
      }),
    );
    jest.mocked(AuthSession.refreshAsync).mockResolvedValue({
      accessToken: 'fresh-access',
      expiresIn: 3600,
      tokenType: 'Bearer',
    } as unknown as AuthSession.TokenResponse);
    const service = new SpotifyAuthService(new SecureStorage(driver));
    await expect(service.getValidAccessToken('client')).resolves.toBe('fresh-access');
    expect(driver.values.get('spotify.refresh_token')).toBe('persisted-refresh');
    expect(driver.values.get('spotify.access_token')).toBe('fresh-access');
  });
});

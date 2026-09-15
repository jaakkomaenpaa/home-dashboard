import * as SecureStore from 'expo-secure-store';

export const secureStorageKeys = [
  'spotify.access_token',
  'spotify.refresh_token',
  'spotify.token_metadata',
  'motion.shared_secret',
  'weather.api_key',
  'transit.api_key',
  'backup.encryption_key',
] as const;

export type SecureStorageKey = (typeof secureStorageKeys)[number];

export interface SecureStorageDriver {
  deleteItemAsync(key: string): Promise<void>;
  getItemAsync(key: string): Promise<string | null>;
  isAvailableAsync(): Promise<boolean>;
  setItemAsync(key: string, value: string): Promise<void>;
}

export class SecureStorage {
  public constructor(
    private readonly driver: SecureStorageDriver = SecureStore,
  ) {}

  public async isAvailable(): Promise<boolean> {
    return this.driver.isAvailableAsync();
  }

  public async get(key: SecureStorageKey): Promise<string | null> {
    return this.driver.getItemAsync(key);
  }

  public async set(key: SecureStorageKey, value: string): Promise<void> {
    if (value.length === 0) {
      throw new Error(`Secure storage value for ${key} must not be empty`);
    }

    await this.driver.setItemAsync(key, value);
  }

  public async delete(key: SecureStorageKey): Promise<void> {
    await this.driver.deleteItemAsync(key);
  }

  public async clearAll(): Promise<void> {
    await Promise.all(secureStorageKeys.map((key) => this.delete(key)));
  }
}

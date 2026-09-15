import { SecureStorage, SecureStorageDriver } from '@/security/SecureStorage';

class MemorySecureStorageDriver implements SecureStorageDriver {
  private readonly values = new Map<string, string>();

  public async deleteItemAsync(key: string): Promise<void> {
    this.values.delete(key);
  }

  public async getItemAsync(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  public async isAvailableAsync(): Promise<boolean> {
    return true;
  }

  public async setItemAsync(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

describe('SecureStorage', () => {
  test('stores, retrieves, and deletes an allowed secret', async () => {
    const storage = new SecureStorage(new MemorySecureStorageDriver());

    await expect(storage.isAvailable()).resolves.toBe(true);
    await storage.set('motion.shared_secret', 'test-secret');
    await expect(storage.get('motion.shared_secret')).resolves.toBe(
      'test-secret',
    );
    await storage.delete('motion.shared_secret');
    await expect(storage.get('motion.shared_secret')).resolves.toBeNull();
  });

  test('rejects empty secret values', async () => {
    const storage = new SecureStorage(new MemorySecureStorageDriver());
    await expect(storage.set('spotify.access_token', '')).rejects.toThrow(
      'must not be empty',
    );
  });

  test('clears every defined secret key', async () => {
    const storage = new SecureStorage(new MemorySecureStorageDriver());
    await storage.set('spotify.access_token', 'access');
    await storage.set('spotify.refresh_token', 'refresh');
    await storage.clearAll();

    await expect(storage.get('spotify.access_token')).resolves.toBeNull();
    await expect(storage.get('spotify.refresh_token')).resolves.toBeNull();
  });
});

import { migrateDatabase } from '@/db/migrations';
import { SecureStorage, SecureStorageDriver } from '@/security/SecureStorage';
import { DiagnosticsService } from '@/services/DiagnosticsService';
import { TestDatabaseConnection } from '@/../test-support/TestDatabaseConnection';

describe('DiagnosticsService', () => {
  test('summarizes integration health without exposing credentials', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    await database.runAsync(
      `INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      'spotify.default_device_name',
      JSON.stringify('Kitchen speaker'),
      '2026-09-17T10:00:00.000Z',
    );
    await database.runAsync(
      `INSERT INTO weather_cache (cache_key, location_json, payload_json, fetched_at, provider, schema_version)
       VALUES (?, ?, ?, ?, ?, ?)`,
      'weather',
      '{}',
      '{}',
      '2026-09-17T10:01:00.000Z',
      'open-meteo',
      1,
    );
    await database.runAsync(
      `INSERT INTO diagnostic_events (timestamp, level, category, message, metadata_json)
       VALUES (?, 'error', 'weather', ?, '{}')`,
      '2026-09-17T10:02:00.000Z',
      'Weather refresh failed',
    );
    const secureStorage = new SecureStorage(memoryStorage({ 'spotify.refresh_token': 'secret' }));
    const service = new DiagnosticsService(
      database,
      secureStorage,
      jest.fn().mockResolvedValue({ ok: true }),
    );

    await expect(service.getHealth('0.1.0')).resolves.toMatchObject({
      appVersion: '0.1.0',
      databaseVersion: 2,
      internet: 'online',
      spotifyConnected: true,
      spotifyDefaultDevice: 'Kitchen speaker',
      weatherLastSuccess: '2026-09-17T10:01:00.000Z',
      weatherLastError: 'Weather refresh failed',
      transitLastSuccess: null,
    });
    database.close();
  });

  test('reports internet failures without throwing', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const service = new DiagnosticsService(
      database,
      new SecureStorage(memoryStorage({})),
      jest.fn().mockRejectedValue(new Error('offline')),
    );
    await expect(service.getHealth('0.1.0')).resolves.toMatchObject({ internet: 'offline' });
    database.close();
  });
});

function memoryStorage(initial: Record<string, string>): SecureStorageDriver {
  const values = new Map(Object.entries(initial));
  return {
    deleteItemAsync: async (key) => void values.delete(key),
    getItemAsync: async (key) => values.get(key) ?? null,
    isAvailableAsync: async () => true,
    setItemAsync: async (key, value) => void values.set(key, value),
  };
}

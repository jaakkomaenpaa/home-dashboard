import { migrateDatabase } from '@/db/migrations';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

describe('SettingsRepository', () => {
  let database: TestDatabaseConnection;
  let repository: SettingsRepository;

  beforeEach(async () => {
    database = new TestDatabaseConnection();
    await migrateDatabase(database);
    repository = new SettingsRepository(
      database,
      () => new Date('2026-09-15T08:00:00.000Z'),
    );
  });

  afterEach(() => database.close());

  test('creates, reads, updates, lists, and deletes settings', async () => {
    await repository.set('theme', 'dark');
    await repository.set('transit.departure_count', 10);
    await repository.set('theme', 'light');

    await expect(repository.get('theme')).resolves.toEqual({
      key: 'theme',
      value: 'light',
      updatedAt: '2026-09-15T08:00:00.000Z',
    });
    await expect(repository.getAll()).resolves.toHaveLength(2);
    await expect(repository.delete('theme')).resolves.toBe(true);
    await expect(repository.delete('theme')).resolves.toBe(false);
    await expect(repository.get('theme')).resolves.toBeNull();
  });
});

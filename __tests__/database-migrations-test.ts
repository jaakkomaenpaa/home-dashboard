import { initialSchemaMigration } from '@/db/migrations/001_initial_schema';
import { currentDatabaseVersion, migrateDatabase } from '@/db/migrations';
import { DatabaseMigration } from '@/db/migrations/types';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

type NameRow = { name: string };
type UserVersionRow = { user_version: number };
type ForeignKeysRow = { foreign_keys: number };

describe('database migrations', () => {
  let database: TestDatabaseConnection;

  beforeEach(() => {
    database = new TestDatabaseConnection();
  });

  afterEach(() => {
    database.close();
  });

  test('creates the complete schema from a fresh database', async () => {
    const installedVersion = await migrateDatabase(database);
    const tables = await database.getAllAsync<NameRow>(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name`,
    );

    expect(installedVersion).toBe(currentDatabaseVersion);
    expect(tables.map((row) => row.name)).toEqual([
      'alarm_action_runs',
      'alarm_actions',
      'alarm_occurrences',
      'alarm_runs',
      'alarm_weekdays',
      'alarms',
      'app_settings',
      'diagnostic_events',
      'integration_status',
      'spotify_track_cache',
      'transit_cache',
      'transit_filters',
      'transit_stops',
      'weather_cache',
      'wiz_devices',
      'wiz_group_devices',
      'wiz_groups',
      'wiz_scene_targets',
      'wiz_scenes',
    ]);
    await expect(
      database.getFirstAsync<ForeignKeysRow>('PRAGMA foreign_keys'),
    ).resolves.toEqual({
      foreign_keys: 1,
    });
  });

  test('upgrades an existing database through the migration harness', async () => {
    await migrateDatabase(database, [initialSchemaMigration]);
    const secondMigration: DatabaseMigration = {
      version: 2,
      name: 'migration_probe',
      migrate: async (transaction) =>
        transaction.execAsync('CREATE TABLE migration_probe (id TEXT)'),
    };

    await expect(
      migrateDatabase(database, [initialSchemaMigration, secondMigration]),
    ).resolves.toBe(2);
    await expect(
      database.getFirstAsync<UserVersionRow>('PRAGMA user_version'),
    ).resolves.toEqual({
      user_version: 2,
    });
    await expect(
      database.getFirstAsync<NameRow>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'migration_probe'",
      ),
    ).resolves.toEqual({ name: 'migration_probe' });
  });

  test('rolls back schema and version when an upgrade fails', async () => {
    await migrateDatabase(database, [initialSchemaMigration]);
    const failingMigration: DatabaseMigration = {
      version: 2,
      name: 'failing_migration',
      migrate: async (transaction) => {
        await transaction.execAsync(
          'CREATE TABLE should_be_rolled_back (id TEXT)',
        );
        throw new Error('Deliberate migration failure');
      },
    };

    await expect(
      migrateDatabase(database, [initialSchemaMigration, failingMigration]),
    ).rejects.toThrow('Deliberate migration failure');
    await expect(
      database.getFirstAsync<UserVersionRow>('PRAGMA user_version'),
    ).resolves.toEqual({
      user_version: 1,
    });
    await expect(
      database.getFirstAsync<NameRow>(
        "SELECT name FROM sqlite_master WHERE name = 'should_be_rolled_back'",
      ),
    ).resolves.toBeNull();
  });

  test('rejects a database created by a newer application version', async () => {
    await database.execAsync('PRAGMA user_version = 99');
    await expect(migrateDatabase(database)).rejects.toThrow(
      'Database version 99 is newer than supported version 1',
    );
  });
});

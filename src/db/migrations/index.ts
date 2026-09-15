import { DatabaseConnection } from '@/db/connection';

import { initialSchemaMigration } from './001_initial_schema';
import { archiveAlarmActionsMigration } from './002_archive_alarm_actions';
import { DatabaseMigration } from './types';

export const databaseMigrations: readonly DatabaseMigration[] = [
  initialSchemaMigration,
  archiveAlarmActionsMigration,
];
export const currentDatabaseVersion = databaseMigrations.at(-1)?.version ?? 0;

type UserVersionRow = { user_version: number };

function validateMigrations(migrations: readonly DatabaseMigration[]): void {
  migrations.forEach((migration, index) => {
    const expectedVersion = index + 1;

    if (migration.version !== expectedVersion) {
      throw new Error(
        `Database migrations must be contiguous: expected version ${expectedVersion}, received ${migration.version}`,
      );
    }
  });
}

export async function migrateDatabase(
  database: DatabaseConnection,
  migrations: readonly DatabaseMigration[] = databaseMigrations,
): Promise<number> {
  validateMigrations(migrations);
  await database.execAsync('PRAGMA foreign_keys = ON;');
  await database.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await database.getFirstAsync<UserVersionRow>(
    'PRAGMA user_version;',
  );
  const installedVersion = versionRow?.user_version ?? 0;
  const targetVersion = migrations.at(-1)?.version ?? 0;

  if (installedVersion > targetVersion) {
    throw new Error(
      `Database version ${installedVersion} is newer than supported version ${targetVersion}`,
    );
  }

  for (const migration of migrations) {
    if (migration.version <= installedVersion) {
      continue;
    }

    await database.withExclusiveTransactionAsync(async (transaction) => {
      await migration.migrate(transaction);
      await transaction.execAsync(
        `PRAGMA user_version = ${migration.version};`,
      );
    });
  }

  return targetVersion;
}

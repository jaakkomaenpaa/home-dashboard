import * as SQLite from 'expo-sqlite';

import { DatabaseConnection } from '@/db/connection';
import { migrateDatabase } from '@/db/migrations';

export const HOME_HUB_DATABASE_NAME = 'home-hub.db';

export async function openHomeHubDatabase(): Promise<DatabaseConnection> {
  const database = await SQLite.openDatabaseAsync(HOME_HUB_DATABASE_NAME);
  await migrateDatabase(database);
  return database;
}

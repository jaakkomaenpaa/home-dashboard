import BetterSqlite3, { Database } from 'better-sqlite3';

import {
  DatabaseConnection,
  DatabaseRunResult,
  DatabaseValue,
} from '@/db/connection';

export class TestDatabaseConnection implements DatabaseConnection {
  private readonly database: Database;

  public constructor() {
    this.database = new BetterSqlite3(':memory:');
  }

  public async execAsync(sql: string): Promise<void> {
    this.database.exec(sql);
  }

  public async runAsync(
    sql: string,
    ...params: DatabaseValue[]
  ): Promise<DatabaseRunResult> {
    const result = this.database.prepare(sql).run(...params);
    return {
      changes: result.changes,
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  public async getFirstAsync<T>(
    sql: string,
    ...params: DatabaseValue[]
  ): Promise<T | null> {
    const row = this.database.prepare(sql).get(...params);
    return row === undefined ? null : (row as T);
  }

  public async getAllAsync<T>(
    sql: string,
    ...params: DatabaseValue[]
  ): Promise<T[]> {
    return this.database.prepare(sql).all(...params) as T[];
  }

  public async withExclusiveTransactionAsync(
    task: (transaction: DatabaseConnection) => Promise<void>,
  ): Promise<void> {
    this.database.exec('BEGIN IMMEDIATE');

    try {
      await task(this);
      this.database.exec('COMMIT');
    } catch (error: unknown) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  public close(): void {
    this.database.close();
  }
}

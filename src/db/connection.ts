export type DatabaseValue = string | number | null | boolean | Uint8Array;

export type DatabaseRunResult = {
  changes: number;
  lastInsertRowId: number;
};

export interface DatabaseConnection {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: DatabaseValue[]): Promise<DatabaseRunResult>;
  getFirstAsync<T>(sql: string, ...params: DatabaseValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: DatabaseValue[]): Promise<T[]>;
  withExclusiveTransactionAsync(
    task: (transaction: DatabaseConnection) => Promise<void>,
  ): Promise<void>;
}

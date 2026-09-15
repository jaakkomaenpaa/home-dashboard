import { DatabaseConnection } from '@/db/connection';
import { JsonValue, parseStoredJson } from '@/db/repositories/json';

export type AppSetting = {
  key: string;
  value: JsonValue;
  updatedAt: string;
};

type AppSettingRow = {
  key: string;
  value_json: string;
  updated_at: string;
};

export class SettingsRepository {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async get(key: string): Promise<AppSetting | null> {
    const row = await this.database.getFirstAsync<AppSettingRow>(
      'SELECT key, value_json, updated_at FROM app_settings WHERE key = ?',
      key,
    );

    return row === null ? null : this.toAppSetting(row);
  }

  public async getAll(): Promise<AppSetting[]> {
    const rows = await this.database.getAllAsync<AppSettingRow>(
      'SELECT key, value_json, updated_at FROM app_settings ORDER BY key',
    );
    return rows.map((row) => this.toAppSetting(row));
  }

  public async set(key: string, value: JsonValue): Promise<AppSetting> {
    const updatedAt = this.getCurrentDate().toISOString();
    await this.database.runAsync(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at`,
      key,
      JSON.stringify(value),
      updatedAt,
    );

    return { key, value, updatedAt };
  }

  public async delete(key: string): Promise<boolean> {
    const result = await this.database.runAsync(
      'DELETE FROM app_settings WHERE key = ?',
      key,
    );
    return result.changes > 0;
  }

  private toAppSetting(row: AppSettingRow): AppSetting {
    return {
      key: row.key,
      value: parseStoredJson(row.value_json, `setting ${row.key}`),
      updatedAt: row.updated_at,
    };
  }
}

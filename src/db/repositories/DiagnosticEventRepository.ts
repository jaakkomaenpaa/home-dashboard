import { DatabaseConnection } from '@/db/connection';
import { JsonValue, parseStoredJson } from '@/db/repositories/json';

export const MAX_DIAGNOSTIC_EVENT_COUNT = 2_000;
export const DIAGNOSTIC_RETENTION_DAYS = 30;

export type DiagnosticLevel = 'debug' | 'info' | 'warn' | 'error';
export type DiagnosticCategory =
  | 'system'
  | 'database'
  | 'motion'
  | 'alarm'
  | 'wiz'
  | 'spotify'
  | 'weather'
  | 'transit'
  | 'backup';

export type DiagnosticEventInput = {
  level: DiagnosticLevel;
  category: DiagnosticCategory;
  message: string;
  metadata?: { [key: string]: JsonValue };
};

export type DiagnosticEvent = DiagnosticEventInput & {
  id: number;
  timestamp: string;
  metadata: { [key: string]: JsonValue };
};

type DiagnosticEventRow = {
  id: number;
  timestamp: string;
  level: DiagnosticLevel;
  category: DiagnosticCategory;
  message: string;
  metadata_json: string;
};

export class DiagnosticEventRepository {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async add(input: DiagnosticEventInput): Promise<number> {
    const timestamp = this.getCurrentDate().toISOString();
    let insertedId = 0;

    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const result = await transaction.runAsync(
        `INSERT INTO diagnostic_events
          (timestamp, level, category, message, metadata_json)
         VALUES (?, ?, ?, ?, ?)`,
        timestamp,
        input.level,
        input.category,
        input.message,
        JSON.stringify(input.metadata ?? {}),
      );
      insertedId = result.lastInsertRowId;
      await this.pruneWithConnection(
        transaction,
        this.getRetentionCutoff(timestamp),
      );
    });

    return insertedId;
  }

  public async list(limit = 100): Promise<DiagnosticEvent[]> {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > MAX_DIAGNOSTIC_EVENT_COUNT
    ) {
      throw new Error(
        `Diagnostic event limit must be between 1 and ${MAX_DIAGNOSTIC_EVENT_COUNT}`,
      );
    }

    const rows = await this.database.getAllAsync<DiagnosticEventRow>(
      `SELECT id, timestamp, level, category, message, metadata_json
       FROM diagnostic_events
       ORDER BY timestamp DESC, id DESC
       LIMIT ?`,
      limit,
    );
    return rows.map((row) => this.toDiagnosticEvent(row));
  }

  public async clear(): Promise<void> {
    await this.database.runAsync('DELETE FROM diagnostic_events');
  }

  public async prune(): Promise<void> {
    await this.pruneWithConnection(
      this.database,
      this.getRetentionCutoff(this.getCurrentDate().toISOString()),
    );
  }

  private async pruneWithConnection(
    database: DatabaseConnection,
    cutoff: string,
  ): Promise<void> {
    await database.runAsync(
      'DELETE FROM diagnostic_events WHERE timestamp < ?',
      cutoff,
    );
    await database.runAsync(
      `DELETE FROM diagnostic_events
       WHERE id IN (
         SELECT id FROM diagnostic_events
         ORDER BY timestamp DESC, id DESC
         LIMIT -1 OFFSET ?
       )`,
      MAX_DIAGNOSTIC_EVENT_COUNT,
    );
  }

  private getRetentionCutoff(currentTimestamp: string): string {
    const cutoff = new Date(currentTimestamp);
    cutoff.setUTCDate(cutoff.getUTCDate() - DIAGNOSTIC_RETENTION_DAYS);
    return cutoff.toISOString();
  }

  private toDiagnosticEvent(row: DiagnosticEventRow): DiagnosticEvent {
    const metadata = parseStoredJson(
      row.metadata_json,
      `diagnostic event ${row.id}`,
    );

    if (
      metadata === null ||
      Array.isArray(metadata) ||
      typeof metadata !== 'object'
    ) {
      throw new Error(`Diagnostic event ${row.id} metadata must be an object`);
    }

    return {
      id: row.id,
      timestamp: row.timestamp,
      level: row.level,
      category: row.category,
      message: row.message,
      metadata,
    };
  }
}

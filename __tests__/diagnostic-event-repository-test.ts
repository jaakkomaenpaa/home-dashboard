import { migrateDatabase } from '@/db/migrations';
import {
  DIAGNOSTIC_RETENTION_DAYS,
  DiagnosticEventRepository,
  MAX_DIAGNOSTIC_EVENT_COUNT,
} from '@/db/repositories/DiagnosticEventRepository';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

type CountRow = { count: number };

describe('DiagnosticEventRepository', () => {
  let database: TestDatabaseConnection;

  beforeEach(async () => {
    database = new TestDatabaseConnection();
    await migrateDatabase(database);
  });

  afterEach(() => database.close());

  test('stores and returns safe structured diagnostic data', async () => {
    const repository = new DiagnosticEventRepository(
      database,
      () => new Date('2026-09-15T08:00:00.000Z'),
    );

    await repository.add({
      level: 'warn',
      category: 'database',
      message: 'Migration required attention',
      metadata: { version: 1 },
    });

    await expect(repository.list()).resolves.toEqual([
      {
        id: 1,
        timestamp: '2026-09-15T08:00:00.000Z',
        level: 'warn',
        category: 'database',
        message: 'Migration required attention',
        metadata: { version: 1 },
      },
    ]);
  });

  test('prunes events by age and maximum count', async () => {
    const now = new Date('2026-09-15T08:00:00.000Z');
    const oldDate = new Date(now);
    oldDate.setUTCDate(oldDate.getUTCDate() - DIAGNOSTIC_RETENTION_DAYS - 1);

    await database.runAsync(
      `INSERT INTO diagnostic_events
       (timestamp, level, category, message, metadata_json)
       VALUES (?, 'info', 'system', 'expired', '{}')`,
      oldDate.toISOString(),
    );

    await database.execAsync(`
      WITH RECURSIVE sequence(value) AS (
        SELECT 1
        UNION ALL
        SELECT value + 1 FROM sequence WHERE value <= ${MAX_DIAGNOSTIC_EVENT_COUNT}
      )
      INSERT INTO diagnostic_events (timestamp, level, category, message, metadata_json)
      SELECT '2026-09-15T08:00:00.000Z', 'info', 'system', 'event-' || value, '{}'
      FROM sequence;
    `);

    const repository = new DiagnosticEventRepository(database, () => now);
    await repository.prune();

    await expect(
      database.getFirstAsync<CountRow>(
        'SELECT COUNT(*) AS count FROM diagnostic_events',
      ),
    ).resolves.toEqual({ count: MAX_DIAGNOSTIC_EVENT_COUNT });
    await expect(
      database.getFirstAsync<CountRow>(
        "SELECT COUNT(*) AS count FROM diagnostic_events WHERE message = 'expired'",
      ),
    ).resolves.toEqual({ count: 0 });
  });
});

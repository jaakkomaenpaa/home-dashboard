import { TransitRepository } from '@/db/repositories/TransitRepository';
import { migrateDatabase } from '@/db/migrations';
import { normalizeDepartures } from '@/integrations/transit/normalization';
import { TestDatabaseConnection } from '@/../test-support/TestDatabaseConnection';
import { transitPayload, transitStop } from '@/../test-support/transit';

describe('TransitRepository', () => {
  test('persists selected stops and normalized cache', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new TransitRepository(database, () => new Date('2026-01-01T00:00:00.000Z'));
    await repository.selectStop(transitStop);
    expect(await repository.listSelectedStops()).toEqual([transitStop]);

    const board = normalizeDepartures(transitPayload(), [transitStop], '2026-01-01T00:00:00.000Z');
    await repository.replaceCachedBoard('selected-stops', board);
    expect(await repository.getCachedBoard('selected-stops')).toEqual(board);

    await repository.removeStop(transitStop.id);
    expect(await repository.listSelectedStops()).toEqual([]);
    database.close();
  });
});

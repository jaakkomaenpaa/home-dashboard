import { DatabaseConnection } from '@/db/connection';
import { TransitBoard, TransitStop } from '@/domain/transit/types';
import { parseStoredTransitBoard } from '@/integrations/transit/normalization';

type TransitStopRow = {
  id: string;
  name: string;
  code: string | null;
  latitude: number;
  longitude: number;
  platform_hint: string | null;
  sort_order: number;
  metadata_json: string;
};

type TransitCacheRow = {
  payload_json: string;
  fetched_at: string;
  provider: string;
  schema_version: number;
};

export class TransitRepository {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async listSelectedStops(): Promise<TransitStop[]> {
    const rows = await this.database.getAllAsync<TransitStopRow>(
      `SELECT id, name, code, latitude, longitude, platform_hint, sort_order, metadata_json
       FROM transit_stops WHERE is_selected = 1 ORDER BY sort_order, name`,
    );
    return rows.map(toTransitStop);
  }

  public async selectStop(stop: TransitStop): Promise<void> {
    const timestamp = this.getCurrentDate().toISOString();
    const existingStops = await this.listSelectedStops();
    const sortOrder =
      existingStops.find((item) => item.id === stop.id)?.sortOrder ?? existingStops.length;
    await this.database.runAsync(
      `INSERT INTO transit_stops
        (id, name, code, latitude, longitude, platform_hint, is_selected, sort_order,
         metadata_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, code=excluded.code,
         latitude=excluded.latitude, longitude=excluded.longitude,
         platform_hint=excluded.platform_hint, is_selected=1,
         metadata_json=excluded.metadata_json, updated_at=excluded.updated_at`,
      stop.id,
      stop.name,
      stop.code,
      stop.latitude,
      stop.longitude,
      stop.platformCode,
      sortOrder,
      JSON.stringify({ description: stop.description }),
      timestamp,
      timestamp,
    );
  }

  public async removeStop(stopId: string): Promise<void> {
    await this.database.runAsync('UPDATE transit_stops SET is_selected = 0 WHERE id = ?', stopId);
  }

  public async getCachedBoard(cacheKey: string): Promise<TransitBoard | null> {
    const row = await this.database.getFirstAsync<TransitCacheRow>(
      'SELECT payload_json, fetched_at, provider, schema_version FROM transit_cache WHERE cache_key = ?',
      cacheKey,
    );
    if (row === null || row.provider !== 'digitransit' || row.schema_version !== 1) return null;
    const board = parseStoredTransitBoard(JSON.parse(row.payload_json) as unknown);
    if (board.fetchedAt !== row.fetched_at)
      throw new Error('Transit cache timestamp is inconsistent');
    return board;
  }

  public async replaceCachedBoard(cacheKey: string, board: TransitBoard): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO transit_cache (cache_key, payload_json, fetched_at, provider, schema_version)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET payload_json=excluded.payload_json,
         fetched_at=excluded.fetched_at, provider=excluded.provider,
         schema_version=excluded.schema_version`,
      cacheKey,
      JSON.stringify(board),
      board.fetchedAt,
      board.provider,
      board.schemaVersion,
    );
  }
}

function toTransitStop(row: TransitStopRow): TransitStop {
  let description: string | null = null;
  try {
    const metadata = JSON.parse(row.metadata_json) as unknown;
    if (metadata !== null && typeof metadata === 'object' && !Array.isArray(metadata)) {
      const value = (metadata as Record<string, unknown>).description;
      description = typeof value === 'string' ? value : null;
    }
  } catch {
    description = null;
  }
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description,
    latitude: row.latitude,
    longitude: row.longitude,
    platformCode: row.platform_hint,
    sortOrder: row.sort_order,
  };
}

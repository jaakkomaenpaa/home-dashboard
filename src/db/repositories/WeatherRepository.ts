import { DatabaseConnection } from '@/db/connection';
import { WeatherForecast } from '@/domain/weather/types';
import {
  normalizeWeatherLocation,
  parseStoredWeatherForecast,
} from '@/integrations/weather/normalization';

type WeatherCacheRow = {
  cache_key: string;
  location_json: string;
  payload_json: string;
  fetched_at: string;
  provider: string;
  schema_version: number;
};

export class WeatherRepository {
  public constructor(private readonly database: DatabaseConnection) {}

  public async get(cacheKey: string): Promise<WeatherForecast | null> {
    const row = await this.database.getFirstAsync<WeatherCacheRow>(
      'SELECT * FROM weather_cache WHERE cache_key = ?',
      cacheKey,
    );
    if (row === null) return null;
    if (row.provider !== 'open-meteo' || row.schema_version !== 1) return null;
    const forecast = parseStoredWeatherForecast(JSON.parse(row.payload_json) as unknown);
    normalizeWeatherLocation(JSON.parse(row.location_json) as unknown);
    if (forecast.fetchedAt !== row.fetched_at) {
      throw new Error('Weather cache timestamp is inconsistent');
    }
    return forecast;
  }

  public async replace(cacheKey: string, forecast: WeatherForecast): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO weather_cache
        (cache_key, location_json, payload_json, fetched_at, provider, schema_version)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         location_json=excluded.location_json,
         payload_json=excluded.payload_json,
         fetched_at=excluded.fetched_at,
         provider=excluded.provider,
         schema_version=excluded.schema_version`,
      cacheKey,
      JSON.stringify(forecast.location),
      JSON.stringify(forecast),
      forecast.fetchedAt,
      forecast.provider,
      forecast.schemaVersion,
    );
  }
}

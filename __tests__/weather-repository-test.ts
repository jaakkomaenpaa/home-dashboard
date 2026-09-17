import { migrateDatabase } from '@/db/migrations';
import { WeatherRepository } from '@/db/repositories/WeatherRepository';
import { normalizeOpenMeteoForecast } from '@/integrations/weather/normalization';
import { DEFAULT_WEATHER_LOCATION, getWeatherCacheKey } from '@/services/WeatherService';
import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';
import { openMeteoPayload } from '../test-support/weather';

describe('WeatherRepository', () => {
  it('replaces and validates normalized cached forecasts', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const repository = new WeatherRepository(database);
    const forecast = normalizeOpenMeteoForecast(
      openMeteoPayload(),
      DEFAULT_WEATHER_LOCATION,
      '2026-09-17T10:00:00.000Z',
    );
    const key = getWeatherCacheKey(DEFAULT_WEATHER_LOCATION);
    await repository.replace(key, forecast);
    await expect(repository.get(key)).resolves.toEqual(forecast);
    database.close();
  });
});

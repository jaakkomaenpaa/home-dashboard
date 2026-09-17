import { migrateDatabase } from '@/db/migrations';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { WeatherRepository } from '@/db/repositories/WeatherRepository';
import { OpenMeteoClient } from '@/integrations/weather/OpenMeteoClient';
import { normalizeOpenMeteoForecast } from '@/integrations/weather/normalization';
import {
  DEFAULT_WEATHER_LOCATION,
  getWeatherCacheKey,
  WEATHER_REFRESH_INTERVAL_MS,
  WeatherService,
} from '@/services/WeatherService';
import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';
import { openMeteoPayload } from '../test-support/weather';

describe('WeatherService', () => {
  it('returns last-known-good cache as stale when refresh fails', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const cache = new WeatherRepository(database);
    const cached = normalizeOpenMeteoForecast(
      openMeteoPayload(),
      DEFAULT_WEATHER_LOCATION,
      '2026-09-17T08:00:00.000Z',
    );
    await cache.replace(getWeatherCacheKey(DEFAULT_WEATHER_LOCATION), cached);
    const client = {
      fetchForecast: jest.fn().mockRejectedValue(new Error('Offline')),
      searchLocations: jest.fn(),
    } as unknown as OpenMeteoClient;
    const service = new WeatherService(
      new SettingsRepository(database),
      cache,
      client,
      () => new Date(Date.parse(cached.fetchedAt) + WEATHER_REFRESH_INTERVAL_MS),
    );
    await expect(service.load()).resolves.toMatchObject({
      forecast: cached,
      isStale: true,
      lastError: 'Offline',
    });
    database.close();
  });

  it('rekeys the cache and refreshes after a location change', async () => {
    const database = new TestDatabaseConnection();
    await migrateDatabase(database);
    const nextLocation = {
      ...DEFAULT_WEATHER_LOCATION,
      providerId: '658225',
      label: 'Helsinki, Finland',
      latitude: 60.16952,
      longitude: 24.93545,
    };
    const nextForecast = normalizeOpenMeteoForecast(
      openMeteoPayload(),
      nextLocation,
      '2026-09-17T10:00:00.000Z',
    );
    const client = {
      fetchForecast: jest.fn().mockResolvedValue(nextForecast),
      searchLocations: jest.fn(),
    } as unknown as OpenMeteoClient;
    const cache = new WeatherRepository(database);
    const service = new WeatherService(new SettingsRepository(database), cache, client);
    await expect(service.setLocation(nextLocation)).resolves.toMatchObject({ isStale: false });
    expect(client.fetchForecast).toHaveBeenCalledWith(nextLocation);
    await expect(cache.get(getWeatherCacheKey(nextLocation))).resolves.toEqual(nextForecast);
    await expect(cache.get(getWeatherCacheKey(DEFAULT_WEATHER_LOCATION))).resolves.toBeNull();
    database.close();
  });
});

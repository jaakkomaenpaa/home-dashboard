import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { WeatherRepository } from '@/db/repositories/WeatherRepository';
import { WeatherLocation, WeatherSnapshot } from '@/domain/weather/types';
import { OpenMeteoClient } from '@/integrations/weather/OpenMeteoClient';
import { normalizeWeatherLocation } from '@/integrations/weather/normalization';

export const WEATHER_REFRESH_INTERVAL_MS = 15 * 60 * 1000;
export const WEATHER_LOCATION_SETTING_KEY = 'weather.location';
export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  providerId: '634963',
  label: 'Tampere, Finland',
  latitude: 61.49911,
  longitude: 23.78712,
  timezone: 'Europe/Helsinki',
};

export class WeatherService {
  public constructor(
    private readonly settings: SettingsRepository,
    private readonly cache: WeatherRepository,
    private readonly client: OpenMeteoClient,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async getLocation(): Promise<WeatherLocation> {
    const setting = await this.settings.get(WEATHER_LOCATION_SETTING_KEY);
    return setting === null ? DEFAULT_WEATHER_LOCATION : normalizeWeatherLocation(setting.value);
  }

  public async searchLocations(query: string): Promise<WeatherLocation[]> {
    return this.client.searchLocations(query);
  }

  public async setLocation(location: WeatherLocation): Promise<WeatherSnapshot> {
    const normalizedLocation = normalizeWeatherLocation(location);
    await this.settings.set(WEATHER_LOCATION_SETTING_KEY, normalizedLocation);
    return this.load(true);
  }

  public async load(forceRefresh = false): Promise<WeatherSnapshot> {
    const location = await this.getLocation();
    const cacheKey = getWeatherCacheKey(location);
    const cachedForecast = await this.cache.get(cacheKey);
    const isCacheStale =
      cachedForecast === null ||
      this.getCurrentDate().getTime() - Date.parse(cachedForecast.fetchedAt) >=
        WEATHER_REFRESH_INTERVAL_MS;
    if (!forceRefresh && !isCacheStale && cachedForecast !== null) {
      return { forecast: cachedForecast, isStale: false, lastError: null };
    }
    try {
      const forecast = await this.client.fetchForecast(location);
      await this.cache.replace(cacheKey, forecast);
      return { forecast, isStale: false, lastError: null };
    } catch (error: unknown) {
      if (cachedForecast === null) throw error;
      return {
        forecast: cachedForecast,
        isStale: true,
        lastError: error instanceof Error ? error.message : 'Weather refresh failed',
      };
    }
  }
}

export function getWeatherCacheKey(location: WeatherLocation): string {
  return `open-meteo:${location.providerId}:${location.latitude.toFixed(5)}:${location.longitude.toFixed(5)}`;
}

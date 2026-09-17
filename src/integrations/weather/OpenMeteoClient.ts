import { WeatherForecast, WeatherLocation } from '@/domain/weather/types';

import { normalizeOpenMeteoForecast } from './normalization';

const forecastEndpoint = 'https://api.open-meteo.com/v1/forecast';
const geocodingEndpoint = 'https://geocoding-api.open-meteo.com/v1/search';

export class WeatherApiError extends Error {
  public constructor(
    message: string,
    public readonly isRetryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'WeatherApiError';
  }
}

export class OpenMeteoClient {
  public constructor(
    private readonly fetcher: typeof fetch = fetch,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async fetchForecast(location: WeatherLocation): Promise<WeatherForecast> {
    const parameters = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      timezone: location.timezone,
      wind_speed_unit: 'ms',
      forecast_days: '7',
      current: [
        'temperature_2m',
        'apparent_temperature',
        'relative_humidity_2m',
        'weather_code',
        'surface_pressure',
        'wind_speed_10m',
        'wind_direction_10m',
        'visibility',
      ].join(','),
      hourly: [
        'temperature_2m',
        'apparent_temperature',
        'precipitation_probability',
        'weather_code',
        'wind_speed_10m',
      ].join(','),
      daily: [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_probability_max',
        'sunrise',
        'sunset',
      ].join(','),
    });
    const payload = await this.request(`${forecastEndpoint}?${parameters.toString()}`);
    return normalizeOpenMeteoForecast(payload, location, this.getCurrentDate().toISOString());
  }

  public async searchLocations(query: string): Promise<WeatherLocation[]> {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) return [];
    const parameters = new URLSearchParams({
      name: normalizedQuery,
      count: '8',
      language: 'en',
      format: 'json',
    });
    const payload = await this.request(`${geocodingEndpoint}?${parameters.toString()}`);
    return normalizeGeocodingResults(payload);
  }

  private async request(url: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(url, { headers: { Accept: 'application/json' } });
    } catch {
      throw new WeatherApiError('Weather service is unreachable', true);
    }
    if (!response.ok) {
      throw new WeatherApiError(
        response.status === 429
          ? 'Weather service rate limit reached'
          : `Weather service returned HTTP ${response.status}`,
        response.status === 429 || response.status >= 500,
        response.status,
      );
    }
    return response.json() as Promise<unknown>;
  }
}

function normalizeGeocodingResults(payload: unknown): WeatherLocation[] {
  if (payload === null || Array.isArray(payload) || typeof payload !== 'object') {
    throw new WeatherApiError('Weather location response is invalid', false);
  }
  const results = (payload as Record<string, unknown>).results;
  if (results === undefined) return [];
  if (!Array.isArray(results))
    throw new WeatherApiError('Weather location results are invalid', false);
  return results.flatMap((item): WeatherLocation[] => {
    if (item === null || Array.isArray(item) || typeof item !== 'object') return [];
    const result = item as Record<string, unknown>;
    if (
      (typeof result.id !== 'number' && typeof result.id !== 'string') ||
      typeof result.name !== 'string' ||
      typeof result.latitude !== 'number' ||
      typeof result.longitude !== 'number' ||
      typeof result.timezone !== 'string'
    ) {
      return [];
    }
    const country = typeof result.country === 'string' ? result.country : result.country_code;
    const label = typeof country === 'string' ? `${result.name}, ${country}` : result.name;
    return [
      {
        providerId: String(result.id),
        label,
        latitude: result.latitude,
        longitude: result.longitude,
        timezone: result.timezone,
      },
    ];
  });
}

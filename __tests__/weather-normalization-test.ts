import { normalizeOpenMeteoForecast } from '@/integrations/weather/normalization';
import { DEFAULT_WEATHER_LOCATION } from '@/services/WeatherService';
import { openMeteoPayload } from '../test-support/weather';

describe('Open-Meteo normalization', () => {
  it('normalizes current, hourly, and daily values', () => {
    const forecast = normalizeOpenMeteoForecast(
      openMeteoPayload(),
      DEFAULT_WEATHER_LOCATION,
      '2026-09-17T09:00:00.000Z',
    );
    expect(forecast.current).toMatchObject({
      condition: 'Light rain',
      temperatureCelsius: 12.4,
      precipitationProbabilityPercent: 70,
      windSpeedMetersPerSecond: 4.2,
    });
    expect(forecast.hourly[1]).toMatchObject({
      condition: 'Overcast',
      apparentTemperatureCelsius: null,
      precipitationProbabilityPercent: null,
    });
    expect(forecast.daily[0]).toMatchObject({
      minimumTemperatureCelsius: 7,
      maximumTemperatureCelsius: 13,
      sunrise: '2026-09-17T06:51',
      sunset: '2026-09-17T19:35',
    });
  });

  it('accepts missing optional provider fields', () => {
    const payload = openMeteoPayload();
    delete (payload.current as Record<string, unknown>).visibility;
    delete (payload.hourly as Record<string, unknown>).precipitation_probability;
    const forecast = normalizeOpenMeteoForecast(
      payload,
      DEFAULT_WEATHER_LOCATION,
      '2026-09-17T09:00:00.000Z',
    );
    expect(forecast.current.visibilityMeters).toBeNull();
    expect(forecast.hourly[0]?.precipitationProbabilityPercent).toBeNull();
  });

  it('rejects an incomplete required timeseries', () => {
    const payload = openMeteoPayload();
    payload.hourly.temperature_2m = [];
    expect(() =>
      normalizeOpenMeteoForecast(payload, DEFAULT_WEATHER_LOCATION, '2026-09-17T09:00:00.000Z'),
    ).toThrow(/hourly temperature is missing/i);
  });
});

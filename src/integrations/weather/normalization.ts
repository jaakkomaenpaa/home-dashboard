import {
  DailyWeather,
  HourlyWeather,
  WeatherForecast,
  WeatherLocation,
} from '@/domain/weather/types';

import { describeWeatherCode } from './weatherCodes';

export function normalizeOpenMeteoForecast(
  payload: unknown,
  location: WeatherLocation,
  fetchedAt: string,
): WeatherForecast {
  const root = asObject(payload, 'forecast');
  const current = asObject(root.current, 'current weather');
  const hourly = asObject(root.hourly, 'hourly forecast');
  const daily = asObject(root.daily, 'daily forecast');
  const hourlyTimes = stringArray(hourly.time, 'hourly times');
  const hourlyCodes = numberArray(hourly.weather_code, 'hourly weather codes');
  const hourlyTemperatures = numberArray(hourly.temperature_2m, 'hourly temperatures');
  const currentTime = requiredString(current.time, 'current time');
  const matchingHourlyIndex = hourlyTimes.indexOf(currentTime.slice(0, 13) + ':00');

  return {
    provider: 'open-meteo',
    schemaVersion: 1,
    location,
    fetchedAt: requiredIsoDate(fetchedAt, 'fetch time'),
    current: {
      time: requiredString(current.time, 'current time'),
      temperatureCelsius: requiredNumber(current.temperature_2m, 'current temperature'),
      apparentTemperatureCelsius: optionalNumber(current.apparent_temperature),
      conditionCode: requiredNumber(current.weather_code, 'current weather code'),
      condition: describeWeatherCode(requiredNumber(current.weather_code, 'current weather code')),
      precipitationProbabilityPercent:
        matchingHourlyIndex === -1
          ? null
          : optionalNumberAt(hourly.precipitation_probability, matchingHourlyIndex),
      relativeHumidityPercent: optionalNumber(current.relative_humidity_2m),
      windSpeedMetersPerSecond: optionalNumber(current.wind_speed_10m),
      windDirectionDegrees: optionalNumber(current.wind_direction_10m),
      pressureHectopascals: optionalNumber(current.surface_pressure),
      visibilityMeters: optionalNumber(current.visibility),
    },
    hourly: hourlyTimes.map((time, index): HourlyWeather => {
      const code = requiredArrayNumber(hourlyCodes, index, 'hourly weather code');
      return {
        time,
        temperatureCelsius: requiredArrayNumber(hourlyTemperatures, index, 'hourly temperature'),
        apparentTemperatureCelsius: optionalNumberAt(hourly.apparent_temperature, index),
        conditionCode: code,
        condition: describeWeatherCode(code),
        precipitationProbabilityPercent: optionalNumberAt(hourly.precipitation_probability, index),
        windSpeedMetersPerSecond: optionalNumberAt(hourly.wind_speed_10m, index),
      };
    }),
    daily: normalizeDaily(daily),
  };
}

export function parseStoredWeatherForecast(payload: unknown): WeatherForecast {
  const root = asObject(payload, 'stored weather forecast');
  if (root.provider !== 'open-meteo' || root.schemaVersion !== 1) {
    throw new Error('Stored weather forecast schema is unsupported');
  }
  const location = normalizeWeatherLocation(root.location);
  const current = asObject(root.current, 'stored current weather');
  const hourly = array(root.hourly, 'stored hourly forecast');
  const daily = array(root.daily, 'stored daily forecast');
  return {
    provider: 'open-meteo',
    schemaVersion: 1,
    location,
    fetchedAt: requiredIsoDate(root.fetchedAt, 'stored fetch time'),
    current: {
      time: requiredString(current.time, 'stored current time'),
      temperatureCelsius: requiredNumber(current.temperatureCelsius, 'stored current temperature'),
      apparentTemperatureCelsius: optionalNumber(current.apparentTemperatureCelsius),
      conditionCode: requiredNumber(current.conditionCode, 'stored current weather code'),
      condition: requiredString(current.condition, 'stored current condition'),
      precipitationProbabilityPercent: optionalNumber(current.precipitationProbabilityPercent),
      relativeHumidityPercent: optionalNumber(current.relativeHumidityPercent),
      windSpeedMetersPerSecond: optionalNumber(current.windSpeedMetersPerSecond),
      windDirectionDegrees: optionalNumber(current.windDirectionDegrees),
      pressureHectopascals: optionalNumber(current.pressureHectopascals),
      visibilityMeters: optionalNumber(current.visibilityMeters),
    },
    hourly: hourly.map(parseStoredHourly),
    daily: daily.map(parseStoredDaily),
  };
}

export function normalizeWeatherLocation(payload: unknown): WeatherLocation {
  const location = asObject(payload, 'weather location');
  const latitude = requiredNumber(location.latitude, 'location latitude');
  const longitude = requiredNumber(location.longitude, 'location longitude');
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error('Weather location coordinates are invalid');
  }
  return {
    providerId: requiredString(location.providerId, 'location provider ID'),
    label: requiredString(location.label, 'location label'),
    latitude,
    longitude,
    timezone: requiredString(location.timezone, 'location timezone'),
  };
}

function normalizeDaily(daily: Record<string, unknown>): DailyWeather[] {
  const dates = stringArray(daily.time, 'daily dates');
  const codes = numberArray(daily.weather_code, 'daily weather codes');
  const minimums = numberArray(daily.temperature_2m_min, 'daily minimum temperatures');
  const maximums = numberArray(daily.temperature_2m_max, 'daily maximum temperatures');
  return dates.map((date, index) => {
    const code = requiredArrayNumber(codes, index, 'daily weather code');
    return {
      date,
      minimumTemperatureCelsius: requiredArrayNumber(minimums, index, 'daily minimum'),
      maximumTemperatureCelsius: requiredArrayNumber(maximums, index, 'daily maximum'),
      conditionCode: code,
      condition: describeWeatherCode(code),
      precipitationProbabilityPercent: optionalNumberAt(daily.precipitation_probability_max, index),
      sunrise: optionalStringAt(daily.sunrise, index),
      sunset: optionalStringAt(daily.sunset, index),
    };
  });
}

function parseStoredHourly(payload: unknown, index: number): HourlyWeather {
  const item = asObject(payload, `stored hourly forecast ${index}`);
  return {
    time: requiredString(item.time, 'stored hourly time'),
    temperatureCelsius: requiredNumber(item.temperatureCelsius, 'stored hourly temperature'),
    apparentTemperatureCelsius: optionalNumber(item.apparentTemperatureCelsius),
    conditionCode: requiredNumber(item.conditionCode, 'stored hourly weather code'),
    condition: requiredString(item.condition, 'stored hourly condition'),
    precipitationProbabilityPercent: optionalNumber(item.precipitationProbabilityPercent),
    windSpeedMetersPerSecond: optionalNumber(item.windSpeedMetersPerSecond),
  };
}

function parseStoredDaily(payload: unknown, index: number): DailyWeather {
  const item = asObject(payload, `stored daily forecast ${index}`);
  return {
    date: requiredString(item.date, 'stored daily date'),
    minimumTemperatureCelsius: requiredNumber(
      item.minimumTemperatureCelsius,
      'stored daily minimum',
    ),
    maximumTemperatureCelsius: requiredNumber(
      item.maximumTemperatureCelsius,
      'stored daily maximum',
    ),
    conditionCode: requiredNumber(item.conditionCode, 'stored daily weather code'),
    condition: requiredString(item.condition, 'stored daily condition'),
    precipitationProbabilityPercent: optionalNumber(item.precipitationProbabilityPercent),
    sunrise: optionalString(item.sunrise),
    sunset: optionalString(item.sunset),
  };
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || Array.isArray(value) || typeof value !== 'object') {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}
function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value;
}
function stringArray(value: unknown, label: string): string[] {
  const values = array(value, label);
  if (!values.every((item): item is string => typeof item === 'string')) {
    throw new Error(`${label} must contain strings`);
  }
  return values;
}
function numberArray(value: unknown, label: string): number[] {
  const values = array(value, label);
  if (!values.every((item): item is number => typeof item === 'number' && Number.isFinite(item))) {
    throw new Error(`${label} must contain numbers`);
  }
  return values;
}
function requiredArrayNumber(values: number[], index: number, label: string): number {
  const value = values[index];
  if (value === undefined) throw new Error(`${label} is missing`);
  return value;
}
function requiredString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`${label} is invalid`);
  return value;
}
function requiredIsoDate(value: unknown, label: string): string {
  const text = requiredString(value, label);
  if (Number.isNaN(Date.parse(text))) throw new Error(`${label} is invalid`);
  return text;
}
function requiredNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${label} is invalid`);
  return value;
}
function optionalNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
function optionalNumberAt(value: unknown, index: number): number | null {
  if (!Array.isArray(value)) return null;
  return optionalNumber(value[index]);
}
function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
function optionalStringAt(value: unknown, index: number): string | null {
  if (!Array.isArray(value)) return null;
  return optionalString(value[index]);
}

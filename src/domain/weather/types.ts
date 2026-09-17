export type WeatherLocation = {
  providerId: string;
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
};

export type CurrentWeather = {
  time: string;
  temperatureCelsius: number;
  apparentTemperatureCelsius: number | null;
  conditionCode: number;
  condition: string;
  precipitationProbabilityPercent: number | null;
  relativeHumidityPercent: number | null;
  windSpeedMetersPerSecond: number | null;
  windDirectionDegrees: number | null;
  pressureHectopascals: number | null;
  visibilityMeters: number | null;
};

export type HourlyWeather = {
  time: string;
  temperatureCelsius: number;
  apparentTemperatureCelsius: number | null;
  conditionCode: number;
  condition: string;
  precipitationProbabilityPercent: number | null;
  windSpeedMetersPerSecond: number | null;
};

export type DailyWeather = {
  date: string;
  minimumTemperatureCelsius: number;
  maximumTemperatureCelsius: number;
  conditionCode: number;
  condition: string;
  precipitationProbabilityPercent: number | null;
  sunrise: string | null;
  sunset: string | null;
};

export type WeatherForecast = {
  provider: 'open-meteo';
  schemaVersion: 1;
  location: WeatherLocation;
  fetchedAt: string;
  current: CurrentWeather;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
};

export type WeatherSnapshot = {
  forecast: WeatherForecast;
  isStale: boolean;
  lastError: string | null;
};

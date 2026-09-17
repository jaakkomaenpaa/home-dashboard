export function openMeteoPayload() {
  return {
    current: {
      time: '2026-09-17T12:00',
      temperature_2m: 12.4,
      apparent_temperature: 10.8,
      relative_humidity_2m: 81,
      weather_code: 61,
      surface_pressure: 1004,
      wind_speed_10m: 4.2,
      wind_direction_10m: 215,
      visibility: 9200,
    },
    hourly: {
      time: ['2026-09-17T12:00', '2026-09-17T13:00'],
      temperature_2m: [12.4, 12.8],
      apparent_temperature: [10.8, null],
      precipitation_probability: [70, null],
      weather_code: [61, 3],
      wind_speed_10m: [4.2, 3.8],
    },
    daily: {
      time: ['2026-09-17'],
      weather_code: [61],
      temperature_2m_min: [7],
      temperature_2m_max: [13],
      precipitation_probability_max: [75],
      sunrise: ['2026-09-17T06:51'],
      sunset: ['2026-09-17T19:35'],
    },
  };
}

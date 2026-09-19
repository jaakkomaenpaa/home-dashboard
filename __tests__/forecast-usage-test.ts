import { parseForecastUsage, summarizeForecastUsage } from '@/features/weather/forecastUsage';

describe('forecast usage tracking', () => {
  it('counts requests in the current UTC hour and day', () => {
    const now = new Date('2026-09-19T12:45:00.000Z');
    const usage = summarizeForecastUsage(
      [
        new Date('2026-09-19T12:05:00.000Z'),
        new Date('2026-09-19T11:55:00.000Z'),
        new Date('2026-09-18T23:55:00.000Z'),
      ],
      now,
    );

    expect(usage.hourlyUsed).toBe(1);
    expect(usage.dailyUsed).toBe(2);
    expect(usage.hourlyRemaining).toBe(24);
    expect(usage.dailyRemaining).toBe(498);
    expect(usage.hourlyResetAt.toISOString()).toBe('2026-09-19T13:00:00.000Z');
  });

  it('ignores malformed persisted values', () => {
    expect(parseForecastUsage(['2026-09-19T12:00:00.000Z', 'invalid', 12])).toEqual([
      new Date('2026-09-19T12:00:00.000Z'),
    ]);
    expect(parseForecastUsage(null)).toEqual([]);
  });
});

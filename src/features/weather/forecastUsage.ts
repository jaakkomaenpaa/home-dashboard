export const TOMORROW_IO_HOURLY_LIMIT = 25;
export const TOMORROW_IO_DAILY_LIMIT = 500;

export type ForecastUsage = {
  hourlyUsed: number;
  dailyUsed: number;
  hourlyRemaining: number;
  dailyRemaining: number;
  hourlyResetAt: Date;
};

export function summarizeForecastUsage(timestamps: Date[], now = new Date()): ForecastUsage {
  const hourStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
  );
  const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const validTimes = timestamps.map((value) => value.getTime()).filter(Number.isFinite);
  const hourlyUsed = validTimes.filter(
    (value) => value >= hourStart && value <= now.getTime(),
  ).length;
  const dailyUsed = validTimes.filter(
    (value) => value >= dayStart && value <= now.getTime(),
  ).length;
  return {
    hourlyUsed,
    dailyUsed,
    hourlyRemaining: Math.max(0, TOMORROW_IO_HOURLY_LIMIT - hourlyUsed),
    dailyRemaining: Math.max(0, TOMORROW_IO_DAILY_LIMIT - dailyUsed),
    hourlyResetAt: new Date(hourStart + 60 * 60 * 1000),
  };
}

export function parseForecastUsage(value: unknown): Date[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => new Date(item))
    .filter((item) => Number.isFinite(item.getTime()));
}

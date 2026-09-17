export const DEFAULT_MAX_POLL_DELAY_MS = 60 * 60 * 1000;

export function getPollingDelay(
  baseDelayMs: number,
  consecutiveFailures: number,
  maxDelayMs = DEFAULT_MAX_POLL_DELAY_MS,
): number {
  if (!Number.isFinite(baseDelayMs) || baseDelayMs <= 0) {
    throw new Error('Polling base delay must be positive');
  }
  if (!Number.isInteger(consecutiveFailures) || consecutiveFailures < 0) {
    throw new Error('Polling failure count must be a non-negative integer');
  }
  if (!Number.isFinite(maxDelayMs) || maxDelayMs < baseDelayMs) {
    throw new Error('Polling maximum delay must be at least the base delay');
  }

  return Math.min(baseDelayMs * 2 ** Math.min(consecutiveFailures, 10), maxDelayMs);
}

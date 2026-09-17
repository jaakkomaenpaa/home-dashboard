import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getPollingDelay } from './polling';

export function useLifecyclePolling(
  task: () => Promise<boolean>,
  baseDelayMs: number,
  maxDelayMs = baseDelayMs * 4,
): void {
  useEffect(() => {
    let isActive = AppState.currentState === 'active';
    let isDisposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;

    const clearTimer = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    const schedule = (delayMs: number) => {
      clearTimer();
      if (isActive && !isDisposed) timer = setTimeout(() => void run(), delayMs);
    };
    const run = async () => {
      if (!isActive || isDisposed) return;
      const succeeded = await task().catch(() => false);
      if (isDisposed || !isActive) return;
      failures = succeeded ? 0 : failures + 1;
      schedule(getPollingDelay(baseDelayMs, failures, maxDelayMs));
    };

    if (isActive) void run();
    const subscription = AppState.addEventListener('change', (state) => {
      const nextIsActive = state === 'active';
      if (nextIsActive === isActive) return;
      isActive = nextIsActive;
      clearTimer();
      if (isActive) {
        failures = 0;
        void run();
      }
    });

    return () => {
      isDisposed = true;
      clearTimer();
      subscription.remove();
    };
  }, [baseDelayMs, maxDelayMs, task]);
}

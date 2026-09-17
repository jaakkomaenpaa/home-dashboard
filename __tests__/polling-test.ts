import { getPollingDelay } from '@/utils/polling';

describe('polling backoff', () => {
  it('uses the base interval after a successful request', () => {
    expect(getPollingDelay(1_000, 0, 8_000)).toBe(1_000);
  });

  it('backs off exponentially and caps the delay', () => {
    expect(getPollingDelay(1_000, 1, 8_000)).toBe(2_000);
    expect(getPollingDelay(1_000, 3, 8_000)).toBe(8_000);
    expect(getPollingDelay(1_000, 20, 8_000)).toBe(8_000);
  });

  it('rejects invalid polling configuration', () => {
    expect(() => getPollingDelay(0, 0)).toThrow('base delay');
    expect(() => getPollingDelay(1_000, -1)).toThrow('failure count');
    expect(() => getPollingDelay(1_000, 0, 500)).toThrow('maximum delay');
  });
});

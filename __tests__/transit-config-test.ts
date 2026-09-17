import { normalizeDigitransitApiKey } from '@/integrations/transit/config';

describe('Digitransit environment configuration', () => {
  it('normalizes a configured key', () => {
    expect(normalizeDigitransitApiKey(' subscription-key ')).toBe('subscription-key');
  });

  it.each([undefined, '', '   '])('treats %p as unconfigured', (value) => {
    expect(normalizeDigitransitApiKey(value)).toBeNull();
  });
});

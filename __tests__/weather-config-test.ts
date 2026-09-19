import { normalizeTomorrowIoApiKey } from '@/integrations/weather/config';

describe('Tomorrow.io environment configuration', () => {
  it('normalizes a configured key', () => {
    expect(normalizeTomorrowIoApiKey(' forecast-key ')).toBe('forecast-key');
  });

  it.each([undefined, '', '   '])('treats %p as unconfigured', (value) => {
    expect(normalizeTomorrowIoApiKey(value)).toBeNull();
  });
});

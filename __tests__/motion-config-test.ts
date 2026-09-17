import { normalizeMotionSharedSecret } from '@/integrations/motion/config';

describe('motion environment configuration', () => {
  it('normalizes a configured secret', () => {
    expect(normalizeMotionSharedSecret(' shared-secret ')).toBe('shared-secret');
  });

  it.each([undefined, '', '   '])('treats %p as unconfigured', (value) => {
    expect(normalizeMotionSharedSecret(value)).toBeNull();
  });
});

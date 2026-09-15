let sequence = 0;

export function createEntityId(prefix: string): string {
  sequence = (sequence + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}_${sequence.toString(36)}`;
}

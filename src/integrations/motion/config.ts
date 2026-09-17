export const MOTION_SHARED_SECRET = normalizeMotionSharedSecret(
  process.env.EXPO_PUBLIC_MOTION_SHARED_SECRET,
);

export function normalizeMotionSharedSecret(value: string | undefined): string | null {
  const normalizedValue = value?.trim();
  return normalizedValue === undefined || normalizedValue === '' ? null : normalizedValue;
}

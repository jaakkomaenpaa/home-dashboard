export const DIGITRANSIT_API_KEY = normalizeDigitransitApiKey(
  process.env.EXPO_PUBLIC_DIGITRANSIT_API_KEY,
);

export function normalizeDigitransitApiKey(value: string | undefined): string | null {
  const normalizedValue = value?.trim();
  return normalizedValue === undefined || normalizedValue === '' ? null : normalizedValue;
}

export const TOMORROW_IO_API_KEY = normalizeTomorrowIoApiKey(
  process.env.EXPO_PUBLIC_TOMORROW_IO_API_KEY,
);

export function normalizeTomorrowIoApiKey(value: string | undefined): string | null {
  const normalizedValue = value?.trim();
  return normalizedValue === undefined || normalizedValue === '' ? null : normalizedValue;
}

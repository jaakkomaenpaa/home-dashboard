export type JsonPrimitive = string | number | boolean | null;
export type JsonValue =
  JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export function parseStoredJson(value: string, context: string): JsonValue {
  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(value) as unknown;
  } catch {
    throw new Error(`Stored JSON is invalid for ${context}`);
  }

  if (!isJsonValue(parsedValue)) {
    throw new Error(`Stored value is not valid JSON for ${context}`);
  }

  return parsedValue;
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    ['string', 'number', 'boolean'].includes(typeof value)
  ) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }

  if (typeof value === 'object') {
    return Object.values(value).every(isJsonValue);
  }

  return false;
}

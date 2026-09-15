import { WizDeviceState, WizStateUpdate } from './types';

type WizRequest = {
  id: number;
  method: 'getPilot' | 'setPilot';
  params: Record<string, boolean | number>;
};

export function createGetPilotRequest(id: number): string {
  return serializeRequest({ id, method: 'getPilot', params: {} });
}

export function createSetPilotRequest(
  id: number,
  update: WizStateUpdate,
): string {
  const params: Record<string, boolean | number> = {};

  if (update.isOn !== undefined) params.state = update.isOn;
  if (update.brightness !== undefined)
    params.dimming = validateRange(update.brightness, 1, 100, 'brightness');
  if (update.colorTemperature !== undefined) {
    params.temp = validateRange(
      update.colorTemperature,
      1_000,
      10_000,
      'color temperature',
    );
  }
  if (update.color !== undefined) {
    params.r = validateRange(update.color.red, 0, 255, 'red');
    params.g = validateRange(update.color.green, 0, 255, 'green');
    params.b = validateRange(update.color.blue, 0, 255, 'blue');
  }
  if (update.sceneId !== undefined)
    params.sceneId = validateRange(update.sceneId, 0, 255, 'scene ID');
  if (Object.keys(params).length === 0)
    throw new Error('WiZ state update must contain at least one field');

  return serializeRequest({ id, method: 'setPilot', params });
}

export function parseWizStateResponse(response: string): WizDeviceState {
  const payload = parseObject(response, 'WiZ response');
  const result = payload.result;
  if (!isRecord(result))
    throw new Error('WiZ response is missing a result object');

  return {
    isOn: readBoolean(result, 'state'),
    brightness: readOptionalNumber(result, 'dimming'),
    colorTemperature: readOptionalNumber(result, 'temp'),
    color: readColor(result),
    sceneId: readOptionalNumber(result, 'sceneId'),
    signalStrength: readOptionalNumber(result, 'rssi'),
  };
}

export function parseWizAcknowledgement(response: string): boolean {
  const payload = parseObject(response, 'WiZ response');
  const result = payload.result;
  return isRecord(result) && result.success === true;
}

function serializeRequest(request: WizRequest): string {
  if (!Number.isSafeInteger(request.id) || request.id < 1)
    throw new Error('WiZ request ID must be a positive integer');
  return JSON.stringify(request);
}

function validateRange(
  value: number,
  minimum: number,
  maximum: number,
  name: string,
): number {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(
      `WiZ ${name} must be an integer between ${minimum} and ${maximum}`,
    );
  }
  return value;
}

function parseObject(value: string, name: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    throw new Error(`${name} is not valid JSON`);
  }
  if (!isRecord(parsed)) throw new Error(`${name} must be an object`);
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readBoolean(record: Record<string, unknown>, key: string): boolean {
  if (typeof record[key] !== 'boolean')
    throw new Error(`WiZ response field ${key} must be boolean`);
  return record[key];
}

function readOptionalNumber(
  record: Record<string, unknown>,
  key: string,
): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`WiZ response field ${key} must be numeric`);
  return value;
}

function readColor(record: Record<string, unknown>) {
  const red = readOptionalNumber(record, 'r');
  const green = readOptionalNumber(record, 'g');
  const blue = readOptionalNumber(record, 'b');
  if (red === null || green === null || blue === null) return null;
  return { red, green, blue };
}

import { TransitAlert, TransitBoard, TransitDeparture, TransitStop } from '@/domain/transit/types';

export function normalizeStopSearch(payload: unknown): TransitStop[] {
  const data = graphQlData(payload);
  const stops = arrayField(data, 'stops');
  return stops.flatMap((item, index) => {
    const stop = objectOrNull(item);
    if (stop === null) return [];
    const id = stringField(stop, 'gtfsId');
    const name = stringField(stop, 'name');
    const latitude = numberField(stop, 'lat');
    const longitude = numberField(stop, 'lon');
    if (id === null || name === null || latitude === null || longitude === null) return [];
    return [
      {
        id,
        name,
        code: stringField(stop, 'code'),
        description: stringField(stop, 'desc'),
        latitude,
        longitude,
        platformCode: stringField(stop, 'platformCode'),
        sortOrder: index,
      },
    ];
  });
}

export function normalizeDepartures(
  payload: unknown,
  selectedStops: TransitStop[],
  fetchedAt: string,
): TransitBoard {
  const data = graphQlData(payload);
  const departures: TransitDeparture[] = [];
  selectedStops.forEach((configuredStop, stopIndex) => {
    const stop = objectOrNull(data[`stop${stopIndex}`]);
    if (stop === null) return;
    const stopId = stringField(stop, 'gtfsId') ?? configuredStop.id;
    const stopName = stringField(stop, 'name') ?? configuredStop.name;
    const stopCode = stringField(stop, 'code') ?? configuredStop.code;
    for (const rawTime of arrayField(stop, 'stoptimesWithoutPatterns')) {
      const stopTime = objectOrNull(rawTime);
      if (stopTime === null) continue;
      const serviceDay = numberField(stopTime, 'serviceDay');
      const scheduledSeconds = numberField(stopTime, 'scheduledDeparture');
      const route = objectOrNull(objectOrNull(stopTime.trip)?.route);
      if (serviceDay === null || scheduledSeconds === null || route === null) continue;
      const scheduledDeparture = secondsToIso(serviceDay, scheduledSeconds);
      const realtimeSeconds = numberField(stopTime, 'realtimeDeparture');
      const tripId = stringField(objectOrNull(stopTime.trip), 'gtfsId');
      departures.push({
        id: `${tripId ?? stringField(route, 'gtfsId') ?? 'departure'}:${stopId}:${scheduledDeparture}`,
        tripId,
        routeId: stringField(route, 'gtfsId'),
        routeShortName: stringField(route, 'shortName') ?? '?',
        headsign: stringField(stopTime, 'headsign') ?? 'Unknown destination',
        stopId,
        stopName,
        stopCode,
        platformCode:
          stringField(objectOrNull(stopTime.stop), 'platformCode') ?? configuredStop.platformCode,
        scheduledDeparture,
        realtimeDeparture:
          realtimeSeconds === null ? null : secondsToIso(serviceDay, realtimeSeconds),
        delaySeconds: numberField(stopTime, 'departureDelay'),
        isRealtime: booleanField(stopTime, 'realtime') ?? false,
        isCancelled: stringField(stopTime, 'realtimeState') === 'CANCELED',
      });
    }
  });
  return {
    provider: 'digitransit',
    schemaVersion: 1,
    departures: sortDepartures(departures),
    alerts: normalizeAlerts(data.alerts),
    fetchedAt,
  };
}

export function sortDepartures(departures: TransitDeparture[]): TransitDeparture[] {
  return [...departures].sort((left, right) =>
    effectiveDeparture(left).localeCompare(effectiveDeparture(right)),
  );
}

export function effectiveDeparture(departure: TransitDeparture): string {
  return departure.realtimeDeparture ?? departure.scheduledDeparture;
}

export function parseStoredTransitBoard(payload: unknown): TransitBoard {
  const board = objectOrNull(payload);
  if (
    board === null ||
    board.provider !== 'digitransit' ||
    board.schemaVersion !== 1 ||
    typeof board.fetchedAt !== 'string' ||
    !Array.isArray(board.departures) ||
    !Array.isArray(board.alerts)
  ) {
    throw new Error('Stored transit cache is invalid');
  }
  return board as TransitBoard;
}

function normalizeAlerts(value: unknown): TransitAlert[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const alert = objectOrNull(item);
    if (alert === null) return [];
    const header = stringField(alert, 'alertHeaderText');
    const description = stringField(alert, 'alertDescriptionText');
    if (header === null && description === null) return [];
    const entities = Array.isArray(alert.entities) ? alert.entities : [];
    const routeIds: string[] = [];
    const stopIds: string[] = [];
    for (const itemEntity of entities) {
      const entity = objectOrNull(itemEntity);
      const id = stringField(entity, 'gtfsId');
      if (entity?.__typename === 'Route' && id !== null) routeIds.push(id);
      if (entity?.__typename === 'Stop' && id !== null) stopIds.push(id);
    }
    const severityValue = stringField(alert, 'alertSeverityLevel')?.toLowerCase();
    const severity =
      severityValue === 'info' || severityValue === 'warning' || severityValue === 'severe'
        ? severityValue
        : 'unknown';
    return [
      {
        id: `${header ?? description}:${index}`,
        header: header ?? 'Service notice',
        description: description ?? '',
        severity,
        url: stringField(alert, 'alertUrl'),
        routeIds,
        stopIds,
      },
    ];
  });
}

function secondsToIso(serviceDay: number, seconds: number): string {
  return new Date((serviceDay + seconds) * 1000).toISOString();
}

function graphQlData(payload: unknown): Record<string, unknown> {
  const response = objectOrNull(payload);
  if (response === null) throw new Error('Digitransit response is invalid');
  if (Array.isArray(response.errors) && response.errors.length > 0) {
    const firstError = objectOrNull(response.errors[0]);
    throw new Error(stringField(firstError, 'message') ?? 'Digitransit GraphQL query failed');
  }
  const data = objectOrNull(response.data);
  if (data === null) throw new Error('Digitransit response has no data');
  return data;
}

function objectOrNull(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function arrayField(object: Record<string, unknown>, key: string): unknown[] {
  const value = object[key];
  return Array.isArray(value) ? value : [];
}

function stringField(object: Record<string, unknown> | null, key: string): string | null {
  const value = object?.[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function numberField(object: Record<string, unknown> | null, key: string): number | null {
  const value = object?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function booleanField(object: Record<string, unknown>, key: string): boolean | null {
  const value = object[key];
  return typeof value === 'boolean' ? value : null;
}

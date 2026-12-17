import {
  JourneyItinerary,
  JourneyLeg,
  TransitBoard,
  TransitRouteShape,
  TransitStop,
} from '@/domain/transit/types';

import { normalizeDepartures, normalizeStopSearch } from './normalization';

const routingEndpoint = 'https://api.digitransit.fi/routing/v2/waltti/gtfs/v1';

export class TransitApiError extends Error {
  public constructor(
    message: string,
    public readonly isRetryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'TransitApiError';
  }
}

export class DigitransitClient {
  public constructor(
    private readonly fetcher: typeof fetch = fetch,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async searchStops(query: string, apiKey: string): Promise<TransitStop[]> {
    const searchTerm = query.trim();
    if (searchTerm.length < 2) return [];
    const payload = await this.request(
      `query StopSearch($name: String!) {
        stops(name: $name) { gtfsId name code desc lat lon platformCode }
      }`,
      { name: searchTerm },
      apiKey,
    );
    return normalizeStopSearch(payload)
      .filter((stop) => stop.id.toLowerCase().startsWith('tampere:'))
      .slice(0, 20);
  }

  public async fetchBoard(stops: TransitStop[], apiKey: string): Promise<TransitBoard> {
    if (stops.length === 0) {
      return {
        provider: 'digitransit',
        schemaVersion: 1,
        departures: [],
        alerts: [],
        fetchedAt: this.getCurrentDate().toISOString(),
      };
    }
    const variableDeclarations = stops.map((_, index) => `$stop${index}: String!`).join(', ');
    const stopQueries = stops
      .map(
        (_, index) => `stop${index}: stop(id: $stop${index}) {
          gtfsId name code
          stoptimesWithoutPatterns(numberOfDepartures: 20) {
            serviceDay scheduledDeparture realtimeDeparture departureDelay realtime realtimeState
            headsign stop { platformCode }
            trip { gtfsId route { gtfsId shortName } }
          }
        }`,
      )
      .join('\n');
    const variables = Object.fromEntries(stops.map((stop, index) => [`stop${index}`, stop.id]));
    const payload = await this.request(
      `query Departures(${variableDeclarations}) {
        ${stopQueries}
        alerts(feeds: ["tampere"]) {
          alertHeaderText alertDescriptionText alertSeverityLevel alertUrl
          entities { __typename ... on Route { gtfsId } ... on Stop { gtfsId } }
        }
      }`,
      variables,
      apiKey,
    );
    return normalizeDepartures(payload, stops, this.getCurrentDate().toISOString());
  }

  public async planJourney(
    origin: TransitStop,
    destination: TransitStop,
    apiKey: string,
  ): Promise<JourneyItinerary[]> {
    const payload = await this.request(
      `query JourneyPlan {
        planConnection(
          origin: {location: {coordinate: {latitude: ${origin.latitude}, longitude: ${origin.longitude}}}, label: ${JSON.stringify(origin.name)}}
          destination: {location: {coordinate: {latitude: ${destination.latitude}, longitude: ${destination.longitude}}}, label: ${JSON.stringify(destination.name)}}
          first: 3
        ) {
          edges { node {
            start end duration walkDistance
            legs {
              mode distance
              start { scheduledTime }
              end { scheduledTime }
              from { name }
              to { name }
              trip { routeShortName tripHeadsign }
            }
          } }
        }
      }`,
      {},
      apiKey,
    );
    return normalizeJourneys(payload);
  }

  public async fetchTripRoute(tripId: string, apiKey: string): Promise<TransitRouteShape> {
    const payload = await this.request(
      `query TripRoute($id: String!) {
        trip(id: $id) {
          geometry
          stops { gtfsId name code lat lon }
        }
      }`,
      { id: tripId },
      apiKey,
    );
    return normalizeTripRoute(payload, tripId);
  }

  private async request(
    query: string,
    variables: Record<string, unknown>,
    apiKey: string,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(routingEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'en',
          'Content-Type': 'application/json',
          'digitransit-subscription-key': apiKey,
        },
        body: JSON.stringify({ query, variables }),
      });
    } catch {
      throw new TransitApiError('Digitransit is unreachable', true);
    }
    if (!response.ok) {
      const isAuthenticationFailure = response.status === 401 || response.status === 403;
      throw new TransitApiError(
        isAuthenticationFailure
          ? 'Digitransit API key was rejected'
          : `Digitransit returned HTTP ${response.status}`,
        response.status === 429 || response.status >= 500,
        response.status,
      );
    }
    const payload = (await response.json()) as unknown;
    const errors = asRecord(payload)?.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      const firstMessage = asRecord(errors[0])?.message;
      throw new TransitApiError(
        typeof firstMessage === 'string'
          ? `Digitransit query failed: ${firstMessage}`
          : 'Digitransit query failed',
        false,
      );
    }
    return payload;
  }
}

function normalizeJourneys(payload: unknown): JourneyItinerary[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const connection = asRecord(data?.planConnection);
  if (!Array.isArray(connection?.edges)) return [];
  return connection.edges.flatMap((edge, itineraryIndex) => {
    const node = asRecord(asRecord(edge)?.node);
    if (node === null || typeof node.start !== 'string' || typeof node.end !== 'string') return [];
    const legs = Array.isArray(node.legs)
      ? node.legs.flatMap((leg): JourneyLeg[] => {
          const value = asRecord(leg);
          const start = asRecord(value?.start);
          const end = asRecord(value?.end);
          if (
            value === null ||
            typeof value.mode !== 'string' ||
            typeof start?.scheduledTime !== 'string' ||
            typeof end?.scheduledTime !== 'string'
          )
            return [];
          const trip = asRecord(value.trip);
          return [
            {
              mode: value.mode,
              fromName: stringValue(asRecord(value.from)?.name, 'Origin'),
              toName: stringValue(asRecord(value.to)?.name, 'Destination'),
              startTime: start.scheduledTime,
              endTime: end.scheduledTime,
              distanceMeters: numberValue(value.distance),
              routeShortName: nullableString(trip?.routeShortName),
              headsign: nullableString(trip?.tripHeadsign),
            },
          ];
        })
      : [];
    return [
      {
        id: `${node.start}:${node.end}:${itineraryIndex}`,
        startTime: node.start,
        endTime: node.end,
        durationSeconds: durationSeconds(node.duration, node.start, node.end),
        walkDistanceMeters: numberValue(node.walkDistance),
        legs,
      },
    ];
  });
}

function normalizeTripRoute(payload: unknown, tripId: string): TransitRouteShape {
  const trip = asRecord(asRecord(asRecord(payload)?.data)?.trip);
  if (trip === null) throw new TransitApiError('The selected trip route was not found', false);
  const points = Array.isArray(trip.geometry)
    ? trip.geometry.flatMap((point) => {
        return Array.isArray(point) && typeof point[0] === 'number' && typeof point[1] === 'number'
          ? [{ latitude: point[1], longitude: point[0] }]
          : [];
      })
    : [];
  const stops = Array.isArray(trip.stops)
    ? trip.stops.flatMap((stop) => {
        const value = asRecord(stop);
        if (
          typeof value?.gtfsId !== 'string' ||
          typeof value.name !== 'string' ||
          typeof value.lat !== 'number' ||
          typeof value.lon !== 'number'
        )
          return [];
        return [
          {
            id: value.gtfsId,
            name: value.name,
            code: nullableString(value.code),
            latitude: value.lat,
            longitude: value.lon,
          },
        ];
      })
    : [];
  if (points.length < 2)
    throw new TransitApiError('The selected trip has no route geometry', false);
  return { tripId, points, stops };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}
function numberValue(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function durationSeconds(value: unknown, start: string, end: string): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed =
    typeof value === 'string' ? /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value) : null;
  if (parsed !== null)
    return Number(parsed[1] ?? 0) * 3600 + Number(parsed[2] ?? 0) * 60 + Number(parsed[3] ?? 0);
  return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / 1000);
}

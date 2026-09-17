import { TransitBoard, TransitStop } from '@/domain/transit/types';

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

  private async request(
    query: string,
    variables: Record<string, string>,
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
    return response.json() as Promise<unknown>;
  }
}

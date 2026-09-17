import { TransitStop } from '@/domain/transit/types';

export const transitStop: TransitStop = {
  id: 'tampere:0518',
  name: 'Koskipuisto D',
  code: '0518',
  description: 'Hämeenkatu',
  latitude: 61.497,
  longitude: 23.77,
  platformCode: 'D',
  sortOrder: 0,
};

export function transitPayload() {
  return {
    data: {
      stop0: {
        gtfsId: transitStop.id,
        name: transitStop.name,
        code: transitStop.code,
        stoptimesWithoutPatterns: [
          {
            serviceDay: 1_700_000_000,
            scheduledDeparture: 300,
            realtimeDeparture: 420,
            departureDelay: 120,
            realtime: true,
            realtimeState: 'UPDATED',
            headsign: 'Lentävänniemi',
            stop: { platformCode: 'D' },
            trip: {
              gtfsId: 'tampere:trip:1',
              route: { gtfsId: 'tampere:3', shortName: '3' },
            },
          },
          {
            serviceDay: 1_700_000_000,
            scheduledDeparture: 120,
            realtimeDeparture: null,
            departureDelay: null,
            realtime: false,
            realtimeState: 'SCHEDULED',
            headsign: 'Hervanta',
            stop: { platformCode: null },
            trip: {
              gtfsId: 'tampere:trip:2',
              route: { gtfsId: 'tampere:1', shortName: '1' },
            },
          },
        ],
      },
      alerts: [
        {
          alertHeaderText: 'Line 3 disruption',
          alertDescriptionText: 'A diversion is in use.',
          alertSeverityLevel: 'WARNING',
          alertUrl: 'https://example.com',
          entities: [{ __typename: 'Route', gtfsId: 'tampere:3' }],
        },
      ],
    },
  };
}

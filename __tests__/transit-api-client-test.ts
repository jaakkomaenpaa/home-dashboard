import { DigitransitClient } from '@/integrations/transit/DigitransitClient';
import { transitPayload, transitStop } from '@/../test-support/transit';

describe('DigitransitClient', () => {
  test('posts GraphQL with the subscription key and normalizes departures', async () => {
    const fetcher = jest.fn().mockResolvedValue(response(transitPayload()));
    const client = new DigitransitClient(fetcher, () => new Date('2026-01-01T00:00:00.000Z'));
    const board = await client.fetchBoard([transitStop], 'private-key');

    expect(board.departures).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.digitransit.fi/routing/v2/waltti/gtfs/v1',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'digitransit-subscription-key': 'private-key' }),
      }),
    );
  });

  test('keeps only Tampere stop-search results', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      response({
        data: {
          stops: [
            { gtfsId: 'tampere:1', name: 'Tampere stop', lat: 61.5, lon: 23.7 },
            { gtfsId: 'jyvaskyla:1', name: 'Other stop', lat: 62.2, lon: 25.7 },
          ],
        },
      }),
    );
    const client = new DigitransitClient(fetcher);
    await expect(client.searchStops('stop', 'private-key')).resolves.toMatchObject([
      { id: 'tampere:1' },
    ]);
  });

  test('classifies rate limits as retryable', async () => {
    const client = new DigitransitClient(jest.fn().mockResolvedValue(response({}, 429)));
    await expect(client.searchStops('stop', 'private-key')).rejects.toMatchObject({
      isRetryable: true,
      status: 429,
    });
  });

  test('plans and normalizes journeys between saved stops', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      response({
        data: {
          planConnection: {
            edges: [
              {
                node: {
                  start: '2026-09-19T12:00:00+03:00',
                  end: '2026-09-19T12:24:00+03:00',
                  duration: 1440,
                  walkDistance: 420,
                  legs: [
                    {
                      mode: 'BUS',
                      distance: 6800,
                      start: { scheduledTime: '2026-09-19T12:02:00+03:00' },
                      end: { scheduledTime: '2026-09-19T12:20:00+03:00' },
                      from: { name: 'Keskustori' },
                      to: { name: 'Hervanta' },
                      trip: { routeShortName: '3', tripHeadsign: 'Hervanta' },
                    },
                  ],
                },
              },
            ],
          },
        },
      }),
    );
    const client = new DigitransitClient(fetcher);
    const destination = { ...transitStop, id: 'tampere:2', name: 'Hervanta' };

    const journeys = await client.planJourney(transitStop, destination, 'private-key');

    expect(journeys).toHaveLength(1);
    expect(journeys[0]).toMatchObject({ durationSeconds: 1440, walkDistanceMeters: 420 });
    expect(journeys[0]?.legs[0]).toMatchObject({ routeShortName: '3', headsign: 'Hervanta' });
    const request = fetcher.mock.calls[0]?.[1] as RequestInit;
    expect(request.body).toContain('planConnection');
    expect(request.body).toContain(transitStop.name);
    expect(request.body).toContain('Hervanta');
  });

  test('fetches and normalizes a selected trip route', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      response({
        data: {
          trip: {
            geometry: [
              [23.76, 61.49],
              [23.78, 61.5],
            ],
            stops: [
              { gtfsId: 'tampere:1', name: 'Keskustori', code: '0001', lat: 61.49, lon: 23.76 },
            ],
          },
        },
      }),
    );
    const client = new DigitransitClient(fetcher);

    await expect(client.fetchTripRoute('tampere:trip-1', 'private-key')).resolves.toEqual({
      tripId: 'tampere:trip-1',
      points: [
        { latitude: 61.49, longitude: 23.76 },
        { latitude: 61.5, longitude: 23.78 },
      ],
      stops: [
        {
          id: 'tampere:1',
          name: 'Keskustori',
          code: '0001',
          latitude: 61.49,
          longitude: 23.76,
        },
      ],
    });
    expect((fetcher.mock.calls[0]?.[1] as RequestInit).body).toContain('geometry');
    expect((fetcher.mock.calls[0]?.[1] as RequestInit).body).not.toContain('geometry { lat lon }');
  });

  test('surfaces GraphQL errors returned with HTTP 200', async () => {
    const client = new DigitransitClient(
      jest.fn().mockResolvedValue(response({ errors: [{ message: 'Invalid geometry query' }] })),
    );
    await expect(client.fetchTripRoute('tampere:trip-1', 'private-key')).rejects.toThrow(
      'Digitransit query failed: Invalid geometry query',
    );
  });
});

function response(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response;
}

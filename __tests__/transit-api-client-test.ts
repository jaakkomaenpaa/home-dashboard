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
});

function response(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response;
}

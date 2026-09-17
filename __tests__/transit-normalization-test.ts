import { filterDepartures } from '@/domain/transit/departures';
import { normalizeDepartures, normalizeStopSearch } from '@/integrations/transit/normalization';
import { transitPayload, transitStop } from '@/../test-support/transit';

describe('transit normalization', () => {
  test('normalizes stop search results and skips malformed stops', () => {
    const stops = normalizeStopSearch({
      data: {
        stops: [{ gtfsId: 'tampere:1', name: 'Central', code: '0001', lat: 61.5, lon: 23.7 }, {}],
      },
    });
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatchObject({ id: 'tampere:1', name: 'Central', code: '0001' });
  });

  test('sorts merged departures using realtime with scheduled fallback', () => {
    const board = normalizeDepartures(transitPayload(), [transitStop], '2026-01-01T00:00:00.000Z');
    expect(board.departures.map((departure) => departure.routeShortName)).toEqual(['1', '3']);
    expect(board.departures[1]).toMatchObject({
      delaySeconds: 120,
      isRealtime: true,
      platformCode: 'D',
    });
    expect(board.alerts[0]).toMatchObject({ severity: 'warning', routeIds: ['tampere:3'] });
  });

  test('filters by route and headsign and is easy to clear', () => {
    const departures = normalizeDepartures(
      transitPayload(),
      [transitStop],
      '2026-01-01T00:00:00.000Z',
    ).departures;
    expect(filterDepartures(departures, { route: '3', headsign: 'lent' })).toHaveLength(1);
    expect(filterDepartures(departures, { route: '', headsign: '' })).toHaveLength(2);
  });

  test('rejects GraphQL errors', () => {
    expect(() => normalizeStopSearch({ errors: [{ message: 'Denied' }] })).toThrow('Denied');
  });
});

import { getLatestRadarFrame, getMapTiles } from '@/integrations/weather/RainViewerClient';

describe('RainViewer client', () => {
  test('normalizes the newest past radar frame', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        host: 'https://tiles.example',
        radar: {
          past: [
            { time: 100, path: '/old' },
            { time: 200, path: '/new' },
          ],
        },
      }),
    })) as unknown as typeof fetch;
    await expect(getLatestRadarFrame(fetchMock)).resolves.toEqual({
      host: 'https://tiles.example',
      path: '/new',
      generatedAt: new Date(200_000),
    });
  });

  test('produces a two-by-two tile grid and marker position', () => {
    const map = getMapTiles(61.4978, 23.761, 7);
    expect(map.tiles).toHaveLength(4);
    expect(map.markerLeftPercent).toBeGreaterThanOrEqual(0);
    expect(map.markerLeftPercent).toBeLessThanOrEqual(100);
    expect(map.markerTopPercent).toBeGreaterThanOrEqual(0);
    expect(map.markerTopPercent).toBeLessThanOrEqual(100);
  });
});

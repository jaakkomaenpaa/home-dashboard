import { getLatestRadarFrame } from '@/integrations/weather/RainViewerClient';

describe('RainViewer client', () => {
  it('returns the latest observed radar frame', async () => {
    const fetchImplementation = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        host: 'https://tilecache.rainviewer.com',
        radar: {
          past: [
            { path: '/v2/radar/first', time: 1_700_000_000 },
            { path: '/v2/radar/latest', time: 1_700_000_600 },
          ],
        },
      }),
    });

    await expect(getLatestRadarFrame(fetchImplementation)).resolves.toEqual({
      host: 'https://tilecache.rainviewer.com',
      path: '/v2/radar/latest',
      generatedAt: new Date(1_700_000_600_000),
    });
  });

  it('rejects invalid metadata', async () => {
    const fetchImplementation = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    await expect(getLatestRadarFrame(fetchImplementation)).rejects.toThrow(
      'Radar metadata response is invalid',
    );
  });
});

import { buildRadarMapHtml } from '@/features/weather/buildRadarMapHtml';

describe('radar map', () => {
  it('builds an attributed map centered on the configured location', () => {
    const html = buildRadarMapHtml({
      frame: {
        host: 'https://example.test',
        path: '/radar/frame',
        generatedAt: new Date('2026-09-18T12:00:00Z'),
      },
      latitude: 61.4978,
      longitude: 23.761,
      locationLabel: 'Tampere',
    });

    expect(html).toContain('const center = [61.4978,23.761]');
    expect(html).toContain('https://example.test/radar/frame/256/{z}/{x}/{y}/2/1_1.png');
    expect(html).toContain('OpenStreetMap contributors');
    expect(html).toContain('Radar &copy; RainViewer');
    expect(html).toContain('Tampere');
  });

  it('escapes a location label before inserting it into JavaScript', () => {
    const html = buildRadarMapHtml({
      frame: {
        host: 'https://example.test',
        path: '/radar/frame',
        generatedAt: new Date('2026-09-18T12:00:00Z'),
      },
      latitude: 0,
      longitude: 0,
      locationLabel: 'A "quoted" place',
    });

    expect(html).toContain('bindTooltip("A \\"quoted\\" place"');
  });
});

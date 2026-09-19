import { buildRadarMapHtml, createForecastTimes } from '@/features/weather/buildRadarMapHtml';

describe('precipitation forecast map', () => {
  const startTime = new Date('2026-09-19T12:00:00Z');

  it('builds 13 half-hour forecast positions through the next six hours', () => {
    const times = createForecastTimes(startTime);
    expect(times).toHaveLength(13);
    expect(times[0]).toBe('2026-09-19T12:00:00.000Z');
    expect(times[1]).toBe('2026-09-19T12:30:00.000Z');
    expect(times[12]).toBe('2026-09-19T18:00:00.000Z');
  });

  it('builds an attributed Tomorrow.io forecast map and stepped slider', () => {
    const html = buildRadarMapHtml({
      apiKey: 'forecast-key',
      latitude: 61.4978,
      longitude: 23.761,
      locationLabel: 'Tampere',
      requestVersion: 0,
      startTime,
    });
    expect(html).toContain('api.tomorrow.io/v4/map/tile/');
    expect(html).toContain('/precipitationIntensity/');
    expect(html).toContain('forecast-key');
    expect(html).toContain('max="12" step="1"');
    expect(html).toContain("L.map('map'");
    expect(html).toContain('L.imageOverlay');
    expect(html).toContain("type:'forecast-request'");
    expect(html).toContain('OpenStreetMap contributors');
    expect(html).toContain('Tomorrow.io');
    expect(html).toContain('Tampere');
  });

  it('escapes a location label before inserting it into JavaScript', () => {
    const html = buildRadarMapHtml({
      apiKey: 'forecast-key',
      latitude: 0,
      longitude: 0,
      locationLabel: 'A "quoted" </script> place',
      requestVersion: 0,
      startTime,
    });
    expect(html).toContain('bindTooltip("A \\"quoted\\" \\u003c/script\\u003e place"');
    expect(html).not.toContain('</script> place');
  });
});

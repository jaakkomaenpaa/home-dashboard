import { buildTransitMapHtml } from '@/features/transit/buildTransitMapHtml';
import { transitStop } from '@/../test-support/transit';

describe('transit map', () => {
  it('builds an interactive dark map with saved stop markers', () => {
    const html = buildTransitMapHtml([transitStop]);
    expect(html).toContain("L.map('map')");
    expect(html).toContain('tile.openstreetmap.org');
    expect(html).toContain('invert(.92)');
    expect(html).toContain('hue-rotate(175deg)');
    expect(html).toContain(transitStop.name);
    expect(html).toContain('OpenStreetMap contributors');
    expect(html).not.toContain('apikey');
  });

  it('uses Tampere as the empty-map center', () => {
    expect(buildTransitMapHtml([])).toContain('[61.4978,23.761]');
  });

  it('renders a selected trip geometry and fits it on screen', () => {
    const html = buildTransitMapHtml([transitStop], {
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
    expect(html).toContain('L.polyline(routePoints');
    expect(html).toContain('map.fitBounds(routePoints');
    expect(html).toContain('Keskustori');
  });
});

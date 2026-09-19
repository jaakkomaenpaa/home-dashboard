import { buildTransitMapHtml } from '@/features/transit/buildTransitMapHtml';
import { transitStop } from '@/../test-support/transit';

describe('transit map', () => {
  it('builds an interactive dark map with saved stop markers', () => {
    const html = buildTransitMapHtml([transitStop]);
    expect(html).toContain("L.map('map')");
    expect(html).toContain('tile.openstreetmap.org');
    expect(html).toContain('filter:brightness');
    expect(html).toContain(transitStop.name);
    expect(html).toContain('OpenStreetMap contributors');
    expect(html).not.toContain('apikey');
  });

  it('uses Tampere as the empty-map center', () => {
    expect(buildTransitMapHtml([])).toContain('[61.4978,23.761]');
  });
});

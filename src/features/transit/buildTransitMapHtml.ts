import { TransitStop } from '@/domain/transit/types';

export function buildTransitMapHtml(stops: TransitStop[]): string {
  const markers = JSON.stringify(
    stops.map((stop) => ({
      name: stop.name,
      code: stop.code,
      lat: stop.latitude,
      lon: stop.longitude,
    })),
  ).replaceAll('<', '\\u003c');
  const center =
    stops.length === 0
      ? [61.4978, 23.761]
      : [
          stops.reduce((sum, stop) => sum + stop.latitude, 0) / stops.length,
          stops.reduce((sum, stop) => sum + stop.longitude, 0) / stops.length,
        ];
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{width:100%;height:100%;margin:0;background:#091722}#map:after{content:"";position:absolute;inset:0;z-index:350;pointer-events:none;box-shadow:inset 0 0 55px #06111ccc;background:linear-gradient(180deg,#07172518,#06131f3d)}.leaflet-tile-pane{filter:grayscale(.25) invert(.92) hue-rotate(175deg) brightness(.54) contrast(1.18) saturate(.72)}.leaflet-control-attribution{background:#07131de6!important;color:#9eb2c5}.leaflet-control-attribution a{color:#62a8ff}.leaflet-control-zoom{border:1px solid #31485d!important}.leaflet-control-zoom a{background:#112638;color:#dbe9f5;border-color:#31485d}.leaflet-control-zoom a:hover{background:#183550;color:#fff}.stop{background:#1685ff;border:3px solid #c2ddff;border-radius:50%;box-shadow:0 0 0 5px #1685ff42,0 2px 8px #000b;width:14px;height:14px}.label{background:#0c2032e8;border:1px solid #36536d;color:#f1f7fc;font:600 12px sans-serif;padding:4px 8px;box-shadow:0 3px 9px #0008}.label:before{display:none}</style></head><body><div id="map"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const stops=${markers};const map=L.map('map').setView(${JSON.stringify(center)},13);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);const icon=L.divIcon({className:'stop',iconSize:[14,14]});const bounds=[];stops.forEach(stop=>{const position=[stop.lat,stop.lon];bounds.push(position);L.marker(position,{icon}).addTo(map).bindTooltip(stop.name+(stop.code?' · '+stop.code:''),{direction:'top',className:'label',offset:[0,-8]});});if(bounds.length>1)map.fitBounds(bounds,{padding:[35,35],maxZoom:14});</script></body></html>`;
}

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
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{width:100%;height:100%;margin:0;background:#101923}.leaflet-tile-pane{filter:brightness(.62) saturate(.65) hue-rotate(175deg)}.leaflet-control-attribution{background:#07131dcc!important;color:#b9c8d6}.leaflet-control-attribution a{color:#62a8ff}.leaflet-control-zoom a{background:#172737;color:#eef5fb;border-color:#314052}.stop{background:#1685ff;border:3px solid #b8d8ff;border-radius:50%;box-shadow:0 0 0 4px #1685ff55;width:14px;height:14px}.label{background:#102131e8;border:1px solid #33495d;color:#fff;font:600 12px sans-serif;padding:3px 7px}.label:before{display:none}</style></head><body><div id="map"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const stops=${markers};const map=L.map('map').setView(${JSON.stringify(center)},13);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);const icon=L.divIcon({className:'stop',iconSize:[14,14]});const bounds=[];stops.forEach(stop=>{const position=[stop.lat,stop.lon];bounds.push(position);L.marker(position,{icon}).addTo(map).bindTooltip(stop.name+(stop.code?' · '+stop.code:''),{direction:'top',className:'label',offset:[0,-8]});});if(bounds.length>1)map.fitBounds(bounds,{padding:[35,35],maxZoom:14});</script></body></html>`;
}

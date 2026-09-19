import { RadarFrame } from '@/integrations/weather/RainViewerClient';

export function buildCurrentRadarHtml(
  frame: RadarFrame,
  latitude: number,
  longitude: number,
  label: string,
): string {
  const center = serialize([latitude, longitude]);
  const locationLabel = serialize(label);
  const radarUrl = serialize(`${frame.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{width:100%;height:100%;margin:0;background:#101923}.leaflet-control-attribution{background:#07131dcc!important;color:#c3ced9}.leaflet-control-attribution a{color:#80bfff}.leaflet-control-zoom a{background:#172330;color:#eef5fb}.location-label{background:#07131ddd;border:0;color:#fff;font:600 12px sans-serif;padding:3px 6px}.location-label::before{display:none}</style></head><body><div id="map"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const center=${center};const map=L.map('map').setView(center,7);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);L.tileLayer(${radarUrl},{opacity:.72,maxNativeZoom:7,maxZoom:19,attribution:'Radar &copy; RainViewer'}).addTo(map);L.circleMarker(center,{radius:6,color:'#fff',weight:3,fillColor:'#2186ff',fillOpacity:1}).addTo(map).bindTooltip(${locationLabel},{permanent:true,direction:'bottom',className:'location-label',offset:[0,9]});</script></body></html>`;
}

function serialize(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
}

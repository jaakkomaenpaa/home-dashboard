import { RadarFrame } from '@/integrations/weather/RainViewerClient';

export type RadarMapContent = {
  frame: RadarFrame;
  latitude: number;
  longitude: number;
  locationLabel: string;
};

export function buildRadarMapHtml({ frame, latitude, longitude, locationLabel }: RadarMapContent) {
  const center = serializeForInlineScript([latitude, longitude]);
  const label = serializeForInlineScript(locationLabel);
  const radarUrl = serializeForInlineScript(`${frame.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`);

  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#map{width:100%;height:100%;margin:0;background:#101923}.leaflet-control-attribution{background:rgba(7,15,24,.78)!important;color:#c3ced9}.leaflet-control-attribution a{color:#80bfff}.leaflet-control-zoom a{background:#172330;color:#eaf1f8;border-color:#314052}.location-label{background:rgba(7,15,24,.88);border:0;color:white;font:600 12px sans-serif;padding:4px 7px}.location-label::before{display:none}</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
const center = ${center};
const map=L.map('map',{zoomControl:true,attributionControl:true}).setView(center,7);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
L.tileLayer(${radarUrl},{opacity:.72,maxNativeZoom:7,maxZoom:19,attribution:'Radar &copy; RainViewer'}).addTo(map);
L.circleMarker(center,{radius:6,color:'#fff',weight:3,fillColor:'#2186ff',fillOpacity:1}).addTo(map).bindTooltip(${label},{permanent:true,direction:'bottom',className:'location-label',offset:[0,9]});
</script></body></html>`;
}

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
}

export type RadarMapContent = {
  apiKey: string;
  latitude: number;
  longitude: number;
  locationLabel: string;
  requestVersion: number;
  startTime: Date;
};

export function buildRadarMapHtml({
  apiKey,
  latitude,
  longitude,
  locationLabel,
  requestVersion,
  startTime,
}: RadarMapContent) {
  const center = serializeForInlineScript([latitude, longitude]);
  const label = serializeForInlineScript(locationLabel);
  const forecastTimes = serializeForInlineScript(createForecastTimes(startTime));
  const encodedApiKey = serializeForInlineScript(encodeURIComponent(apiKey));
  const overlay = getForecastOverlay(latitude, longitude);
  const overlayBounds = serializeForInlineScript(overlay.bounds);

  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;background:#101923;color:#eef5fb;font:12px sans-serif;overflow:hidden}
#map{height:calc(100% - 48px);background:#101923}.leaflet-control-attribution{background:#07131dcc!important;color:#c3ced9}.leaflet-control-attribution a{color:#80bfff}.leaflet-control-zoom a{background:#172330;color:#eef5fb;border-color:#314052}
.location-label{background:#07131ddd;border:0;color:#fff;font:600 12px sans-serif;padding:3px 6px}.location-label::before{display:none}
.timeline{height:48px;padding:5px 10px;background:#121d28}.timeline-row{display:flex;justify-content:space-between;align-items:center}.time{font-weight:700}.offset{color:#70a9ff}
input{width:100%;height:18px;margin:3px 0 0;accent-color:#4c91f7}
</style></head><body>
<div id="map"></div>
<div class="timeline"><div class="timeline-row"><span class="time"></span><span class="offset"></span></div><input aria-label="Forecast time" id="slider" type="range" min="0" max="12" step="1" value="0"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
const center=${center};const times=${forecastTimes};const apiKey=${encodedApiKey};const bounds=${overlayBounds};
const slider=document.getElementById('slider');const time=document.querySelector('.time');const offset=document.querySelector('.offset');
const map=L.map('map',{zoomControl:true,attributionControl:true}).setView(center,7);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
L.circleMarker(center,{radius:6,color:'#fff',weight:3,fillColor:'#2186ff',fillOpacity:1}).addTo(map).bindTooltip(${label},{permanent:true,direction:'bottom',className:'location-label',offset:[0,9]});
const layers=[];let activeLayer=null;
function getLayer(index){if(!layers[index]){const timestamp=Math.floor(new Date(times[index]).getTime()/1000);const url='https://api.tomorrow.io/v4/map/tile/${overlay.zoom}/${overlay.x}/${overlay.y}/precipitationIntensity/'+timestamp+'.png?apikey='+apiKey+'&v=${requestVersion}';window.ReactNativeWebView.postMessage(JSON.stringify({type:'forecast-request',timestamp}));layers[index]=L.imageOverlay(url,bounds,{opacity:.72,attribution:'Forecast &copy; Tomorrow.io'});}return layers[index];}
function showFrame(index){const date=new Date(times[index]);if(activeLayer){map.removeLayer(activeLayer);}activeLayer=getLayer(index);activeLayer.addTo(map);time.textContent=date.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});offset.textContent=index===0?'Now':'+'+(index/2).toFixed(index%2===0?0:1)+' h';}
slider.addEventListener('input',event=>{const index=Number(event.target.value);const date=new Date(times[index]);time.textContent=date.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});offset.textContent=index===0?'Now':'+'+(index/2).toFixed(index%2===0?0:1)+' h';});
slider.addEventListener('change',event=>showFrame(Number(event.target.value)));showFrame(0);
</script></body></html>`;
}

export function getForecastOverlay(latitude: number, longitude: number, zoom = 3) {
  const scale = 2 ** zoom;
  const x = Math.floor(((longitude + 180) / 360) * scale);
  const latitudeRadians = (latitude * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * scale);
  return {
    zoom,
    x,
    y,
    bounds: [
      [tileLatitude(y + 1, scale), tileLongitude(x, scale)],
      [tileLatitude(y, scale), tileLongitude(x + 1, scale)],
    ],
  };
}

function tileLongitude(x: number, scale: number): number {
  return (x / scale) * 360 - 180;
}

function tileLatitude(y: number, scale: number): number {
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale))) * 180) / Math.PI;
}

export function createForecastTimes(startTime: Date): string[] {
  return Array.from({ length: 13 }, (_, index) =>
    new Date(startTime.getTime() + index * 30 * 60 * 1000).toISOString(),
  );
}

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
}

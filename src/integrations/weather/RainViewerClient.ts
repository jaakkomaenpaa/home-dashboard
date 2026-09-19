const RAIN_VIEWER_METADATA_URL = 'https://api.rainviewer.com/public/weather-maps.json';

export type RadarFrame = {
  host: string;
  path: string;
  generatedAt: Date;
};

type RainViewerMetadata = {
  host?: unknown;
  radar?: { past?: unknown };
};

export async function getLatestRadarFrame(
  fetchImplementation: typeof fetch = fetch,
): Promise<RadarFrame> {
  const response = await fetchImplementation(RAIN_VIEWER_METADATA_URL);
  if (!response.ok) throw new Error(`Radar metadata request failed (${response.status})`);
  const metadata = (await response.json()) as RainViewerMetadata;
  if (typeof metadata.host !== 'string' || !Array.isArray(metadata.radar?.past)) {
    throw new Error('Radar metadata response is invalid');
  }
  const lastFrame = metadata.radar.past.at(-1) as { path?: unknown; time?: unknown } | undefined;
  if (
    lastFrame === undefined ||
    typeof lastFrame.path !== 'string' ||
    typeof lastFrame.time !== 'number'
  ) {
    throw new Error('Radar metadata did not contain a usable frame');
  }
  return {
    host: metadata.host,
    path: lastFrame.path,
    generatedAt: new Date(lastFrame.time * 1000),
  };
}

export function getMapTiles(latitude: number, longitude: number, zoom = 7) {
  const scale = 2 ** zoom;
  const centerX = ((longitude + 180) / 360) * scale;
  const latitudeRadians = (latitude * Math.PI) / 180;
  const centerY = ((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * scale;
  const startX = Math.floor(centerX) - 1;
  const startY = Math.floor(centerY) - 1;
  return {
    zoom,
    markerLeftPercent: ((centerX - startX) / 2) * 100,
    markerTopPercent: ((centerY - startY) / 2) * 100,
    tiles: [
      { x: startX, y: startY, column: 0, row: 0 },
      { x: startX + 1, y: startY, column: 1, row: 0 },
      { x: startX, y: startY + 1, column: 0, row: 1 },
      { x: startX + 1, y: startY + 1, column: 1, row: 1 },
    ],
  };
}

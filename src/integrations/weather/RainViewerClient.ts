const RAIN_VIEWER_METADATA_URL = 'https://api.rainviewer.com/public/weather-maps.json';

export type RadarFrame = { host: string; path: string; generatedAt: Date };

type RainViewerMetadata = { host?: unknown; radar?: { past?: unknown } };

export async function getLatestRadarFrame(
  fetchImplementation: typeof fetch = fetch,
): Promise<RadarFrame> {
  const response = await fetchImplementation(RAIN_VIEWER_METADATA_URL);
  if (!response.ok) throw new Error(`Radar metadata request failed (${response.status})`);
  const metadata = (await response.json()) as RainViewerMetadata;
  if (typeof metadata.host !== 'string' || !Array.isArray(metadata.radar?.past))
    throw new Error('Radar metadata response is invalid');
  const frame = metadata.radar.past.at(-1) as { path?: unknown; time?: unknown } | undefined;
  if (frame === undefined || typeof frame.path !== 'string' || typeof frame.time !== 'number')
    throw new Error('Radar metadata did not contain a usable frame');
  return { host: metadata.host, path: frame.path, generatedAt: new Date(frame.time * 1000) };
}

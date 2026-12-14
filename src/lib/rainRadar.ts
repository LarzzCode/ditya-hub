export interface RainViewerFrame {
  time: number;
  path: string;
  isForecast: boolean;
}

export interface RainViewerFeed {
  host: string;
  frames: RainViewerFrame[];
}

export interface RadarTileCell {
  z: number;
  x: number;
  y: number;
  col: number;
  row: number;
}

export interface RadarGridLayout {
  zoom: number;
  cols: number;
  rows: number;
  tiles: RadarTileCell[];
  markerLeftPct: number;
  markerTopPct: number;
}

export interface InteractiveRadarViewport {
  zoom: number;
  tiles: RadarTileCell[];
  gridLeftPx: number;
  gridTopPx: number;
  gridWidthPx: number;
  gridHeightPx: number;
  projectPoint: (lat: number, lon: number) => { x: number; y: number };
}

export const MIN_RADAR_ZOOM = 6;
export const MAX_RADAR_ZOOM = 14;
export const MAX_RAINVIEWER_ZOOM = 7;

// PT Kaldu Sari Nabati Indonesia (Plant Majalengka), Jl. Raya Cirebon - Bandung KM 24, Banjaran, Sumberjaya
export const WHA_CORRIDOR_LAT = -6.7056;
export const WHA_CORRIDOR_LON = 108.3489;

// Midpoint between CV. Gilar Buana Permai Pilangsari (-6.6150747, 108.2124651) and PT Kaldu Sari Nabati Majalengka (-6.7056, 108.3489)
export const ROUTE_MIDPOINT_LAT = -6.6603;
export const ROUTE_MIDPOINT_LON = 108.2807;

export function clampRadarZoom(z: number): number {
  const rounded = Math.round(z);
  return Math.max(MIN_RADAR_ZOOM, Math.min(MAX_RADAR_ZOOM, rounded));
}

export function latLonToWorldPixel(
  lat: number,
  lon: number,
  zoom: number
): { px: number; py: number } {
  const scale = 256 * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const xNorm = (lon + 180) / 360;
  const yNorm =
    (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2;
  return {
    px: xNorm * scale,
    py: yNorm * scale,
  };
}

export function worldPixelToLatLon(
  px: number,
  py: number,
  zoom: number
): { lat: number; lon: number } {
  const scale = 256 * Math.pow(2, zoom);
  const wrappedPx = ((px % scale) + scale) % scale;
  const clampedPy = Math.max(0, Math.min(scale - 1, py));
  const lon = (wrappedPx / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * clampedPy) / scale;
  const latRad = Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  const lat = Math.max(-85, Math.min(85, (latRad * 180) / Math.PI));
  return { lat, lon };
}

export function latLonToTileFraction(lat: number, lon: number, zoom: number): {
  tileX: number;
  tileY: number;
  fracX: number;
  fracY: number;
} {
  const { px, py } = latLonToWorldPixel(lat, lon, zoom);
  const rawX = px / 256;
  const rawY = py / 256;
  const tileX = Math.floor(rawX);
  const tileY = Math.floor(rawY);
  return {
    tileX,
    tileY,
    fracX: rawX - tileX,
    fracY: rawY - tileY,
  };
}

export function buildInteractiveRadarViewport(
  centerLat: number,
  centerLon: number,
  rawZoom: number,
  stageWidthPx: number,
  stageHeightPx: number
): InteractiveRadarViewport {
  const zoom = clampRadarZoom(rawZoom);
  const maxIndex = Math.pow(2, zoom);
  const centerWorld = latLonToWorldPixel(centerLat, centerLon, zoom);
  const centerTileX = Math.floor(centerWorld.px / 256);
  const centerTileY = Math.floor(centerWorld.py / 256);

  const startX = centerTileX - 1;
  const startY = Math.max(0, Math.min(maxIndex - 3, centerTileY - 1));

  const tiles: RadarTileCell[] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const wrappedX = (((startX + c) % maxIndex) + maxIndex) % maxIndex;
      const clampedY = Math.max(0, Math.min(maxIndex - 1, startY + r));
      tiles.push({
        z: zoom,
        x: wrappedX,
        y: clampedY,
        col: c,
        row: r,
      });
    }
  }

  const gridLeftPx = startX * 256 - centerWorld.px + stageWidthPx / 2;
  const gridTopPx = startY * 256 - centerWorld.py + stageHeightPx / 2;

  return {
    zoom,
    tiles,
    gridLeftPx,
    gridTopPx,
    gridWidthPx: 768,
    gridHeightPx: 768,
    projectPoint: (lat: number, lon: number) => {
      const pt = latLonToWorldPixel(lat, lon, zoom);
      return {
        x: pt.px - centerWorld.px + stageWidthPx / 2,
        y: pt.py - centerWorld.py + stageHeightPx / 2,
      };
    },
  };
}

export function buildRadarTileGrid(
  lat: number,
  lon: number,
  zoom: number,
  cols = 3,
  rows = 2
): RadarGridLayout {
  const { tileX, tileY, fracX, fracY } = latLonToTileFraction(lat, lon, zoom);
  const maxIndex = Math.pow(2, zoom);

  const startX = tileX - Math.floor(cols / 2);
  const startY = rows === 2 && fracY < 0.35 ? tileY - 1 : tileY - Math.floor((rows - 1) / 2);

  const tiles: RadarTileCell[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const wrappedX = (((startX + c) % maxIndex) + maxIndex) % maxIndex;
      const clampedY = Math.max(0, Math.min(maxIndex - 1, startY + r));
      tiles.push({
        z: zoom,
        x: wrappedX,
        y: clampedY,
        col: c,
        row: r,
      });
    }
  }

  const markerColOffset = tileX - startX + fracX;
  const markerRowOffset = tileY - startY + fracY;

  return {
    zoom,
    cols,
    rows,
    tiles,
    markerLeftPct: Math.max(4, Math.min(96, (markerColOffset / cols) * 100)),
    markerTopPct: Math.max(6, Math.min(94, (markerRowOffset / rows) * 100)),
  };
}

export function buildBaseMapTileUrl(z: number, x: number, y: number): string {
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

export function computeRainViewerOverzoomTile(
  z: number,
  x: number,
  y: number
): {
  radarZ: number;
  rx: number;
  ry: number;
  scale: number;
  leftPct: number;
  topPct: number;
} {
  const radarZ = Math.min(z, MAX_RAINVIEWER_ZOOM);
  const scale = Math.pow(2, z - radarZ);
  const rx = Math.floor(x / scale);
  const ry = Math.floor(y / scale);
  const subX = x % scale;
  const subY = y % scale;
  return {
    radarZ,
    rx,
    ry,
    scale,
    leftPct: -subX * 100,
    topPct: -subY * 100,
  };
}

export function buildRainViewerTileUrl(
  host: string,
  path: string,
  z: number,
  x: number,
  y: number
): string {
  const cleanHost = host.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanHost}${cleanPath}/256/${z}/${x}/${y}/2/1_1.png`;
}

export function formatRadarTimeWib(unixSeconds: number): string {
  try {
    return (
      new Date(unixSeconds * 1000).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }) + ' WIB'
    );
  } catch {
    return '-';
  }
}

export async function fetchRainViewerFrames(): Promise<RainViewerFeed> {
  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Gagal memuat umpan radar RainViewer (status ${res.status}).`);
  }

  const data = (await res.json()) as {
    host?: string;
    radar?: {
      past?: Array<{ time?: number; path?: string }>;
      nowcast?: Array<{ time?: number; path?: string }>;
    };
  };

  const host = data?.host || 'https://tilecache.rainviewer.com';
  const past = Array.isArray(data?.radar?.past) ? data.radar.past : [];
  const nowcast = Array.isArray(data?.radar?.nowcast) ? data.radar.nowcast : [];

  const pastFrames: RainViewerFrame[] = past
    .filter((f) => typeof f.time === 'number' && typeof f.path === 'string')
    .slice(-8)
    .map((f) => ({ time: f.time as number, path: f.path as string, isForecast: false }));

  const forecastFrames: RainViewerFrame[] = nowcast
    .filter((f) => typeof f.time === 'number' && typeof f.path === 'string')
    .slice(0, 4)
    .map((f) => ({ time: f.time as number, path: f.path as string, isForecast: true }));

  const frames = [...pastFrames, ...forecastFrames];
  if (frames.length === 0) {
    throw new Error('Frame radar hujan saat ini kosong.');
  }

  return { host, frames };
}

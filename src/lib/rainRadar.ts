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

export function latLonToTileFraction(lat: number, lon: number, zoom: number): {
  tileX: number;
  tileY: number;
  fracX: number;
  fracY: number;
} {
  const n = Math.pow(2, zoom);
  const rawX = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const rawY =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tileX = Math.floor(rawX);
  const tileY = Math.floor(rawY);
  return {
    tileX,
    tileY,
    fracX: rawX - tileX,
    fracY: rawY - tileY,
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

  // Center the target tile symmetrically (for 3x2: col=1 if fracX<0.5 else still col=1, row=0/1)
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

export const MAX_RAINVIEWER_ZOOM = 7;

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

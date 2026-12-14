import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PILANGSARI_HOME_ADDRESS,
  PILANGSARI_HOME_NAME,
  PILANGSARI_LAT,
  PILANGSARI_LON,
} from '../lib/commuteWeather';
import {
  MAX_RADAR_ZOOM,
  MIN_RADAR_ZOOM,
  ROUTE_MIDPOINT_LAT,
  ROUTE_MIDPOINT_LON,
  WHA_CORRIDOR_LAT,
  WHA_CORRIDOR_LON,
  buildBaseMapTileUrl,
  buildInteractiveRadarViewport,
  buildRainViewerTileUrl,
  clampRadarZoom,
  computeRainViewerOverzoomTile,
  fetchRainViewerFrames,
  formatRadarTimeWib,
  latLonToWorldPixel,
  worldPixelToLatLon,
  type RainViewerFeed,
} from '../lib/rainRadar';

interface LiveRainRadarMapProps {
  active: boolean;
}

const ZOOM_PRESETS = [
  { zoom: 7, lat: ROUTE_MIDPOINT_LAT, lon: ROUTE_MIDPOINT_LON, label: 'Jawa Barat' },
  { zoom: 10, lat: ROUTE_MIDPOINT_LAT, lon: ROUTE_MIDPOINT_LON, label: 'Rute WH-A' },
  { zoom: 14, lat: PILANGSARI_LAT, lon: PILANGSARI_LON, label: 'Rumah (Pilangsari)' },
  { zoom: 13, lat: WHA_CORRIDOR_LAT, lon: WHA_CORRIDOR_LON, label: 'PT Nabati' },
] as const;

export const LiveRainRadarMap: React.FC<LiveRainRadarMapProps> = ({ active }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const pinchBaseDistRef = useRef<number | null>(null);

  const [feed, setFeed] = useState<RainViewerFeed | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const [zoom, setZoom] = useState<number>(10);
  const [centerLat, setCenterLat] = useState<number>(ROUTE_MIDPOINT_LAT);
  const [centerLon, setCenterLon] = useState<number>(ROUTE_MIDPOINT_LON);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 460, h: 300 });

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await fetchRainViewerFrames();
      setFeed(result);
      setFrameIdx(Math.max(0, result.frames.length - 1));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat peta radar RainViewer.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    if (!feed && !loading) {
      void loadRadar();
    }
  }, [active, feed, loading, loadRadar]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [feed]);

  useEffect(() => {
    if (!active || !isPlaying || !feed || feed.frames.length <= 1) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % feed.frames.length);
    }, 700);
    return () => window.clearInterval(timer);
  }, [active, feed, isPlaying]);

  const applyRecenter = useCallback(
    (targetZoom = 10, targetLat = ROUTE_MIDPOINT_LAT, targetLon = ROUTE_MIDPOINT_LON) => {
      setCenterLat(targetLat);
      setCenterLon(targetLon);
      setZoom(clampRadarZoom(targetZoom));
      setDragOffset({ x: 0, y: 0 });
    },
    []
  );

  const commitDragDelta = useCallback(
    (dx: number, dy: number) => {
      if (dx === 0 && dy === 0) return;
      const world = latLonToWorldPixel(centerLat, centerLon, zoom);
      const next = worldPixelToLatLon(world.px - dx, world.py - dy, zoom);
      setCenterLat(next.lat);
      setCenterLon(next.lon);
    },
    [centerLat, centerLon, zoom]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('button')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      pinchBaseDistRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchBaseDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragStartRef.current = null;
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchBaseDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchBaseDistRef.current;
      if (ratio >= 1.25) {
        setZoom((prev) => clampRadarZoom(prev + 1));
        pinchBaseDistRef.current = dist;
      } else if (ratio <= 0.8) {
        setZoom((prev) => clampRadarZoom(prev - 1));
        pinchBaseDistRef.current = dist;
      }
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setDragOffset({ x: dx, y: dy });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchBaseDistRef.current = null;
    }
    if (dragStartRef.current) {
      const dx = dragOffset.x;
      const dy = dragOffset.y;
      dragStartRef.current = null;
      setDragOffset({ x: 0, y: 0 });
      commitDragDelta(dx, dy);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      setZoom((prev) => clampRadarZoom(prev + 1));
    } else if (e.deltaY > 0) {
      setZoom((prev) => clampRadarZoom(prev - 1));
    }
  };

  const viewport = useMemo(
    () => buildInteractiveRadarViewport(centerLat, centerLon, zoom, stageSize.w, stageSize.h),
    [centerLat, centerLon, stageSize.h, stageSize.w, zoom]
  );

  const pilangsariPt = useMemo(
    () => viewport.projectPoint(PILANGSARI_LAT, PILANGSARI_LON),
    [viewport]
  );
  const whaPt = useMemo(
    () => viewport.projectPoint(WHA_CORRIDOR_LAT, WHA_CORRIDOR_LON),
    [viewport]
  );

  const currentFrame =
    feed && feed.frames.length > 0
      ? feed.frames[Math.min(frameIdx, feed.frames.length - 1)]
      : null;

  return (
    <div className="dh-radar-box">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.45rem',
        }}
      >
        <div>
          <h3 style={{ fontSize: '0.92rem', fontWeight: 740, margin: 0 }}>
            Peta Radar Awan Hujan Interaktif (Rumah Pilangsari &lt;-&gt; PT Nabati)
          </h3>
          <p className="dh-person-sub" style={{ margin: '0.12rem 0 0' }}>
            Titik Rumah: {PILANGSARI_HOME_NAME} ({PILANGSARI_HOME_ADDRESS}) &lt;-&gt; WH-A. Geser atau zoom (Z6 - Z14).
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {ZOOM_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyRecenter(preset.zoom, preset.lat, preset.lon)}
              aria-pressed={
                zoom === preset.zoom &&
                Math.abs(centerLat - preset.lat) < 0.01 &&
                Math.abs(centerLon - preset.lon) < 0.01
              }
              className="dh-pill-chip"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          <p style={{ fontSize: '0.84rem', margin: '0 0 0.5rem' }}>{errorMsg}</p>
          <button type="button" onClick={() => void loadRadar()} className="dh-btn">
            Coba Muat Radar
          </button>
        </div>
      ) : loading && !feed ? (
        <div className="dh-state-box" role="status">
          Memuat lapisan radar hujan Pilangsari...
        </div>
      ) : (
        <>
          <div
            ref={stageRef}
            className="dh-radar-stage"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onWheel={handleWheel}
            aria-label="Peta interaktif radar curah hujan dan jalan sekitar Pilangsari"
          >
            <div
              className="dh-radar-canvas"
              style={{
                transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
              }}
            >
              {/* OpenStreetMap Base Tiles (3x3 256px grid aligned to center) */}
              <div
                className="dh-radar-grid-3x3"
                style={{
                  insetInlineStart: `${viewport.gridLeftPx}px`,
                  insetBlockStart: `${viewport.gridTopPx}px`,
                  inlineSize: `${viewport.gridWidthPx}px`,
                  blockSize: `${viewport.gridHeightPx}px`,
                }}
                aria-hidden="true"
              >
                {viewport.tiles.map((cell) => (
                  <img
                    key={`base-${cell.z}-${cell.x}-${cell.y}`}
                    src={buildBaseMapTileUrl(cell.z, cell.x, cell.y)}
                    alt=""
                    width={256}
                    height={256}
                    draggable={false}
                    className="dh-radar-tile"
                  />
                ))}
              </div>

              {/* RainViewer Precipitation Overlay (overzoomed smoothly from z<=7) */}
              {feed && currentFrame ? (
                <div
                  className="dh-radar-grid-3x3 dh-radar-overlay"
                  style={{
                    insetInlineStart: `${viewport.gridLeftPx}px`,
                    insetBlockStart: `${viewport.gridTopPx}px`,
                    inlineSize: `${viewport.gridWidthPx}px`,
                    blockSize: `${viewport.gridHeightPx}px`,
                  }}
                  aria-hidden="true"
                >
                  {viewport.tiles.map((cell) => {
                    const oz = computeRainViewerOverzoomTile(cell.z, cell.x, cell.y);
                    return (
                      <div
                        key={`rad-${currentFrame.time}-${cell.z}-${cell.x}-${cell.y}`}
                        className="dh-radar-tile-clip"
                      >
                        <img
                          src={buildRainViewerTileUrl(
                            feed.host,
                            currentFrame.path,
                            oz.radarZ,
                            oz.rx,
                            oz.ry
                          )}
                          alt=""
                          width={256}
                          height={256}
                          draggable={false}
                          className="dh-radar-tile-overzoom"
                          style={{
                            width: `${oz.scale * 100}%`,
                            height: `${oz.scale * 100}%`,
                            insetInlineStart: `${oz.leftPct}%`,
                            insetBlockStart: `${oz.topPct}%`,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Commute Corridor Route Line (Pilangsari <-> Arah WH-A) */}
              <svg
                className="dh-radar-route-svg"
                width={stageSize.w}
                height={stageSize.h}
                aria-hidden="true"
              >
                <line
                  x1={pilangsariPt.x}
                  y1={pilangsariPt.y}
                  x2={whaPt.x}
                  y2={whaPt.y}
                  stroke="#1D4ED8"
                  strokeWidth="2.5"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
              </svg>

              {/* Pins */}
              <div
                className="dh-radar-pin"
                title={`${PILANGSARI_HOME_NAME} - ${PILANGSARI_HOME_ADDRESS}`}
                style={{
                  insetInlineStart: `${pilangsariPt.x}px`,
                  insetBlockStart: `${pilangsariPt.y}px`,
                }}
              >
                <span className="dh-radar-pin-dot" aria-hidden="true" />
                <span className="dh-radar-pin-label">Rumah</span>
              </div>

              <div
                className="dh-radar-pin"
                style={{
                  insetInlineStart: `${whaPt.x}px`,
                  insetBlockStart: `${whaPt.y}px`,
                }}
              >
                <span
                  className="dh-radar-pin-dot"
                  style={{ background: '#7C3AED' }}
                  aria-hidden="true"
                />
                <span className="dh-radar-pin-label">WH-A (PT Nabati)</span>
              </div>
            </div>

            {/* Interactive Map Zoom & Center Controls */}
            <div className="dh-radar-zoom-stack">
              <button
                type="button"
                onClick={() => setZoom((prev) => clampRadarZoom(prev + 1))}
                disabled={zoom >= MAX_RADAR_ZOOM}
                aria-label="Perbesar peta radar"
                className="dh-radar-map-btn"
              >
                +
              </button>
              <span className="dh-radar-zoom-badge tabular" aria-label={`Level zoom ${zoom}`}>
                Z{zoom}
              </span>
              <button
                type="button"
                onClick={() => setZoom((prev) => clampRadarZoom(prev - 1))}
                disabled={zoom <= MIN_RADAR_ZOOM}
                aria-label="Perkecil peta radar"
                className="dh-radar-map-btn"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => applyRecenter(10, ROUTE_MIDPOINT_LAT, ROUTE_MIDPOINT_LON)}
                className="dh-radar-map-btn dh-radar-center-btn"
                title="Pusatkan rute Rumah Pilangsari - PT Nabati"
              >
                Pusat
              </button>
            </div>

            {currentFrame ? (
              <div className="dh-radar-time-badge tabular">
                {formatRadarTimeWib(currentFrame.time)}
                {currentFrame.isForecast ? ' (Prakiraan)' : ''}
              </div>
            ) : null}
          </div>

          {feed && feed.frames.length > 0 ? (
            <div className="dh-radar-controls">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className={`dh-btn ${isPlaying ? 'dh-btn-primary' : ''}`}
              >
                {isPlaying ? 'Jeda Gerak' : 'Putar Gerak'}
              </button>

              <input
                type="range"
                min={0}
                max={Math.max(0, feed.frames.length - 1)}
                value={Math.min(frameIdx, feed.frames.length - 1)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
                aria-label="Geser waktu frame radar hujan"
                className="dh-radar-slider"
              />

              <button
                type="button"
                onClick={() => void loadRadar()}
                disabled={loading}
                className="dh-btn"
              >
                {loading ? 'Memuat...' : 'Segarkan'}
              </button>
            </div>
          ) : null}

          <div className="dh-radar-legend">
            <span className="dh-person-sub">Intensitas Awan Hujan:</span>
            <span className="dh-radar-swatch"><i style={{ background: '#38BDF8' }} /> Ringan</span>
            <span className="dh-radar-swatch"><i style={{ background: '#2563EB' }} /> Sedang</span>
            <span className="dh-radar-swatch"><i style={{ background: '#F59E0B' }} /> Lebat</span>
            <span className="dh-radar-swatch"><i style={{ background: '#DC2626' }} /> Badai</span>
            <span className="dh-person-sub" style={{ marginInlineStart: 'auto' }}>
              Peta: OpenStreetMap • Radar: RainViewer
            </span>
          </div>
        </>
      )}
    </div>
  );
};

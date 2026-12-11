import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PILANGSARI_LAT, PILANGSARI_LON } from '../lib/commuteWeather';
import {
  buildBaseMapTileUrl,
  buildRadarTileGrid,
  buildRainViewerTileUrl,
  computeRainViewerOverzoomTile,
  fetchRainViewerFrames,
  formatRadarTimeWib,
  type RainViewerFeed,
} from '../lib/rainRadar';

interface LiveRainRadarMapProps {
  active: boolean;
}

const ZOOM_PRESETS = [
  { zoom: 7, label: 'Jawa Barat' },
  { zoom: 9, label: 'Majalengka' },
  { zoom: 10, label: 'Dekat WH' },
] as const;

export const LiveRainRadarMap: React.FC<LiveRainRadarMapProps> = ({ active }) => {
  const [feed, setFeed] = useState<RainViewerFeed | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [zoom, setZoom] = useState<number>(9);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await fetchRainViewerFrames();
      setFeed(result);
      // Start at latest observed frame so user sees current sky immediately
      const latestObsIdx = Math.max(0, result.frames.length - 1);
      setFrameIdx(latestObsIdx);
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

  const grid = useMemo(
    () => buildRadarTileGrid(PILANGSARI_LAT, PILANGSARI_LON, zoom, 3, 2),
    [zoom]
  );

  const currentFrame = feed && feed.frames.length > 0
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
            Peta Radar Awan Hujan Live (Pilangsari &lt;-&gt; WH-A)
          </h3>
          <p className="dh-person-sub" style={{ margin: '0.12rem 0 0' }}>
            Pantau arah gumpalan hujan satelit secara langsung via RainViewer.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {ZOOM_PRESETS.map((preset) => (
            <button
              key={preset.zoom}
              type="button"
              onClick={() => setZoom(preset.zoom)}
              aria-pressed={zoom === preset.zoom}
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
          <div className="dh-radar-stage" aria-label="Peta radar curah hujan sekitar Pilangsari">
            {/* Base Street Map Layer (3x2 tiles) */}
            <div className="dh-radar-grid" aria-hidden="true">
              {grid.tiles.map((cell) => (
                <img
                  key={`base-${cell.z}-${cell.x}-${cell.y}`}
                  src={buildBaseMapTileUrl(cell.z, cell.x, cell.y)}
                  alt=""
                  width={256}
                  height={256}
                  className="dh-radar-tile"
                />
              ))}
            </div>

            {/* Live Precipitation Radar Overlay Layer (Overzoomed cleanly from z<=7) */}
            {feed && currentFrame ? (
              <div className="dh-radar-grid dh-radar-overlay" aria-hidden="true">
                {grid.tiles.map((cell) => {
                  const oz = computeRainViewerOverzoomTile(cell.z, cell.x, cell.y);
                  return (
                    <div
                      key={`rad-${currentFrame.time}-${cell.z}-${cell.x}-${cell.y}`}
                      className="dh-radar-tile-clip"
                    >
                      <img
                        src={buildRainViewerTileUrl(feed.host, currentFrame.path, oz.radarZ, oz.rx, oz.ry)}
                        alt=""
                        width={256}
                        height={256}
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

            {/* Pilangsari Location Marker */}
            <div
              className="dh-radar-pin"
              style={{
                insetInlineStart: `${grid.markerLeftPct}%`,
                insetBlockStart: `${grid.markerTopPct}%`,
              }}
            >
              <span className="dh-radar-pin-dot" aria-hidden="true" />
              <span className="dh-radar-pin-label">Pilangsari / WH-A</span>
            </div>

            {/* Timestamp Badge */}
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

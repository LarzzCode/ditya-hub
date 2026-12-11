import React from 'react';
import { NativeDialog } from './NativeDialog';
import { WeatherIcon } from './WeatherIcon';
import { LiveRainRadarMap } from './LiveRainRadarMap';
import type { CommuteWeatherSummary } from '../lib/commuteWeather';

interface WeatherRadarDialogProps {
  open: boolean;
  onClose: () => void;
  weather: CommuteWeatherSummary | null;
  shiftTitle: string;
  loading: boolean;
  onRefresh: () => void;
}

const RAIN_STREAKS = [
  { left: '8%', delay: '0s', duration: '1.15s' },
  { left: '22%', delay: '0.35s', duration: '1.05s' },
  { left: '38%', delay: '0.15s', duration: '1.25s' },
  { left: '54%', delay: '0.55s', duration: '1.1s' },
  { left: '70%', delay: '0.25s', duration: '1.2s' },
  { left: '86%', delay: '0.45s', duration: '1.08s' },
];

export const WeatherRadarDialog: React.FC<WeatherRadarDialogProps> = ({
  open,
  onClose,
  weather,
  shiftTitle,
  loading,
  onRefresh,
}) => {
  const scene = weather?.current.scene || 'cloudy';
  const showRainStreaks =
    scene === 'rain' || scene === 'drizzle' || scene === 'thunderstorm';

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Radar Cuaca Pilangsari - WH-A"
      subtitle={`Prakiraan rute berangkat dan pulang (${shiftTitle}) dari Open-Meteo.`}
    >
      <div className="dh-dialog-body">
        {!weather ? (
          <div className="dh-state-box" role="status">
            <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              {loading
                ? 'Memuat data radar cuaca Pilangsari dari Open-Meteo...'
                : 'Data cuaca belum tersedia saat ini (periksa koneksi internet Anda).'}
            </p>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="dh-btn dh-btn-primary"
            >
              {loading ? 'Memuat...' : 'Muat Ulang Cuaca'}
            </button>
          </div>
        ) : (
          <>
            {/* Atmospheric Scene Hero Stage */}
            <div className="dh-wx-hero-stage" data-scene={scene}>
              <div className="dh-wx-atmosphere" aria-hidden="true">
                {showRainStreaks
                  ? RAIN_STREAKS.map((streak) => (
                      <span
                        key={streak.left}
                        className="dh-wx-rain-streak"
                        style={
                          {
                            insetInlineStart: streak.left,
                            animationDelay: streak.delay,
                            animationDuration: streak.duration,
                          } as React.CSSProperties
                        }
                      />
                    ))
                  : null}
              </div>

              <div className="dh-wx-hero-top">
                <div className="dh-wx-hero-main">
                  <WeatherIcon scene={scene} size={64} animated />
                  <div>
                    <div className="dh-wx-hero-temp tabular">
                      {weather.current.tempC}°C
                    </div>
                    <div className="dh-wx-hero-cond">
                      {weather.current.condition} • Pilangsari Sekarang
                    </div>
                  </div>
                </div>

                <span
                  className={`dh-weather-alert ${
                    weather.needsRaincoat ? 'badge-amber' : 'badge-emerald'
                  }`}
                >
                  {weather.advice}
                </span>
              </div>

              <div className="dh-wx-metrics tabular">
                <span>Terasa {weather.current.feelsLikeC}°C</span>
                <span>Kelembapan {weather.current.humidity}%</span>
                <span>Angin {weather.current.windKmh} km/j</span>
                <span>Peluang hujan {weather.current.rainProb}%</span>
              </div>
            </div>

            {/* Live Moving Rain Radar Map Pilangsari <-> WH-A */}
            <LiveRainRadarMap active={open} />

            {/* Commute Departure vs Return Grid */}
            <div>
              <h3 style={{ fontSize: '0.92rem', fontWeight: 740, marginBottom: '0.5rem' }}>
                Cuaca Jam Perjalanan Shift
              </h3>
              <div className="dh-sleep-meta-grid" style={{ marginBlockStart: 0 }}>
                {weather.slots.map((slot) => (
                  <div key={slot.label} className="dh-stat-cell">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                      }}
                    >
                      <div>
                        <div className="dh-stat-label">
                          {slot.label} ({slot.timeLabel})
                        </div>
                        <div className="dh-stat-val tabular" style={{ fontSize: '1.1rem' }}>
                          {slot.tempC}°C • {slot.condition}
                        </div>
                        <div className="dh-person-sub tabular" style={{ marginTop: '0.15rem' }}>
                          Hujan {slot.rainProb}% • Angin {slot.windKmh} km/j
                        </div>
                      </div>
                      <WeatherIcon scene={slot.scene} size={36} animated />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 12-Hour Scrollable Forecast */}
            {weather.hourlyForecast.length > 0 ? (
              <div>
                <h3 style={{ fontSize: '0.92rem', fontWeight: 740, marginBottom: '0.5rem' }}>
                  Prakiraan 12 Jam Ke Depan
                </h3>
                <div className="dh-wx-hourly-strip" role="list">
                  {weather.hourlyForecast.map((hr) => (
                    <div key={hr.isoTime} role="listitem" className="dh-wx-hour-pill tabular">
                      <span className="dh-wx-hour-time">{hr.hourLabel}</span>
                      <WeatherIcon scene={hr.scene} size={28} animated={false} />
                      <span className="dh-wx-hour-temp">{hr.tempC}°</span>
                      <span className="dh-wx-hour-rain">{hr.rainProb}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Riding Recommendations */}
            <div className="dh-state-box">
              <div style={{ fontSize: '0.86rem', fontWeight: 740, marginBottom: '0.35rem' }}>
                Panduan Berkendara Rute Pilangsari
              </div>
              <ul className="dh-sleep-tips" style={{ marginTop: 0 }}>
                {weather.ridingTips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Diperbarui pukul {weather.fetchedAt || '-'} WIB
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="dh-btn"
              >
                {loading ? 'Menyegarkan...' : 'Segarkan Cuaca'}
              </button>
            </div>
          </>
        )}
      </div>
    </NativeDialog>
  );
};

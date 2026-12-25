import React, { useEffect, useRef, useState } from 'react';
import { WeatherIcon } from './WeatherIcon';
import type { CommuteWeatherSummary } from '../lib/commuteWeather';
import { formatDurationId, type NextUpAgenda, type ShiftCode } from '../lib/shiftEngine';
import type { NextPrayerStatus } from '../lib/prayerTimesEngine';

export type StandByStyle = 'aurora' | 'solar' | 'analog';

const STANDBY_STYLE_KEY = 'ditya-standby-style-v1';

const STANDBY_STYLES: ReadonlyArray<{ id: StandByStyle; label: string }> = [
  { id: 'aurora', label: 'Aurora' },
  { id: 'solar', label: 'Solar' },
  { id: 'analog', label: 'Analog' },
];

const SPARK_SEEDS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
}> = [
  { left: '5%', top: '14%', size: 2.2, delay: '0s', duration: '3.6s' },
  { left: '11%', top: '34%', size: 1.8, delay: '1.1s', duration: '4.2s' },
  { left: '17%', top: '68%', size: 2.5, delay: '0.6s', duration: '3.9s' },
  { left: '23%', top: '22%', size: 1.6, delay: '2.0s', duration: '4.6s' },
  { left: '29%', top: '82%', size: 2.0, delay: '0.9s', duration: '3.8s' },
  { left: '34%', top: '12%', size: 2.4, delay: '1.5s', duration: '4.4s' },
  { left: '41%', top: '46%', size: 1.7, delay: '2.3s', duration: '3.7s' },
  { left: '46%', top: '76%', size: 2.2, delay: '0.4s', duration: '4.1s' },
  { left: '52%', top: '18%', size: 2.0, delay: '1.8s', duration: '3.5s' },
  { left: '57%', top: '62%', size: 2.6, delay: '0.7s', duration: '4.5s' },
  { left: '63%', top: '28%', size: 1.8, delay: '2.1s', duration: '3.9s' },
  { left: '68%', top: '86%', size: 2.1, delay: '1.3s', duration: '4.3s' },
  { left: '74%', top: '15%', size: 2.4, delay: '0.3s', duration: '4.0s' },
  { left: '79%', top: '44%', size: 1.9, delay: '1.6s', duration: '3.6s' },
  { left: '85%', top: '72%', size: 2.2, delay: '2.5s', duration: '4.7s' },
  { left: '91%', top: '24%', size: 2.6, delay: '0.8s', duration: '3.8s' },
  { left: '95%', top: '58%', size: 1.8, delay: '1.9s', duration: '4.2s' },
  { left: '8%', top: '88%', size: 2.0, delay: '2.2s', duration: '3.9s' },
  { left: '26%', top: '54%', size: 1.6, delay: '0.5s', duration: '4.4s' },
  { left: '49%', top: '90%', size: 2.3, delay: '1.4s', duration: '3.7s' },
  { left: '61%', top: '10%', size: 1.9, delay: '2.6s', duration: '4.1s' },
  { left: '72%', top: '64%', size: 2.0, delay: '1.0s', duration: '3.5s' },
  { left: '88%', top: '12%', size: 1.7, delay: '2.4s', duration: '4.5s' },
  { left: '93%', top: '84%', size: 2.1, delay: '0.2s', duration: '4.0s' },
];

const WIRID_RING_RADIUS = 19;
const WIRID_RING_CIRCUMFERENCE = 2 * Math.PI * WIRID_RING_RADIUS;

interface StandByModeOverlayProps {
  open: boolean;
  onClose: () => void;
  shiftCode: ShiftCode;
  shiftTitle: string;
  shiftHours: string;
  nextUp: NextUpAgenda;
  commuteWeather: CommuteWeatherSummary | null;
  quranDoneCount: number;
  quranTotalCount: number;
  todayLabel: string;
  prayerStatus?: NextPrayerStatus | null;
}

interface LiveClockParts {
  hm: string;
  h1: string;
  h2: string;
  m1: string;
  m2: string;
  s1: string;
  s2: string;
  sec: string;
  hourNum: number;
  minNum: number;
  secNum: number;
}

function getLiveWibClock(now: Date = new Date()): LiveClockParts {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    const hh = (map.hour || '00').padStart(2, '0');
    const mm = (map.minute || '00').padStart(2, '0');
    const ss = (map.second || '00').padStart(2, '0');
    return {
      hm: `${hh}:${mm}`,
      h1: hh[0],
      h2: hh[1],
      m1: mm[0],
      m2: mm[1],
      s1: ss[0],
      s2: ss[1],
      sec: ss,
      hourNum: Number(hh) || 0,
      minNum: Number(mm) || 0,
      secNum: Number(ss) || 0,
    };
  } catch {
    return {
      hm: '--:--',
      h1: '-',
      h2: '-',
      m1: '-',
      m2: '-',
      s1: '0',
      s2: '0',
      sec: '00',
      hourNum: 0,
      minNum: 0,
      secNum: 0,
    };
  }
}

export const StandByModeOverlay: React.FC<StandByModeOverlayProps> = ({
  open,
  onClose,
  shiftCode,
  shiftTitle,
  shiftHours,
  nextUp,
  commuteWeather,
  quranDoneCount,
  quranTotalCount,
  todayLabel,
  prayerStatus,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [clock, setClock] = useState<LiveClockParts>(() => getLiveWibClock());
  const [nightRed, setNightRed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [styleMode, setStyleMode] = useState<StandByStyle>(() => {
    try {
      const saved = localStorage.getItem(STANDBY_STYLE_KEY);
      if (saved === 'solar' || saved === 'analog' || saved === 'aurora') return saved;
    } catch {
      // Ignore storage error
    }
    return 'aurora';
  });

  const handleSelectStyle = (next: StandByStyle) => {
    setStyleMode(next);
    try {
      localStorage.setItem(STANDBY_STYLE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };

  useEffect(() => {
    if (!open) return;
    setClock(getLiveWibClock());
    const timer = window.setInterval(() => {
      setClock(getLiveWibClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  // Keep screen awake while StandBy is open if supported by browser
  useEffect(() => {
    if (!open) return;
    let sentinel: { release?: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock?.request) {
          const lock = await nav.wakeLock.request('screen');
          if (cancelled) {
            await lock.release?.();
          } else {
            sentinel = lock;
            setWakeLockActive(true);
          }
        }
      } catch {
        setWakeLockActive(false);
      }
    };

    void requestLock();
    return () => {
      cancelled = true;
      setWakeLockActive(false);
      if (sentinel?.release) {
        void sentinel.release().catch(() => undefined);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => undefined);
      }
    };
  }, [onClose, open]);

  if (!open) return null;

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (overlayRef.current?.requestFullscreen) {
        await overlayRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in embedded/iOS browsers
    }
  };

  const secProgressPct = Math.max(0, Math.min(100, (clock.secNum / 59) * 100));
  const hourAngle = ((clock.hourNum % 12) + clock.minNum / 60) * 30;
  const minAngle = (clock.minNum + clock.secNum / 60) * 6;
  const secAngle = clock.secNum * 6;

  const wiridPct =
    quranTotalCount > 0 ? Math.min(100, Math.round((quranDoneCount / quranTotalCount) * 100)) : 0;
  const wiridOffset = WIRID_RING_CIRCUMFERENCE * (1 - wiridPct / 100);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mode StandBy Jam Meja Ditya Hub"
      className="dh-standby-overlay"
      data-night-red={nightRed ? 'true' : 'false'}
      data-style={styleMode}
    >
      {/* Living Ambient Background Orbs & Twinkling Particles */}
      <div className="dh-standby-ambient" aria-hidden="true">
        <div className="dh-sb-orb dh-sb-orb-a" />
        <div className="dh-sb-orb dh-sb-orb-b" />
        <div className="dh-sb-sparks">
          {SPARK_SEEDS.map((s, idx) => (
            <span
              key={idx}
              className="dh-sb-spark"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
                animationDuration: s.duration,
              }}
            />
          ))}
        </div>
      </div>

      <div className="dh-standby-bar">
        <div className="dh-standby-bar-left">
          <span className="dh-standby-pill">
            <span className="dh-sb-live-dot" aria-hidden="true" />
            Mode StandBy
          </span>
          <span className="dh-standby-sub">
            {wakeLockActive ? 'Layar Tetap Menyala' : 'Jam Meja WIB'}
          </span>
        </div>

        <div className="dh-standby-bar-right">
          <div className="dh-sb-style-switch" role="group" aria-label="Pilih gaya StandBy">
            {STANDBY_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                className="dh-sb-style-btn"
                aria-pressed={styleMode === st.id}
                onClick={() => handleSelectStyle(st.id)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setNightRed((prev) => !prev)}
            aria-pressed={nightRed}
            className="dh-standby-btn"
          >
            {nightRed ? 'Mode Normal' : 'Malam Merah'}
          </button>
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="dh-standby-btn"
          >
            {isFullscreen ? 'Keluar Penuh' : 'Layar Penuh'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="dh-standby-btn dh-standby-btn-close"
          >
            Tutup
          </button>
        </div>
      </div>

      <div className="dh-standby-grid">
        {/* Left Column: Animated Digital or Analog Chronograph Clock */}
        <div className="dh-standby-clock-pane">
          <div className="dh-standby-date">{todayLabel}</div>

          {styleMode === 'analog' ? (
            <div className="dh-sb-analog-wrap">
              <svg
                viewBox="0 0 220 220"
                className="dh-sb-analog-svg"
                role="img"
                aria-label={`Jam analog ${clock.hm}:${clock.sec} WIB`}
              >
                <circle
                  cx="110"
                  cy="110"
                  r="102"
                  fill="rgba(255,255,255,0.03)"
                  stroke="currentColor"
                  strokeOpacity="0.24"
                  strokeWidth="2"
                />
                <circle
                  cx="110"
                  cy="110"
                  r="94"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.08"
                  strokeWidth="1"
                />
                {Array.from({ length: 60 }, (_, idx) => {
                  const isHour = idx % 5 === 0;
                  const angle = idx * 6;
                  return (
                    <line
                      key={idx}
                      x1="110"
                      y1={isHour ? 18 : 22}
                      x2="110"
                      y2={isHour ? 30 : 27}
                      stroke="currentColor"
                      strokeOpacity={isHour ? 0.82 : 0.28}
                      strokeWidth={isHour ? 2.6 : 1.2}
                      strokeLinecap="round"
                      transform={`rotate(${angle} 110 110)`}
                    />
                  );
                })}
                {/* Hour hand */}
                <line
                  x1="110"
                  y1="110"
                  x2="110"
                  y2="60"
                  stroke="currentColor"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  transform={`rotate(${hourAngle} 110 110)`}
                  className="dh-sb-hand"
                />
                {/* Minute hand */}
                <line
                  x1="110"
                  y1="110"
                  x2="110"
                  y2="40"
                  stroke="currentColor"
                  strokeOpacity="0.92"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  transform={`rotate(${minAngle} 110 110)`}
                  className="dh-sb-hand"
                />
                {/* Second hand */}
                <g transform={`rotate(${secAngle} 110 110)`} className="dh-sb-hand-sec">
                  <line
                    x1="110"
                    y1="126"
                    x2="110"
                    y2="29"
                    stroke={nightRed ? '#FF453A' : '#60A5FA'}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
                <circle cx="110" cy="110" r="5.5" fill={nightRed ? '#FF453A' : '#60A5FA'} />
                <circle cx="110" cy="110" r="2.2" fill="#040711" />
              </svg>
              <div className="dh-sb-analog-readout tabular">
                {clock.hm}
                <span className="dh-standby-sec">:{clock.sec}</span>
              </div>
            </div>
          ) : (
            <>
              <div className="dh-standby-clock tabular" aria-label={`${clock.hm}:${clock.sec} WIB`}>
                <span key={`h1-${clock.h1}`} className="dh-sb-digit">{clock.h1}</span>
                <span key={`h2-${clock.h2}`} className="dh-sb-digit">{clock.h2}</span>
                <span className="dh-sb-colon" aria-hidden="true">:</span>
                <span key={`m1-${clock.m1}`} className="dh-sb-digit">{clock.m1}</span>
                <span key={`m2-${clock.m2}`} className="dh-sb-digit">{clock.m2}</span>
                <span className="dh-standby-sec">
                  :<span key={`s1-${clock.s1}`} className="dh-sb-digit-sm">{clock.s1}</span>
                  <span key={`s2-${clock.s2}`} className="dh-sb-digit-sm">{clock.s2}</span>
                </span>
              </div>
              <div className="dh-sb-sec-bar" aria-hidden="true">
                <div className="dh-sb-sec-bar-fill" style={{ width: `${secProgressPct}%` }} />
              </div>
            </>
          )}

          <div className="dh-standby-shift-pill tabular">
            <strong>{shiftCode === 'OFF' ? 'OFF' : `Shift ${shiftCode}`}</strong>
            <span>• {shiftTitle}</span>
            <span>• {shiftHours.includes('WIB') ? shiftHours : `${shiftHours} WIB`}</span>
          </div>
        </div>

        {/* Right Column: Staggered Animated Live Cards */}
        <div className="dh-standby-cards">
          <div className="dh-standby-card" style={{ '--sb-i': 0 } as React.CSSProperties}>
            <div className="dh-standby-eyebrow">
              {nextUp.activeBlock ? 'SEDANG BERLANGSUNG' : 'AGENDA BERIKUTNYA'}
            </div>
            <div className="dh-standby-card-title">
              {nextUp.activeBlock ? nextUp.activeBlock.title : nextUp.nextBlock.title}
            </div>
            <div className="dh-standby-sub tabular">
              {nextUp.activeBlock
                ? `Sisa ${formatDurationId(nextUp.activeRemainingMin)} • Berikutnya ${nextUp.nextBlock.title} (${formatDurationId(nextUp.minutesUntilNext)} lagi)`
                : `${nextUp.isTomorrowNext ? 'Besok ' : 'Mulai '}${nextUp.nextBlock.timeRange} WIB • Dalam ${formatDurationId(nextUp.minutesUntilNext)}`}
            </div>
          </div>

          <div className="dh-standby-card" style={{ '--sb-i': 1 } as React.CSSProperties}>
            <div className="dh-standby-eyebrow">CUACA PILANGSARI</div>
            {commuteWeather ? (
              <div className="dh-sb-card-row">
                <div>
                  <div className="dh-standby-card-title tabular">
                    {commuteWeather.current.tempC}°C • {commuteWeather.current.condition}
                  </div>
                  <div className="dh-standby-sub">{commuteWeather.advice}</div>
                </div>
                <WeatherIcon scene={commuteWeather.current.scene} size={46} animated={!nightRed} />
              </div>
            ) : (
              <div className="dh-standby-sub">Data cuaca Pilangsari sedang dimuat.</div>
            )}
          </div>

          <div className="dh-standby-card" style={{ '--sb-i': 2 } as React.CSSProperties}>
            <div className="dh-sb-card-row">
              <div>
                <div className="dh-standby-eyebrow">WIRID HARIAN</div>
                <div className="dh-standby-card-title tabular">
                  {quranDoneCount}/{quranTotalCount} Selesai Hari Ini
                </div>
                <div className="dh-standby-sub tabular">
                  {prayerStatus
                    ? `Berikutnya ${prayerStatus.nextPrayer.label}${prayerStatus.isTomorrowNext ? ' (besok)' : ''} ${prayerStatus.nextPrayer.timeLabel} WIB (${formatDurationId(prayerStatus.minutesUntilNext)} lagi)`
                    : "Al-Waqi'ah (pagi) • Al-Mulk & 3 Ayat Al-Baqarah (malam)"}
                </div>
              </div>
              <div className="dh-sb-wirid-ring-wrap" aria-label={`Progres wirid ${wiridPct} persen`}>
                <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                  <circle
                    cx="24"
                    cy="24"
                    r={WIRID_RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.18"
                    strokeWidth="4.2"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r={WIRID_RING_RADIUS}
                    fill="none"
                    stroke={nightRed ? '#FF453A' : wiridPct >= 100 ? '#34D399' : '#60A5FA'}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeDasharray={WIRID_RING_CIRCUMFERENCE}
                    strokeDashoffset={wiridOffset}
                    transform="rotate(-90 24 24)"
                    className="dh-sb-wirid-progress"
                  />
                </svg>
                <span className="dh-sb-wirid-pct tabular">{wiridPct}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

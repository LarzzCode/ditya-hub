import React, { useEffect, useRef, useState } from 'react';
import { WeatherIcon } from './WeatherIcon';
import type { CommuteWeatherSummary } from '../lib/commuteWeather';
import { formatDurationId, type NextUpAgenda, type ShiftCode } from '../lib/shiftEngine';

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
}

function getLiveWibClock(now: Date = new Date()): {
  hm: string;
  sec: string;
} {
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
    return {
      hm: `${map.hour || '00'}:${map.minute || '00'}`,
      sec: map.second || '00',
    };
  } catch {
    return { hm: '--:--', sec: '00' };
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
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [clock, setClock] = useState(() => getLiveWibClock());
  const [nightRed, setNightRed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);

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

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mode StandBy Jam Meja Ditya Hub"
      className="dh-standby-overlay"
      data-night-red={nightRed ? 'true' : 'false'}
    >
      <div className="dh-standby-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <span className="dh-standby-pill">Mode StandBy</span>
          <span className="dh-standby-sub">
            {wakeLockActive ? 'Layar Tetap Menyala' : 'Jam Meja WIB'}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            onClick={() => setNightRed((prev) => !prev)}
            aria-pressed={nightRed}
            className="dh-standby-btn"
          >
            {nightRed ? 'Mode Normal' : 'Mode Malam Merah'}
          </button>
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="dh-standby-btn"
          >
            {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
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
        {/* Left Column: Giant Desk Clock & Shift Badge */}
        <div className="dh-standby-clock-pane">
          <div className="dh-standby-date">{todayLabel}</div>
          <div className="dh-standby-clock tabular">
            <span>{clock.hm}</span>
            <span className="dh-standby-sec">:{clock.sec}</span>
          </div>
          <div className="dh-standby-shift-pill tabular">
            <strong>{shiftCode === 'OFF' ? 'OFF' : `Shift ${shiftCode}`}</strong>
            <span>• {shiftTitle}</span>
            <span>• {shiftHours} WIB</span>
          </div>
        </div>

        {/* Right Column: Live Agenda, Pilangsari Weather & Wirid */}
        <div className="dh-standby-cards">
          <div className="dh-standby-card">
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

          <div className="dh-standby-card">
            <div className="dh-standby-eyebrow">CUACA PILANGSARI</div>
            {commuteWeather ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                <div>
                  <div className="dh-standby-card-title tabular">
                    {commuteWeather.current.tempC}°C • {commuteWeather.current.condition}
                  </div>
                  <div className="dh-standby-sub">
                    {commuteWeather.advice}
                  </div>
                </div>
                <WeatherIcon scene={commuteWeather.current.scene} size={46} animated={!nightRed} />
              </div>
            ) : (
              <div className="dh-standby-sub">Data cuaca Pilangsari sedang dimuat.</div>
            )}
          </div>

          <div className="dh-standby-card">
            <div className="dh-standby-eyebrow">WIRID HARIAN</div>
            <div className="dh-standby-card-title tabular">
              {quranDoneCount}/{quranTotalCount} Selesai Hari Ini
            </div>
            <div className="dh-standby-sub">
              Al-Waqi'ah (pagi) • Al-Mulk &amp; 3 Ayat Al-Baqarah (malam)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

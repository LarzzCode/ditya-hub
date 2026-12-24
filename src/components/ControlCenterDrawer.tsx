import React, { useEffect, useState } from 'react';
import { triggerTelegramBriefing } from '../lib/ecosystemData';
import type { TapticKind, TapticMode } from '../lib/tapticEngine';

interface ControlCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  isStealth: boolean;
  onToggleStealth: () => void;
  schemePref: 'system' | 'light' | 'dark';
  schemeLabel: string;
  onCycleScheme: () => void;
  tapticMode: TapticMode;
  onCycleTaptic: () => void;
  privacyLockEnabled: boolean;
  onLockOrOpenPrivacy: () => void;
  onOpenStandby: () => void;
  onOpenDrop: () => void;
  onOpenSpotlight: () => void;
  shiftTitle: string;
  shiftHours: string;
  weatherSummary: string;
  onTriggerTaptic: (kind: TapticKind) => void;
}

export const ControlCenterDrawer: React.FC<ControlCenterDrawerProps> = ({
  open,
  onClose,
  isStealth,
  onToggleStealth,
  schemePref,
  schemeLabel,
  onCycleScheme,
  tapticMode,
  onCycleTaptic,
  privacyLockEnabled,
  onLockOrOpenPrivacy,
  onOpenStandby,
  onOpenDrop,
  onOpenSpotlight,
  shiftTitle,
  shiftHours,
  weatherSummary,
  onTriggerTaptic,
}) => {
  const [tgBusy, setTgBusy] = useState<'finance_recap' | 'weekly_wrapped' | null>(null);
  const [tgNotice, setTgNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open) {
      setTgNotice(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const tapticShortLabel =
    tapticMode === 'all' ? 'Getar + Audio' : tapticMode === 'haptic_only' ? 'Getar Saja' : 'Mati';
  const tapticOn = tapticMode !== 'off';

  const handleSendTelegram = async (mode: 'finance_recap' | 'weekly_wrapped') => {
    if (tgBusy) return;
    onTriggerTaptic('tap');
    setTgBusy(mode);
    setTgNotice(null);
    try {
      await triggerTelegramBriefing(mode);
      onTriggerTaptic('success');
      setTgNotice({
        tone: 'ok',
        text:
          mode === 'finance_recap'
            ? 'Rekap transaksi harian terkirim ke Telegram.'
            : 'Sunday Wrapped 7 hari terkirim ke Telegram.',
      });
    } catch (err) {
      onTriggerTaptic('error');
      setTgNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim laporan ke Telegram.',
      });
    } finally {
      setTgBusy(null);
    }
  };

  return (
    <div
      className="dh-cc-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onTriggerTaptic('tap');
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Control Center Ditya Hub"
        className="dh-cc-panel"
      >
        <div className="dh-cc-head">
          <div>
            <span className="dh-cc-kicker">Control Center</span>
            <h2 className="dh-cc-title">Aksi Cepat Ditya Hub</h2>
          </div>
          <button
            type="button"
            className="ios-round-btn dh-cc-close-btn"
            aria-label="Tutup Control Center"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M5 5L15 15M15 5L5 15"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Live Status Strip */}
        <div className="dh-cc-status-strip">
          <div className="dh-cc-status-meta">
            <span className="dh-cc-status-shift">{shiftTitle}</span>
            <span className="dh-cc-status-sub">
              {shiftHours} · {weatherSummary}
            </span>
          </div>
          <a
            href="/jadwal-wh"
            className="dh-cc-portal-link"
            onClick={() => onTriggerTaptic('tap')}
          >
            Portal WH
          </a>
        </div>

        {/* 2x2 Quick Toggle Tiles */}
        <div className="dh-cc-tile-grid" role="group" aria-label="Toggle kontrol cepat">
          <button
            type="button"
            className="dh-cc-tile"
            aria-pressed={isStealth}
            data-tone="cobalt"
            onClick={() => {
              onTriggerTaptic('toggle');
              onToggleStealth();
            }}
          >
            <span className="dh-cc-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                {isStealth ? (
                  <path
                    d="M3 3L17 17M8.5 8.6A2 2 0 0011.4 11.5M4.2 6.4C2.9 7.5 2 9 2 10c1.6 3.5 4.8 5.5 8 5.5 1.4 0 2.8-.4 4-1.1M10 4.5c3.2 0 6.4 2 8 5.5-.5 1.1-1.3 2.2-2.3 3.1"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <path
                      d="M2 10c1.6-3.5 4.8-5.5 8-5.5s6.4 2 8 5.5c-1.6 3.5-4.8 5.5-8 5.5S3.6 13.5 2 10z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </>
                )}
              </svg>
            </span>
            <span className="dh-cc-tile-label">Stealth Saldo</span>
            <span className="dh-cc-tile-state">{isStealth ? 'Disensor' : 'Tampil'}</span>
          </button>

          <button
            type="button"
            className="dh-cc-tile"
            aria-pressed={schemePref !== 'dark'}
            data-tone="amber"
            onClick={() => {
              onTriggerTaptic('toggle');
              onCycleScheme();
            }}
          >
            <span className="dh-cc-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                {schemePref === 'light' ? (
                  <>
                    <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
                    <path
                      d="M10 2.3V4.2M10 15.8V17.7M2.3 10H4.2M15.8 10H17.7M4.5 4.5L5.9 5.9M14.1 14.1L15.5 15.5M15.5 4.5L14.1 5.9M5.9 14.1L4.5 15.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <path
                    d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </span>
            <span className="dh-cc-tile-label">Tema Layar</span>
            <span className="dh-cc-tile-state">{schemeLabel}</span>
          </button>

          <button
            type="button"
            className="dh-cc-tile"
            aria-pressed={tapticOn}
            data-tone="violet"
            onClick={() => {
              onTriggerTaptic('toggle');
              onCycleTaptic();
            }}
          >
            <span className="dh-cc-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <rect x="7" y="4.2" width="6" height="11.6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M4.2 7.2C3.3 8.8 3.3 11.2 4.2 12.8M15.8 7.2C16.7 8.8 16.7 11.2 15.8 12.8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="dh-cc-tile-label">Taptic Engine</span>
            <span className="dh-cc-tile-state">{tapticShortLabel}</span>
          </button>

          <button
            type="button"
            className="dh-cc-tile"
            aria-pressed={privacyLockEnabled}
            data-tone="emerald"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onLockOrOpenPrivacy();
            }}
          >
            <span className="dh-cc-tile-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <rect x="4.5" y="9" width="11" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="dh-cc-tile-label">
              {privacyLockEnabled ? 'Kunci Layar' : 'Atur Kunci'}
            </span>
            <span className="dh-cc-tile-state">
              {privacyLockEnabled ? 'Ketuk Kunci' : 'Nonaktif'}
            </span>
          </button>
        </div>

        {/* 3 Quick Launch Pills */}
        <div className="dh-cc-launch-row" role="group" aria-label="Pintasan cepat">
          <button
            type="button"
            className="dh-cc-launch-btn"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenStandby();
            }}
          >
            StandBy
          </button>
          <button
            type="button"
            className="dh-cc-launch-btn"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenDrop();
            }}
          >
            Drop / Continuity
          </button>
          <button
            type="button"
            className="dh-cc-launch-btn"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenSpotlight();
            }}
          >
            Spotlight
          </button>
        </div>

        {/* Instant Telegram Actions */}
        <div className="dh-cc-tg-box">
          <span className="dh-cc-section-label">Laporan Instan Telegram (@DityaHub_Bot)</span>
          <div className="dh-cc-tg-grid">
            <button
              type="button"
              disabled={tgBusy !== null}
              className="dh-btn dh-btn-primary dh-cc-tg-btn"
              onClick={() => void handleSendTelegram('finance_recap')}
            >
              {tgBusy === 'finance_recap' ? 'Mengirim...' : 'Rekap Transaksi'}
            </button>
            <button
              type="button"
              disabled={tgBusy !== null}
              className="dh-btn dh-cc-tg-btn"
              onClick={() => void handleSendTelegram('weekly_wrapped')}
            >
              {tgBusy === 'weekly_wrapped' ? 'Mengirim...' : 'Sunday Wrapped'}
            </button>
          </div>
          {tgNotice ? (
            <p
              className="dh-cc-notice"
              data-tone={tgNotice.tone}
              role="status"
              aria-live="polite"
            >
              {tgNotice.text}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};

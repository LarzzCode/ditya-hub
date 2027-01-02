import React, { useEffect, useState } from 'react';
import { triggerTelegramBriefing } from '../lib/ecosystemData';
import type { TapticKind, TapticMode } from '../lib/tapticEngine';
import {
  getKeepAwakeMode,
  getNativeDeviceModel,
  getNativeServiceStatus,
  isBatteryOptimizationIgnored,
  isEmbeddedDashboardApk,
  requestIgnoreBatteryOptimizations,
  setKeepAwakeMode,
  triggerNativeApkUpdateCheck,
  type EffectivePerfMode,
  type KeepAwakeMode,
} from '../lib/deviceProfileEngine';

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
  onOpenFocusTimer: () => void;
  onOpenPrivacySettings: () => void;
  onOpenTelegramBot: () => void;
  onOpenQuickTransaction: () => void;
  shiftTitle: string;
  shiftHours: string;
  weatherSummary: string;
  onTriggerTaptic: (kind: TapticKind) => void;
  perfMode?: EffectivePerfMode;
  onChangePerfMode?: (mode: EffectivePerfMode) => void;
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
  onOpenFocusTimer,
  onOpenPrivacySettings,
  onOpenTelegramBot,
  onOpenQuickTransaction,
  shiftTitle,
  shiftHours,
  weatherSummary,
  onTriggerTaptic,
  perfMode = 'full',
  onChangePerfMode,
}) => {
  const [tgBusy, setTgBusy] = useState<'finance_recap' | 'weekly_wrapped' | null>(null);
  const [tgNotice, setTgNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [keepAwake, setKeepAwake] = useState<KeepAwakeMode>(() => getKeepAwakeMode());
  const [pingBusy, setPingBusy] = useState(false);
  const [embedNotice, setEmbedNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const isNativeApk = isEmbeddedDashboardApk();
  const serviceStatus = open && isNativeApk ? getNativeServiceStatus() : null;
  const batteryIgnored = open && isNativeApk ? (serviceStatus?.batteryOptIgnored ?? isBatteryOptimizationIgnored()) : false;
  const deviceLabel = isNativeApk ? getNativeDeviceModel() : 'Mode Web Dashboard';

  useEffect(() => {
    if (!open) {
      setTgNotice(null);
      setEmbedNotice(null);
      return;
    }
    setKeepAwake(getKeepAwakeMode());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const handleSelectKeepAwake = (mode: KeepAwakeMode) => {
    onTriggerTaptic('toggle');
    setKeepAwake(mode);
    setKeepAwakeMode(mode);
    const label =
      mode === 'charging' ? 'Layar menyala saat mengisi daya.' : mode === 'always' ? 'Layar selalu menyala saat dashboard terbuka.' : 'Pengaturan layar kembali ke otomatis.';
    setEmbedNotice({ tone: 'ok', text: label });
  };

  const handleTestRealtimePing = async () => {
    if (pingBusy) return;
    onTriggerTaptic('tap');
    setPingBusy(true);
    setEmbedNotice(null);
    try {
      const res = await fetch('/api/realtime-feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping_test' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onTriggerTaptic('success');
      setEmbedNotice({
        tone: 'ok',
        text: isNativeApk
          ? 'Sinyal tes terkirim. Notifikasi realtime akan segera muncul.'
          : 'Sinyal tes terkirim ke feed realtime Ditya Hub.',
      });
    } catch {
      onTriggerTaptic('error');
      setEmbedNotice({
        tone: 'err',
        text: 'Gagal mengirim sinyal tes realtime. Periksa koneksi jaringan.',
      });
    } finally {
      setPingBusy(false);
    }
  };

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
          <h2 className="dh-cc-title">Control Center</h2>
          <button
            type="button"
            className="ios-round-btn dh-cc-close-btn"
            aria-label="Tutup Control Center"
            title="Tutup Control Center"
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
            aria-label="Buka Portal Jadwal WH"
            title="Buka Portal Jadwal WH"
            onClick={() => onTriggerTaptic('tap')}
          >
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="3" y="4.2" width="14" height="12.6" rx="2.4" stroke="currentColor" strokeWidth="1.7" />
              <path
                d="M3 8.2H17M7 2.8V5.6M13 2.8V5.6"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
            <span>Portal WH</span>
          </a>
        </div>

        {/* 4-Column Icon Toggle Circles */}
        <div className="dh-cc-toggle-grid" role="group" aria-label="Toggle kontrol cepat">
          <button
            type="button"
            className="dh-cc-icon-toggle"
            aria-pressed={isStealth}
            aria-label={`Stealth Saldo: ${isStealth ? 'Disensor' : 'Tampil'}`}
            title={`Stealth Saldo: ${isStealth ? 'Disensor' : 'Tampil'}`}
            data-tone="cobalt"
            onClick={() => {
              onTriggerTaptic('toggle');
              onToggleStealth();
            }}
          >
            <span className="dh-cc-circle-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                {isStealth ? (
                  <path
                    d="M3 3L17 17M8.5 8.6A2 2 0 0011.4 11.5M4.2 6.4C2.9 7.5 2 9 2 10c1.6 3.5 4.8 5.5 8 5.5 1.4 0 2.8-.4 4-1.1M10 4.5c3.2 0 6.4 2 8 5.5-.5 1.1-1.3 2.2-2.3 3.1"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <path
                      d="M2 10c1.6-3.5 4.8-5.5 8-5.5s6.4 2 8 5.5c-1.6 3.5-4.8 5.5-8 5.5S3.6 13.5 2 10z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                    />
                    <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.75" />
                  </>
                )}
              </svg>
            </span>
            <span className="dh-cc-micro-label">Stealth</span>
          </button>

          <button
            type="button"
            className="dh-cc-icon-toggle"
            aria-pressed={schemePref !== 'dark'}
            aria-label={`Tema Layar: ${schemeLabel}`}
            title={`Tema Layar: ${schemeLabel}`}
            data-tone="amber"
            onClick={() => {
              onTriggerTaptic('toggle');
              onCycleScheme();
            }}
          >
            <span className="dh-cc-circle-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                {schemePref === 'light' ? (
                  <>
                    <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.75" />
                    <path
                      d="M10 2.3V4.2M10 15.8V17.7M2.3 10H4.2M15.8 10H17.7M4.5 4.5L5.9 5.9M14.1 14.1L15.5 15.5M15.5 4.5L14.1 5.9M5.9 14.1L4.5 15.5"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <path
                    d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </span>
            <span className="dh-cc-micro-label">Tema</span>
          </button>

          <button
            type="button"
            className="dh-cc-icon-toggle"
            aria-pressed={tapticOn}
            aria-label={`Taptic Engine: ${tapticShortLabel}`}
            title={`Taptic Engine: ${tapticShortLabel}`}
            data-tone="violet"
            onClick={() => {
              onTriggerTaptic('toggle');
              onCycleTaptic();
            }}
          >
            <span className="dh-cc-circle-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="7" y="4.2" width="6" height="11.6" rx="1.8" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="M4.2 7.2C3.3 8.8 3.3 11.2 4.2 12.8M15.8 7.2C16.7 8.8 16.7 11.2 15.8 12.8"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="dh-cc-micro-label">Taptic</span>
          </button>

          <button
            type="button"
            className="dh-cc-icon-toggle"
            aria-pressed={privacyLockEnabled}
            aria-label={privacyLockEnabled ? 'Kunci layar sekarang' : 'Atur kunci privasi'}
            title={privacyLockEnabled ? 'Kunci layar sekarang' : 'Atur kunci privasi'}
            data-tone="emerald"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onLockOrOpenPrivacy();
            }}
          >
            <span className="dh-cc-circle-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="4.5" y="9" width="11" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="dh-cc-micro-label">Kunci</span>
          </button>
        </div>

        {/* 3x2 Icon-First Quick Launch Squircle Tiles */}
        <div className="dh-cc-launch-grid" role="group" aria-label="Pintasan alat cepat">
          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Mode StandBy"
            title="Mode StandBy"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenStandby();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.7" />
              <path d="M10 6.2V10L12.6 11.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="dh-cc-micro-label">StandBy</span>
          </button>

          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Ditya Drop"
            title="Ditya Drop"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenDrop();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 3.2V11.8M10 11.8L6.8 8.6M10 11.8L13.2 8.6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M3.6 12.6V14.4A2.2 2.2 0 005.8 16.6H14.2A2.2 2.2 0 0016.4 14.4V12.6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            <span className="dh-cc-micro-label">Drop</span>
          </button>

          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Pencarian Spotlight"
            title="Spotlight"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenSpotlight();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="5.3" stroke="currentColor" strokeWidth="1.75" />
              <path d="M13 13L16.5 16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
            <span className="dh-cc-micro-label">Cari</span>
          </button>

          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Focus Timer"
            title="Focus Timer"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenFocusTimer();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M7.8 2.8H12.2M10 2.8V5.2M14.7 6.3L16.1 4.9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              <circle cx="10" cy="11.2" r="5.8" stroke="currentColor" strokeWidth="1.7" />
              <path d="M10 8.5V11.2L12 12.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="dh-cc-micro-label">Fokus</span>
          </button>

          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Pengaturan Privasi"
            title="Pengaturan Privasi"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenPrivacySettings();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 2.8L15.8 5.2V9.6C15.8 13.2 13.4 16 10 17.2C6.6 16 4.2 13.2 4.2 9.6V5.2L10 2.8Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path d="M7.6 10L9.3 11.7L12.6 8.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="dh-cc-micro-label">Privasi</span>
          </button>

          <button
            type="button"
            className="dh-cc-launch-tile"
            aria-label="Buka Pengaturan Bot Telegram"
            title="Bot Telegram"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenTelegramBot();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M17.2 3.8L2.8 9.6L8.2 11.5L10.3 16.6L13.1 13.1L16.2 15.6L17.2 3.8Z"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinejoin="round"
              />
              <path d="M8.2 11.5L14.4 6.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
            </svg>
            <span className="dh-cc-micro-label">Bot</span>
          </button>
        </div>

        {/* Instant Quick Finance & Telegram Actions */}
        <div className="dh-cc-tg-box">
          <button
            type="button"
            aria-label="Catat transaksi cepat ke Lar Finance"
            title="Catat Transaksi Cepat"
            className="dh-btn dh-btn-primary dh-cc-quick-catat-btn"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose();
              onOpenQuickTransaction();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2.8" y="4.8" width="14.4" height="10.4" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
              <path d="M10 7.4V12.6M7.4 10H12.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>Catat Transaksi Cepat</span>
          </button>
          <div className="dh-cc-tg-grid" role="group" aria-label="Laporan instan Telegram">
            <button
              type="button"
              disabled={tgBusy !== null}
              aria-label="Kirim rekap transaksi harian ke Telegram"
              title="Kirim Rekap Transaksi ke @DityaHub_Bot"
              className="dh-btn dh-btn-primary dh-cc-tg-btn"
              onClick={() => void handleSendTelegram('finance_recap')}
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M5 3.4H15V16.8L12.5 15.2L10 16.8L7.5 15.2L5 16.8V3.4Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path d="M7.6 7.4H12.4M7.6 10.6H11.2" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
              </svg>
              <span>{tgBusy === 'finance_recap' ? 'Kirim...' : 'Transaksi'}</span>
            </button>
            <button
              type="button"
              disabled={tgBusy !== null}
              aria-label="Kirim Sunday Wrapped 7 hari ke Telegram"
              title="Kirim Sunday Wrapped ke @DityaHub_Bot"
              className="dh-btn dh-cc-tg-btn"
              onClick={() => void handleSendTelegram('weekly_wrapped')}
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M4.2 15.8V11.4M8.1 15.8V7.2M11.9 15.8V9.4M15.8 15.8V4.6"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
              <span>{tgBusy === 'weekly_wrapped' ? 'Kirim...' : 'Wrapped'}</span>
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

        {/* Embedded Dashboard Control Panel (Samsung J2 Core & Realtime Notifications) */}
        <div className="dh-cc-embed-box" role="region" aria-label="Panel Dashboard Tertanam">
          <div className="dh-cc-embed-head">
            <span className="dh-cc-embed-title">Panel Dashboard Tertanam</span>
            <span
              className="dh-cc-embed-badge"
              data-tone={isNativeApk && serviceStatus && !serviceStatus.running ? 'warn' : 'ok'}
            >
              {isNativeApk
                ? serviceStatus?.running
                  ? 'Servis 24/7 Aktif'
                  : 'Memulai Servis'
                : 'Realtime Web'}
            </span>
          </div>
          <p className="dh-cc-embed-meta">
            Perangkat: {deviceLabel}
            {serviceStatus?.versionName ? ` · v${serviceStatus.versionName}` : ''}
          </p>

          <div className="dh-cc-embed-row">
            <span className="dh-cc-embed-label">Profil Animasi</span>
            <div className="dh-cc-embed-seg" role="group" aria-label="Pilih profil animasi">
              <button
                type="button"
                className="dh-cc-seg-btn"
                aria-pressed={perfMode === 'lite'}
                onClick={() => {
                  onTriggerTaptic('toggle');
                  onChangePerfMode?.('lite');
                }}
              >
                Hemat GPU
              </button>
              <button
                type="button"
                className="dh-cc-seg-btn"
                aria-pressed={perfMode === 'full'}
                onClick={() => {
                  onTriggerTaptic('toggle');
                  onChangePerfMode?.('full');
                }}
              >
                Penuh
              </button>
            </div>
          </div>

          <div className="dh-cc-embed-row">
            <span className="dh-cc-embed-label">Layar Menyala</span>
            <div className="dh-cc-embed-seg" role="group" aria-label="Mode layar tetap menyala">
              <button
                type="button"
                className="dh-cc-seg-btn"
                aria-pressed={keepAwake === 'charging'}
                onClick={() => handleSelectKeepAwake('charging')}
              >
                Cas
              </button>
              <button
                type="button"
                className="dh-cc-seg-btn"
                aria-pressed={keepAwake === 'always'}
                onClick={() => handleSelectKeepAwake('always')}
              >
                Selalu
              </button>
              <button
                type="button"
                className="dh-cc-seg-btn"
                aria-pressed={keepAwake === 'off'}
                onClick={() => handleSelectKeepAwake('off')}
              >
                Auto
              </button>
            </div>
          </div>

          <div className="dh-cc-embed-actions">
            <button
              type="button"
              disabled={pingBusy}
              className="dh-btn dh-btn-primary dh-cc-span-2"
              onClick={() => void handleTestRealtimePing()}
            >
              {pingBusy ? 'Mengirim tes...' : 'Tes Notif Realtime'}
            </button>
            {isNativeApk ? (
              <>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    requestIgnoreBatteryOptimizations();
                  }}
                >
                  {batteryIgnored ? 'Baterai Bebas ✓' : 'Anti-Mati Baterai'}
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    triggerNativeApkUpdateCheck();
                  }}
                >
                  Cek Update APK
                </button>
              </>
            ) : null}
          </div>

          {embedNotice ? (
            <p
              className="dh-cc-notice"
              data-tone={embedNotice.tone}
              role="status"
              aria-live="polite"
            >
              {embedNotice.text}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};

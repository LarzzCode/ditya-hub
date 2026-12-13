import React, { useCallback, useEffect, useState } from 'react';
import {
  verifyBiometricPasskey,
  verifyPinAgainstConfig,
  type PrivacyLockConfig,
} from '../lib/privacyLock';
import type { LockScreenWidgetsModel } from '../lib/lockScreenWidgets';
import type { TapticKind } from '../lib/tapticEngine';
import { WeatherIcon } from './WeatherIcon';

interface PrivacyLockScreenProps {
  config: PrivacyLockConfig;
  widgets: LockScreenWidgetsModel;
  onUnlocked: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PrivacyLockScreen: React.FC<PrivacyLockScreenProps> = ({
  config,
  widgets,
  onUnlocked,
  onTriggerTaptic,
}) => {
  const [enteredPin, setEnteredPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  const attemptVerifyPin = useCallback(
    async (candidate: string) => {
      if (verifying || candidate.length === 0) return;
      setVerifying(true);
      try {
        const ok = await verifyPinAgainstConfig(candidate, config);
        if (ok) {
          onTriggerTaptic('success');
          setEnteredPin('');
          setErrorMsg(null);
          onUnlocked();
        } else {
          onTriggerTaptic('error');
          setEnteredPin('');
          setErrorMsg('PIN salah. Silakan coba lagi.');
          setShakeTick((prev) => prev + 1);
        }
      } finally {
        setVerifying(false);
      }
    },
    [config, onTriggerTaptic, onUnlocked, verifying]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (verifying) return;
      onTriggerTaptic('tap');
      setErrorMsg(null);
      setEnteredPin((prev) => {
        if (prev.length >= config.pinLength) return prev;
        const next = `${prev}${digit}`;
        if (next.length === config.pinLength) {
          void attemptVerifyPin(next);
        }
        return next;
      });
    },
    [attemptVerifyPin, config.pinLength, onTriggerTaptic, verifying]
  );

  const handleBackspace = useCallback(() => {
    if (verifying) return;
    onTriggerTaptic('tap');
    setErrorMsg(null);
    setEnteredPin((prev) => prev.slice(0, -1));
  }, [onTriggerTaptic, verifying]);

  const handleClear = useCallback(() => {
    if (verifying) return;
    onTriggerTaptic('tap');
    setErrorMsg(null);
    setEnteredPin('');
  }, [onTriggerTaptic, verifying]);

  const handleBiometricUnlock = useCallback(async () => {
    if (!config.biometricCredentialId || bioBusy) return;
    setBioBusy(true);
    setErrorMsg(null);
    try {
      const ok = await verifyBiometricPasskey(config.biometricCredentialId);
      if (ok) {
        onTriggerTaptic('success');
        onUnlocked();
      } else {
        onTriggerTaptic('error');
        setErrorMsg('Verifikasi biometrik gagal. Gunakan PIN cadangan.');
      }
    } catch {
      onTriggerTaptic('error');
      setErrorMsg('Pemindaian biometrik dibatalkan. Masukkan PIN untuk membuka.');
    } finally {
      setBioBusy(false);
    }
  }, [bioBusy, config.biometricCredentialId, onTriggerTaptic, onUnlocked]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && enteredPin.length >= 4) {
        e.preventDefault();
        void attemptVerifyPin(enteredPin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attemptVerifyPin, enteredPin, handleBackspace, handleDigitPress]);

  const shiftScale = Math.max(0.04, Math.min(1, widgets.shiftWidget.progressPercent / 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Layar kunci privasi Ditya Hub"
      className="dh-lock-overlay"
    >
      <div className="dh-lock-stage">
        <div className="dh-lock-glance">
          <div className="dh-lock-date-pill">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="4.5" y="9" width="11" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
              <path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <span>{widgets.dateHeader}</span>
            <span className="dh-lock-date-sep" aria-hidden="true">•</span>
            <span className="dh-lock-sky-tag">{widgets.atmosphereTag}</span>
          </div>

          <div className="dh-lock-clock tabular" aria-label={`Pukul ${widgets.clockDisplay} WIB`}>
            {widgets.clockDisplay}
          </div>

          <section className="dh-lock-widgets" aria-label="Ringkasan sekilas layar kunci">
            <div className="dh-lock-widget-primary">
              <div className="dh-lock-widget-top">
                <span className="dh-lock-widget-kicker">Agenda &amp; Shift</span>
                <span
                  className="dh-lock-widget-badge tabular"
                  data-tone={widgets.shiftWidget.tone}
                >
                  {widgets.shiftWidget.badge}
                </span>
              </div>
              <div className="dh-lock-widget-title">{widgets.shiftWidget.headline}</div>
              <div className="dh-lock-widget-sub tabular">{widgets.shiftWidget.countdownText}</div>
              <div className="dh-lock-widget-track" aria-hidden="true">
                <span
                  className="dh-lock-widget-fill"
                  data-tone={widgets.shiftWidget.tone}
                  style={{ transform: `scaleX(${shiftScale})` }}
                />
              </div>
            </div>

            <div className="dh-lock-widget-pair">
              <div
                className="dh-lock-widget-tile"
                aria-busy={widgets.weatherWidget.state === 'loading' ? 'true' : undefined}
              >
                <div className="dh-lock-tile-head">
                  <WeatherIcon
                    scene={widgets.weatherWidget.scene}
                    size={26}
                    animated={widgets.weatherWidget.state === 'ready'}
                  />
                  <span className="dh-lock-tile-kicker">Cuaca Rute</span>
                </div>
                <div className="dh-lock-tile-val tabular">{widgets.weatherWidget.tempAndCond}</div>
                <div
                  className="dh-lock-tile-sub tabular"
                  data-tone={widgets.weatherWidget.tone}
                >
                  {widgets.weatherWidget.advisory}
                </div>
              </div>

              <div className="dh-lock-widget-tile">
                <div className="dh-lock-tile-quran-row">
                  <div className="dh-lock-ring-wrap" aria-hidden="true">
                    <svg className="dh-lock-ring-svg" width="38" height="38" viewBox="0 0 38 38">
                      <circle
                        className="dh-lock-ring-track"
                        cx="19"
                        cy="19"
                        r="15"
                        fill="none"
                        strokeWidth="3.4"
                      />
                      <circle
                        className="dh-lock-ring-fill"
                        data-done={widgets.quranWidget.allDone ? 'true' : 'false'}
                        cx="19"
                        cy="19"
                        r="15"
                        fill="none"
                        strokeWidth="3.4"
                        strokeLinecap="round"
                        strokeDasharray={widgets.quranWidget.ringCircumference}
                        strokeDashoffset={widgets.quranWidget.ringDashOffset}
                      />
                    </svg>
                    <span className="dh-lock-ring-label tabular">
                      {widgets.quranWidget.ratioLabel}
                    </span>
                  </div>
                  <div style={{ minInlineSize: 0 }}>
                    <div className="dh-lock-tile-val">{widgets.quranWidget.headline}</div>
                    <div className="dh-lock-tile-sub tabular">{widgets.quranWidget.sublabel}</div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="dh-lock-card">
          <div className="dh-lock-header">
            <span className="ios-monogram" aria-hidden="true">
              DH
            </span>
            <div>
              <h1 className="dh-lock-title">Ditya Hub Terkunci</h1>
              <p className="dh-lock-guard-note">
                Saldo, Drop &amp; data pribadi terlindungi PIN
              </p>
            </div>
          </div>

          <div
            key={shakeTick}
            className={`dh-lock-dots ${shakeTick > 0 ? 'dh-lock-shake' : ''}`}
            aria-label={`${enteredPin.length} dari ${config.pinLength} digit PIN terisi`}
          >
            {Array.from({ length: config.pinLength }).map((_, idx) => (
              <span
                key={idx}
                className="dh-lock-dot"
                data-filled={idx < enteredPin.length ? 'true' : 'false'}
              />
            ))}
          </div>

          {errorMsg ? (
            <div
              className="dh-person-sub"
              role="alert"
              style={{ color: 'var(--danger-tint-text)', textAlign: 'center', fontWeight: 700 }}
            >
              {errorMsg}
            </div>
          ) : (
            <div className="dh-person-sub" style={{ textAlign: 'center' }}>
              Masukkan {config.pinLength} digit PIN untuk membuka ruang kendali
            </div>
          )}

          {config.biometricCredentialId ? (
            <button
              type="button"
              disabled={bioBusy}
              onClick={() => void handleBiometricUnlock()}
              className="dh-btn dh-btn-primary"
              style={{ inlineSize: '100%' }}
            >
              {bioBusy ? 'Memverifikasi biometrik...' : `Buka dengan ${config.biometricLabel}`}
            </button>
          ) : null}

          <div className="dh-keypad-grid" role="group" aria-label="Papan tombol PIN">
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigitPress(digit)}
                className="dh-keypad-btn tabular"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="dh-keypad-btn dh-keypad-btn-action"
            >
              Kosongkan
            </button>
            <button
              type="button"
              onClick={() => handleDigitPress('0')}
              className="dh-keypad-btn tabular"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="dh-keypad-btn dh-keypad-btn-action"
            >
              Hapus
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  verifyBiometricPasskey,
  verifyPinAgainstConfig,
  type PrivacyLockConfig,
} from '../lib/privacyLock';
import type { TapticKind } from '../lib/tapticEngine';

interface PrivacyLockScreenProps {
  config: PrivacyLockConfig;
  timeLabel: string;
  dateLabel: string;
  onUnlocked: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PrivacyLockScreen: React.FC<PrivacyLockScreenProps> = ({
  config,
  timeLabel,
  dateLabel,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Layar kunci privasi Ditya Hub"
      className="dh-lock-overlay"
    >
      <div className="dh-lock-card">
        <div className="dh-lock-header">
          <span className="ios-monogram" aria-hidden="true">
            DH
          </span>
          <h1 className="dh-lock-title">Ditya Hub Terkunci</h1>
          <p className="dh-person-sub tabular" style={{ margin: 0 }}>
            {dateLabel} • {timeLabel}
          </p>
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
          <div className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)', textAlign: 'center', fontWeight: 680 }}>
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
  );
};

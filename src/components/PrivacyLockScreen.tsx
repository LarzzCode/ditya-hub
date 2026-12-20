import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  authenticateWithCloudPasskey,
  detectLockDeviceProfile,
  detectPasskeyCapabilities,
  prefetchCloudPasskeyAuth,
  recordPinUnlockAudit,
  reportPinIntrusionAttempt,
  shouldAutoPromptBiometricForDevice,
  verifyBiometricPasskey,
  verifyPinAgainstConfig,
  type PasskeyCredentialSummary,
  type PreIssuedPasskeyAuth,
  type PrivacyLockConfig,
} from '../lib/privacyLock';
import type { LockScreenWidgetsModel } from '../lib/lockScreenWidgets';
import type { TapticKind } from '../lib/tapticEngine';
import { WeatherIcon } from './WeatherIcon';

interface PrivacyLockScreenProps {
  config: PrivacyLockConfig;
  widgets: LockScreenWidgetsModel;
  onUnlocked: () => void;
  onPasskeysUpdated?: (passkeys: PasskeyCredentialSummary[]) => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const PIN_INTRUSION_THRESHOLD = 3;
const PIN_COOLDOWN_SECONDS = 30;

export const PrivacyLockScreen: React.FC<PrivacyLockScreenProps> = ({
  config,
  widgets,
  onUnlocked,
  onPasskeysUpdated,
  onTriggerTaptic,
}) => {
  const deviceProfile = useMemo(() => detectLockDeviceProfile(), []);
  const hasCloudPasskeys = Array.isArray(config.passkeys) && config.passkeys.length > 0;
  const hasAnyBiometricCredential = hasCloudPasskeys || Boolean(config.biometricCredentialId);
  const expectsAutoBiometric = shouldAutoPromptBiometricForDevice(config, deviceProfile);
  const biometricMethodLabel = deviceProfile.biometricMethodLabel;

  const [enteredPin, setEnteredPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [canUsePasskey, setCanUsePasskey] = useState(false);
  const [showPinKeypad, setShowPinKeypad] = useState(!expectsAutoBiometric);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);
  const [cooldownRemainingSec, setCooldownRemainingSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  const authAbortRef = useRef<AbortController | null>(null);
  const bioBusyRef = useRef(false);
  const preIssuedAuthRef = useRef<PreIssuedPasskeyAuth | null>(config.passkeyAuth ?? null);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    if (config.passkeyAuth?.options && config.passkeyAuth?.challengeToken) {
      preIssuedAuthRef.current = config.passkeyAuth;
    }
  }, [config.passkeyAuth]);

  // Pre-warm Passkey challenge in background on mobile/iOS if loaded from localStorage before cloud sync returns
  useEffect(() => {
    if (!deviceProfile.prefersBiometricPrimary || !hasCloudPasskeys || preIssuedAuthRef.current) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || preIssuedAuthRef.current) return;
      void prefetchCloudPasskeyAuth().then((fresh) => {
        if (!cancelled && fresh && !preIssuedAuthRef.current) {
          preIssuedAuthRef.current = fresh;
        }
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [deviceProfile.prefersBiometricPrimary, hasCloudPasskeys]);

  // Abort active WebAuthn prompt only when the lock screen actually unmounts
  useEffect(() => {
    return () => {
      authAbortRef.current?.abort();
    };
  }, []);

  const hasBiometricOption = Boolean(hasAnyBiometricCredential && canUsePasskey);
  const isCooldownActive = cooldownRemainingSec > 0;

  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) {
      setCooldownRemainingSec(0);
      return;
    }
    const updateTick = () => {
      const rem = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
      setCooldownRemainingSec(rem);
      if (rem === 0) {
        setErrorMsg(null);
      }
    };
    updateTick();
    const timer = window.setInterval(updateTick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs]);

  const handleBiometricUnlock = useCallback(async () => {
    if (!hasAnyBiometricCredential || bioBusyRef.current) return;
    bioBusyRef.current = true;
    setBioBusy(true);
    setErrorMsg(null);
    setStatusNote(`Memindai ${biometricMethodLabel}...`);

    authAbortRef.current?.abort();
    const controller = new AbortController();
    authAbortRef.current = controller;

    try {
      if (hasCloudPasskeys) {
        const result = await authenticateWithCloudPasskey(
          controller.signal,
          preIssuedAuthRef.current
        );
        if (result.consumedChallenge) {
          preIssuedAuthRef.current = null;
        }
        if (result.verified) {
          onTriggerTaptic('success');
          onUnlocked();
          if (result.passkeys && onPasskeysUpdated) {
            onPasskeysUpdated(result.passkeys);
          }
          return;
        }
        if (result.consumedChallenge) {
          void prefetchCloudPasskeyAuth().then((fresh) => {
            if (fresh) preIssuedAuthRef.current = fresh;
          });
        }
        setShowPinKeypad(true);
        if (result.cancelled) {
          onTriggerTaptic('tap');
          setStatusNote(
            result.errorMessage ||
              `Ketuk tombol Pindai ${biometricMethodLabel} di bawah atau masukkan PIN Anda.`
          );
          return;
        }
        onTriggerTaptic('error');
        setErrorMsg(result.errorMessage || `Verifikasi ${biometricMethodLabel} gagal. Masukkan PIN.`);
        setStatusNote(null);
        return;
      }

      if (config.biometricCredentialId) {
        const ok = await verifyBiometricPasskey(config.biometricCredentialId);
        if (ok) {
          onTriggerTaptic('success');
          void recordPinUnlockAudit('passkey', config.biometricLabel);
          onUnlocked();
        } else {
          setShowPinKeypad(true);
          onTriggerTaptic('error');
          setErrorMsg('Verifikasi biometrik gagal. Masukkan PIN cadangan.');
          setStatusNote(null);
        }
      }
    } catch {
      setShowPinKeypad(true);
      onTriggerTaptic('tap');
      setStatusNote(`Pemindaian biometrik dilewati. Ketuk Pindai ${biometricMethodLabel} atau masukkan PIN.`);
    } finally {
      bioBusyRef.current = false;
      setBioBusy(false);
    }
  }, [
    biometricMethodLabel,
    config.biometricCredentialId,
    config.biometricLabel,
    hasAnyBiometricCredential,
    hasCloudPasskeys,
    onPasskeysUpdated,
    onTriggerTaptic,
    onUnlocked,
  ]);

  const handleBiometricUnlockRef = useRef(handleBiometricUnlock);
  handleBiometricUnlockRef.current = handleBiometricUnlock;

  useEffect(() => {
    let cancelled = false;
    let visibilityAttached = false;

    const triggerAutoIfVisible = () => {
      if (cancelled || autoTriggeredRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      autoTriggeredRef.current = true;
      void handleBiometricUnlockRef.current();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerAutoIfVisible();
        if (visibilityAttached) {
          document.removeEventListener('visibilitychange', onVisibilityChange);
          visibilityAttached = false;
        }
      }
    };

    if (!deviceProfile.prefersBiometricPrimary) {
      setCanUsePasskey(false);
      setShowPinKeypad(true);
      return;
    }

    void detectPasskeyCapabilities().then((caps) => {
      if (cancelled) return;
      const ready = caps.supported && caps.platformAuthenticator;
      setCanUsePasskey(ready);

      if (!ready || !expectsAutoBiometric) {
        setShowPinKeypad(true);
        return;
      }

      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        triggerAutoIfVisible();
      } else if (typeof document !== 'undefined') {
        visibilityAttached = true;
        document.addEventListener('visibilitychange', onVisibilityChange);
      }
    });

    return () => {
      cancelled = true;
      if (visibilityAttached && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [deviceProfile.prefersBiometricPrimary, expectsAutoBiometric]);

  const attemptVerifyPin = useCallback(
    async (candidate: string) => {
      if (verifying || isCooldownActive || candidate.length === 0) return;
      setVerifying(true);
      try {
        const ok = await verifyPinAgainstConfig(candidate, config);
        if (ok) {
          onTriggerTaptic('success');
          setEnteredPin('');
          setFailedAttempts(0);
          setCooldownUntilMs(0);
          setErrorMsg(null);
          setStatusNote(null);
          void recordPinUnlockAudit('pin');
          onUnlocked();
        } else {
          const nextFailed = failedAttempts + 1;
          setFailedAttempts(nextFailed);
          onTriggerTaptic('error');
          setEnteredPin('');
          setStatusNote(null);
          setShakeTick((prev) => prev + 1);

          if (nextFailed >= PIN_INTRUSION_THRESHOLD && nextFailed % PIN_INTRUSION_THRESHOLD === 0) {
            setCooldownUntilMs(Date.now() + PIN_COOLDOWN_SECONDS * 1000);
            setErrorMsg(
              `PIN salah ${PIN_INTRUSION_THRESHOLD}x. Tunggu ${PIN_COOLDOWN_SECONDS} detik · notifikasi keamanan dikirim.`
            );
            void reportPinIntrusionAttempt(nextFailed);
          } else {
            const remTries = PIN_INTRUSION_THRESHOLD - (nextFailed % PIN_INTRUSION_THRESHOLD);
            setErrorMsg(`PIN salah (${remTries} percobaan lagi sebelum kunci sementara 30 dtk).`);
          }
        }
      } finally {
        setVerifying(false);
      }
    },
    [config, failedAttempts, isCooldownActive, onTriggerTaptic, onUnlocked, verifying]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (verifying || isCooldownActive) return;
      onTriggerTaptic('tap');
      setShowPinKeypad(true);
      setErrorMsg(null);
      setStatusNote(null);
      setEnteredPin((prev) => {
        if (prev.length >= config.pinLength) return prev;
        const next = `${prev}${digit}`;
        if (next.length === config.pinLength) {
          void attemptVerifyPin(next);
        }
        return next;
      });
    },
    [attemptVerifyPin, config.pinLength, isCooldownActive, onTriggerTaptic, verifying]
  );

  const handleBackspace = useCallback(() => {
    if (verifying || isCooldownActive) return;
    onTriggerTaptic('tap');
    setErrorMsg(null);
    setStatusNote(null);
    setEnteredPin((prev) => prev.slice(0, -1));
  }, [isCooldownActive, onTriggerTaptic, verifying]);

  const handleClear = useCallback(() => {
    if (verifying || isCooldownActive) return;
    onTriggerTaptic('tap');
    setErrorMsg(null);
    setStatusNote(null);
    setEnteredPin('');
  }, [isCooldownActive, onTriggerTaptic, verifying]);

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
      } else if (
        (e.key === ' ' || e.key === 'Enter') &&
        enteredPin.length === 0 &&
        deviceProfile.prefersBiometricPrimary &&
        hasBiometricOption
      ) {
        e.preventDefault();
        void handleBiometricUnlock();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    attemptVerifyPin,
    deviceProfile.prefersBiometricPrimary,
    enteredPin,
    handleBackspace,
    handleBiometricUnlock,
    handleDigitPress,
    hasBiometricOption,
  ]);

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
                {!deviceProfile.prefersBiometricPrimary
                  ? 'Mode Desktop · Masuk langsung dengan PIN'
                  : hasCloudPasskeys
                  ? `Terlindungi ${biometricMethodLabel} & Security Sentinel`
                  : 'Saldo, Drop & data pribadi terlindungi PIN'}
              </p>
            </div>
          </div>

          <div className="ios-disclosure" hidden={showPinKeypad}>
            <div className="dh-faceid-stage">
              <div
                className="dh-faceid-ring"
                data-scanning={bioBusy ? 'true' : 'false'}
                data-state={errorMsg ? 'failed' : 'ready'}
                aria-hidden="true"
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 8V6C4 4.9 4.9 4 6 4H8M16 4H18C19.1 4 20 4.9 20 6V8M20 16V18C20 19.1 19.1 20 18 20H16M8 20H6C4.9 20 4 19.1 4 18V16"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9 10V11M15 10V11M9.5 15C10.2 15.8 11 16.1 12 16.1C13 16.1 13.8 15.8 14.5 15"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <p className="dh-faceid-status">
                {bioBusy ? `Memindai ${biometricMethodLabel}...` : 'Autentikasi Biometrik Siap'}
              </p>
              <p className="dh-faceid-sub">
                {statusNote || 'Arahkan wajah atau tempelkan jari untuk membuka langsung tanpa mengetik PIN.'}
              </p>
              <div className="dh-faceid-actions">
                <button
                  type="button"
                  disabled={bioBusy}
                  onClick={() => void handleBiometricUnlock()}
                  className="dh-btn dh-btn-primary"
                >
                  {bioBusy ? 'Memindai...' : `Pindai ${biometricMethodLabel}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    authAbortRef.current?.abort();
                    setShowPinKeypad(true);
                    setStatusNote(null);
                  }}
                  className="dh-btn"
                >
                  Gunakan PIN
                </button>
              </div>
            </div>
          </div>

          <div className="ios-disclosure" hidden={!showPinKeypad}>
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

            {isCooldownActive ? (
              <div
                className="dh-person-sub tabular"
                role="alert"
                style={{ color: 'var(--danger-tint-text)', textAlign: 'center', fontWeight: 700, marginBlock: '0.45rem' }}
              >
                Keypad terkunci sementara ({cooldownRemainingSec} dtk) demi keamanan.
              </div>
            ) : errorMsg ? (
              <div
                className="dh-person-sub"
                role="alert"
                style={{ color: 'var(--danger-tint-text)', textAlign: 'center', fontWeight: 700, marginBlock: '0.45rem' }}
              >
                {errorMsg}
              </div>
            ) : statusNote ? (
              <div
                className="dh-person-sub"
                role="status"
                style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBlock: '0.45rem' }}
              >
                {statusNote}
              </div>
            ) : (
              <div className="dh-person-sub" style={{ textAlign: 'center', marginBlock: '0.45rem' }}>
                Masukkan {config.pinLength} digit PIN untuk membuka ruang kendali
              </div>
            )}

            {hasBiometricOption && deviceProfile.prefersBiometricPrimary ? (
              <button
                type="button"
                disabled={bioBusy}
                onClick={() => void handleBiometricUnlock()}
                className="dh-lock-passkey-btn"
                style={{ marginBlockEnd: '0.55rem' }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="dh-lock-passkey-icon"
                >
                  <path
                    d="M4 8V6C4 4.9 4.9 4 6 4H8M16 4H18C19.1 4 20 4.9 20 6V8M20 16V18C20 19.1 19.1 20 18 20H16M8 20H6C4.9 20 4 19.1 4 18V16"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9 10V11M15 10V11M9.5 15C10.2 15.8 11 16.1 12 16.1C13 16.1 13.8 15.8 14.5 15"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
                <span>
                  {bioBusy
                    ? `Memindai ${biometricMethodLabel}...`
                    : `Pindai Ulang ${biometricMethodLabel}`}
                </span>
              </button>
            ) : null}

            <div className="dh-keypad-grid" role="group" aria-label="Papan tombol PIN">
              {KEYPAD_DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isCooldownActive}
                  onClick={() => handleDigitPress(digit)}
                  className="dh-keypad-btn tabular"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={isCooldownActive}
                onClick={handleClear}
                className="dh-keypad-btn dh-keypad-btn-action"
              >
                Kosongkan
              </button>
              <button
                type="button"
                disabled={isCooldownActive}
                onClick={() => handleDigitPress('0')}
                className="dh-keypad-btn tabular"
              >
                0
              </button>
              <button
                type="button"
                disabled={isCooldownActive}
                onClick={handleBackspace}
                aria-label="Hapus satu digit PIN"
                className="dh-keypad-btn dh-keypad-btn-action"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

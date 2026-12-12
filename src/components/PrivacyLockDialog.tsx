import React, { useEffect, useId, useState } from 'react';
import {
  generateRandomHex,
  hashPinWithSalt,
  isBiometricHardwareAvailable,
  isValidPinFormat,
  registerBiometricPasskey,
  verifyPinAgainstConfig,
  type AutoLockMinutes,
  type PrivacyLockConfig,
} from '../lib/privacyLock';
import type { TapticKind } from '../lib/tapticEngine';
import { NativeDialog } from './NativeDialog';

interface PrivacyLockDialogProps {
  open: boolean;
  onClose: () => void;
  config: PrivacyLockConfig | null;
  onSaveConfig: (next: PrivacyLockConfig | null) => void;
  onLockNow: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const AUTO_LOCK_OPTIONS: ReadonlyArray<{ minutes: AutoLockMinutes; label: string }> = [
  { minutes: 0, label: 'Manual' },
  { minutes: 1, label: '1 mnt' },
  { minutes: 5, label: '5 mnt' },
  { minutes: 15, label: '15 mnt' },
];

export const PrivacyLockDialog: React.FC<PrivacyLockDialogProps> = ({
  open,
  onClose,
  config,
  onSaveConfig,
  onLockNow,
  onTriggerTaptic,
}) => {
  const pinId = useId();
  const confirmPinId = useId();
  const disablePinId = useId();

  const [hardwareReady, setHardwareReady] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [disablePin, setDisablePin] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setPin('');
    setConfirmPin('');
    setDisablePin('');
    setShowDisableForm(false);
    let cancelled = false;
    void isBiometricHardwareAvailable().then((avail) => {
      if (!cancelled) setHardwareReady(avail);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleEnableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!isValidPinFormat(pin)) {
      onTriggerTaptic('error');
      setErrorMsg('PIN harus berupa 4 sampai 6 digit angka.');
      return;
    }
    if (pin !== confirmPin) {
      onTriggerTaptic('error');
      setErrorMsg('Konfirmasi PIN tidak cocok.');
      return;
    }

    setBusy(true);
    try {
      const pinSalt = generateRandomHex(16);
      const pinHash = await hashPinWithSalt(pin, pinSalt);
      const nextCfg: PrivacyLockConfig = {
        enabled: true,
        pinHash,
        pinSalt,
        pinLength: pin.length,
        biometricCredentialId: null,
        biometricLabel: 'Sidik Jari / Windows Hello',
        autoLockMinutes: 5,
        lockOnStartup: true,
      };
      onSaveConfig(nextCfg);
      onTriggerTaptic('success');
      setPin('');
      setConfirmPin('');
      setNoticeMsg('Kunci privasi aktif. Anda juga dapat mendaftarkan biometrik perangkat.');
    } catch {
      onTriggerTaptic('error');
      setErrorMsg('Gagal menyimpan konfigurasi PIN di browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterBiometric = async () => {
    if (!config) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await registerBiometricPasskey();
      onSaveConfig({
        ...config,
        biometricCredentialId: res.credentialId,
      });
      onTriggerTaptic('success');
      setNoticeMsg('Sidik jari / Windows Hello berhasil terdaftar untuk membuka Ditya Hub.');
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Pendaftaran biometrik dibatalkan atau belum didukung perangkat ini.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    if (!config) return;
    onTriggerTaptic('toggle');
    onSaveConfig({
      ...config,
      biometricCredentialId: null,
    });
    setNoticeMsg('Biometrik dihapus. Pembukaan kunci tetap memakai PIN.');
  };

  const handleChangeAutoLock = (minutes: AutoLockMinutes) => {
    if (!config) return;
    onTriggerTaptic('tap');
    onSaveConfig({
      ...config,
      autoLockMinutes: minutes,
    });
  };

  const handleToggleStartupLock = () => {
    if (!config) return;
    onTriggerTaptic('toggle');
    onSaveConfig({
      ...config,
      lockOnStartup: !config.lockOnStartup,
    });
  };

  const handleDisableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    const valid = await verifyPinAgainstConfig(disablePin, config);
    if (!valid) {
      onTriggerTaptic('error');
      setErrorMsg('PIN saat ini salah. Kunci privasi tidak dinonaktifkan.');
      return;
    }
    onSaveConfig(null);
    onTriggerTaptic('toggle');
    setDisablePin('');
    setShowDisableForm(false);
    setNoticeMsg('Kunci privasi berhasil dinonaktifkan.');
  };

  const hwBadgeClass =
    hardwareReady === null ? 'badge-neutral' : hardwareReady ? 'badge-emerald' : 'badge-neutral';
  const hwBadgeText =
    hardwareReady === null
      ? 'Memeriksa sensor...'
      : hardwareReady
      ? 'Sidik Jari / Windows Hello Siap'
      : 'Mode PIN Perangkat';

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Kunci Biometrik & PIN Privasi"
      subtitle="Amankan saldo Lar Finance, Ditya Drop, dan kontrol pribadi dengan kunci layar perangkat."
    >
      <div className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 740 }}>Status Keamanan Layar</span>
          <span className={`badge ${hwBadgeClass}`}>{hwBadgeText}</span>
        </div>

        {noticeMsg ? (
          <div className="dh-person-sub" role="status" style={{ color: 'var(--emerald-tint-text)', fontWeight: 650 }}>
            {noticeMsg}
          </div>
        ) : null}

        {errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert" style={{ padding: '0.68rem 0.8rem' }}>
            <p style={{ fontSize: '0.82rem', margin: 0 }}>{errorMsg}</p>
          </div>
        ) : null}

        {!config?.enabled ? (
          <form onSubmit={(e) => void handleEnableLock(e)} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <p className="dh-person-sub" style={{ margin: 0 }}>
              Buat PIN 4 sampai 6 angka terlebih dahulu. Setelah aktif, Anda bisa menghubungkan Sidik Jari HP atau Windows Hello.
            </p>

            <div className="dh-quicklinks-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
              <div className="dh-field">
                <label htmlFor={pinId} className="dh-label">
                  PIN Baru (4 - 6 angka)
                </label>
                <input
                  id={pinId}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,6}"
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Contoh: 4 atau 6 angka"
                  className="dh-input tabular"
                />
              </div>

              <div className="dh-field">
                <label htmlFor={confirmPinId} className="dh-label">
                  Ulangi PIN
                </label>
                <input
                  id={confirmPinId}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,6}"
                  maxLength={6}
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Masukkan PIN yang sama"
                  className="dh-input tabular"
                />
              </div>
            </div>

            <div className="dh-utility-actions">
              <button type="submit" disabled={busy} className="dh-btn dh-btn-primary">
                {busy ? 'Menyimpan...' : 'Aktifkan Kunci Privasi'}
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.82rem' }}>
            <div className="dh-utility-actions">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="dh-btn dh-btn-primary"
              >
                Kunci Sekarang
              </button>

              {!config.biometricCredentialId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRegisterBiometric()}
                  className="dh-btn"
                >
                  {busy ? 'Memindai...' : 'Daftarkan Sidik Jari / Windows Hello'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRemoveBiometric}
                  className="dh-btn"
                >
                  Hapus Biometrik
                </button>
              )}
            </div>

            {config.biometricCredentialId ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span className="badge badge-emerald">Biometrik Aktif</span>
                <span className="dh-person-sub">Sidik Jari / Windows Hello terhubung.</span>
              </div>
            ) : null}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
              <span className="dh-label">Kunci Otomatis Setelah Ditinggal</span>
              <div className="dh-chip-rail">
                {AUTO_LOCK_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    aria-pressed={config.autoLockMinutes === opt.minutes}
                    onClick={() => handleChangeAutoLock(opt.minutes)}
                    className="dh-pill-chip"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="dh-person-sub">Kunci otomatis saat baru membuka Ditya Hub</span>
              <button
                type="button"
                aria-pressed={config.lockOnStartup}
                onClick={handleToggleStartupLock}
                className={`dh-btn ${config.lockOnStartup ? 'dh-btn-primary' : ''}`}
              >
                {config.lockOnStartup ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            {!showDisableForm ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    setShowDisableForm(true);
                  }}
                  className="dh-btn"
                >
                  Nonaktifkan Kunci...
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleDisableLock(e)}
                className="dh-state-box"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
              >
                <div className="dh-field">
                  <label htmlFor={disablePinId} className="dh-label">
                    Masukkan PIN Saat Ini untuk Menonaktifkan
                  </label>
                  <input
                    id={disablePinId}
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={disablePin}
                    onChange={(e) => setDisablePin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="PIN saat ini"
                    className="dh-input tabular"
                  />
                </div>
                <div className="dh-utility-actions">
                  <button type="submit" className="dh-btn dh-btn-primary">
                    Konfirmasi Nonaktifkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDisableForm(false)}
                    className="dh-btn"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </NativeDialog>
  );
};

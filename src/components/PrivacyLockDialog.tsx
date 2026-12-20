import React, { useEffect, useId, useState } from 'react';
import {
  deleteCloudPasskey,
  detectDefaultDeviceLabel,
  detectPasskeyCapabilities,
  fetchSecuritySentinelLog,
  generateRandomHex,
  hashPinWithSalt,
  isValidPinFormat,
  registerCloudPasskey,
  triggerRemoteLockAllDevices,
  verifyPinAgainstConfig,
  type AutoLockMinutes,
  type PasskeyCapabilities,
  type PrivacyLockConfig,
  type SecuritySentinelState,
} from '../lib/privacyLock';
import type { TapticKind } from '../lib/tapticEngine';
import { IosSwitch } from './IosSwitch';
import { NativeDialog } from './NativeDialog';

interface PrivacyLockDialogProps {
  open: boolean;
  onClose: () => void;
  config: PrivacyLockConfig | null;
  onSaveConfig: (next: PrivacyLockConfig | null) => Promise<void>;
  onLockNow: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const AUTO_LOCK_OPTIONS: ReadonlyArray<{ minutes: AutoLockMinutes; label: string }> = [
  { minutes: -1, label: 'Langsung (Pindah Tab)' },
  { minutes: 1, label: '1 mnt' },
  { minutes: 5, label: '5 mnt' },
  { minutes: 15, label: '15 mnt' },
  { minutes: 0, label: 'Manual' },
];

function formatPasskeyDate(iso: string): string {
  if (!iso) return 'Baru saja';
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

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
  const passkeyLabelId = useId();
  const passkeyPinId = useId();
  const deletePasskeyPinId = useId();
  const disablePinId = useId();
  const remoteLockPinId = useId();

  const [capabilities, setCapabilities] = useState<PasskeyCapabilities | null>(null);
  const [sentinel, setSentinel] = useState<SecuritySentinelState | null>(null);
  const [sentinelLoading, setSentinelLoading] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [passkeyLabel, setPasskeyLabel] = useState(() => detectDefaultDeviceLabel());
  const [passkeyPin, setPasskeyPin] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletePasskeyPin, setDeletePasskeyPin] = useState('');
  const [disablePin, setDisablePin] = useState('');
  const [remoteLockPin, setRemoteLockPin] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [showRemoteLockForm, setShowRemoteLockForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setPin('');
    setConfirmPin('');
    setPasskeyLabel(detectDefaultDeviceLabel());
    setPasskeyPin('');
    setPendingDeleteId(null);
    setDeletePasskeyPin('');
    setDisablePin('');
    setRemoteLockPin('');
    setShowDisableForm(false);
    setShowRemoteLockForm(false);
    let cancelled = false;
    void detectPasskeyCapabilities().then((caps) => {
      if (!cancelled) setCapabilities(caps);
    });
    if (config?.enabled) {
      setSentinelLoading(true);
      void fetchSecuritySentinelLog().then((state) => {
        if (!cancelled) {
          setSentinel(state);
          setSentinelLoading(false);
        }
      });
    } else {
      setSentinel(null);
    }
    return () => {
      cancelled = true;
    };
  }, [config?.enabled, open]);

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
        biometricLabel: 'Sidik Jari / Face ID / Windows Hello',
        passkeys: [],
        autoLockMinutes: -1,
        lockOnStartup: true,
        autoPromptBiometric: true,
      };
      await onSaveConfig(nextCfg);
      onTriggerTaptic('success');
      setPin('');
      setConfirmPin('');
      setNoticeMsg('Kunci privasi aktif dan PIN tersinkron lintas perangkat.');
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyinkronkan konfigurasi kunci ke cloud.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!isValidPinFormat(passkeyPin)) {
      onTriggerTaptic('error');
      setErrorMsg('Masukkan PIN saat ini (4 - 6 angka) sebelum mendaftarkan Passkey.');
      return;
    }

    setBusy(true);
    try {
      const res = await registerCloudPasskey(passkeyPin, passkeyLabel);
      await onSaveConfig({
        ...config,
        biometricCredentialId: res.createdId,
        passkeys: res.passkeys,
      });
      onTriggerTaptic('success');
      setPasskeyPin('');
      setNoticeMsg('Passkey biometrik terverifikasi dan tersimpan ke cloud.');
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Pendaftaran Passkey dibatalkan atau belum didukung perangkat ini.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeletePasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || !pendingDeleteId) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!isValidPinFormat(deletePasskeyPin)) {
      onTriggerTaptic('error');
      setErrorMsg('Masukkan PIN saat ini untuk menghapus Passkey.');
      return;
    }
    setBusy(true);
    try {
      const nextPasskeys = await deleteCloudPasskey(pendingDeleteId, deletePasskeyPin);
      await onSaveConfig({
        ...config,
        biometricCredentialId:
          config.biometricCredentialId === pendingDeleteId ? null : config.biometricCredentialId,
        passkeys: nextPasskeys,
      });
      onTriggerTaptic('toggle');
      setPendingDeleteId(null);
      setDeletePasskeyPin('');
      setNoticeMsg('Passkey perangkat berhasil dihapus. PIN tetap aktif lintas perangkat.');
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus Passkey.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeAutoLock = async (minutes: AutoLockMinutes) => {
    if (!config) return;
    onTriggerTaptic('tap');
    setErrorMsg(null);
    try {
      await onSaveConfig({
        ...config,
        autoLockMinutes: minutes,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui mode auto-lock.');
    }
  };

  const handleToggleStartupLock = async () => {
    if (!config) return;
    onTriggerTaptic('toggle');
    setErrorMsg(null);
    try {
      await onSaveConfig({
        ...config,
        lockOnStartup: !config.lockOnStartup,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan startup.');
    }
  };

  const handleToggleAutoBiometric = async () => {
    if (!config) return;
    onTriggerTaptic('toggle');
    setErrorMsg(null);
    try {
      await onSaveConfig({
        ...config,
        autoPromptBiometric: config.autoPromptBiometric === false,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pemindaian otomatis.');
    }
  };

  const handleTriggerRemoteLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await triggerRemoteLockAllDevices(remoteLockPin);
      if (res.sentinel) {
        setSentinel(res.sentinel);
      }
      setRemoteLockPin('');
      setShowRemoteLockForm(false);
      onTriggerTaptic('lock');
      setNoticeMsg('Semua sesi perangkat lain diperintahkan mengunci ulang.');
      onClose();
      onLockNow();
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunci paksa sesi.');
    } finally {
      setBusy(false);
    }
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
    setBusy(true);
    try {
      await onSaveConfig(null);
      onTriggerTaptic('toggle');
      setDisablePin('');
      setShowDisableForm(false);
      setNoticeMsg('Kunci privasi berhasil dinonaktifkan di semua perangkat.');
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menonaktifkan kunci di cloud.');
    } finally {
      setBusy(false);
    }
  };

  const hwReady = Boolean(capabilities?.supported && capabilities?.platformAuthenticator);
  const hwBadgeClass =
    capabilities === null ? 'badge-neutral' : hwReady ? 'badge-emerald' : 'badge-neutral';
  const hwBadgeText =
    capabilities === null
      ? 'Memeriksa sensor...'
      : hwReady
      ? 'Passkey Face ID / Sidik Jari Siap'
      : 'Mode PIN Lintas Perangkat';
  const passkeys = Array.isArray(config?.passkeys) ? config.passkeys : [];

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Kunci Biometrik & PIN Privasi"
      subtitle="PIN terenkripsi sama di HP & Laptop, ditambah Passkey WebAuthn (Face ID / Sidik Jari / Windows Hello)."
    >
      <div className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 740 }}>Status Keamanan Layar</span>
          <span className={`badge ${hwBadgeClass}`}>{hwBadgeText}</span>
        </div>

        <p className="dh-person-sub" style={{ margin: 0 }}>
          PIN tersinkron otomatis ke semua perangkat (HP &amp; Laptop) via Cloudflare KV. Secara default web langsung terkunci saat pindah tab atau aplikasi.
        </p>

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
            </div>

            {/* Cloud WebAuthn Passkeys Manager */}
            <div className="dh-passkey-box">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 740 }}>Passkey Biometrik (WebAuthn)</span>
                <span className={`badge ${passkeys.length > 0 ? 'badge-emerald' : 'badge-neutral'} tabular`}>
                  {passkeys.length > 0 ? `${passkeys.length} perangkat` : 'Belum ada Passkey'}
                </span>
              </div>

              {passkeys.length === 0 ? (
                <p className="dh-person-sub" style={{ margin: 0 }}>
                  Daftarkan Face ID, Sidik Jari, atau Windows Hello perangkat ini agar layar kunci terbuka dalam sekali tempel.
                </p>
              ) : (
                <div className="dh-passkey-list">
                  {passkeys.map((pk) => {
                    const isDeleting = pendingDeleteId === pk.id;
                    return (
                      <div key={pk.id} className="dh-passkey-row">
                        <div style={{ minInlineSize: 0, flex: '1 1 180px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 720 }}>{pk.label}</span>
                            <span className="badge badge-cobalt">
                              {pk.deviceType === 'multiDevice' ? 'Tersinkron Cloud' : 'Perangkat'}
                            </span>
                          </div>
                          <div className="dh-person-sub tabular" style={{ marginTop: '0.12rem' }}>
                            Terdaftar {formatPasskeyDate(pk.createdAt)}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            onTriggerTaptic('tap');
                            setDeletePasskeyPin('');
                            setPendingDeleteId(isDeleting ? null : pk.id);
                          }}
                          className="dh-btn"
                          style={{ minBlockSize: '44px' }}
                        >
                          {isDeleting ? 'Batal' : 'Hapus'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {pendingDeleteId ? (
                <form
                  onSubmit={(e) => void handleConfirmDeletePasskey(e)}
                  className="dh-state-box"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.2rem' }}
                >
                  <div className="dh-field">
                    <label htmlFor={deletePasskeyPinId} className="dh-label">
                      Verifikasi PIN Saat Ini untuk Menghapus Passkey
                    </label>
                    <input
                      id={deletePasskeyPinId}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={deletePasskeyPin}
                      onChange={(e) => setDeletePasskeyPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Masukkan PIN saat ini"
                      className="dh-input tabular"
                    />
                  </div>
                  <div className="dh-utility-actions">
                    <button type="submit" disabled={busy} className="dh-btn dh-btn-primary">
                      {busy ? 'Menghapus...' : 'Konfirmasi Hapus Passkey'}
                    </button>
                  </div>
                </form>
              ) : null}

              <form
                onSubmit={(e) => void handleRegisterBiometric(e)}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '0.2rem' }}
              >
                <div className="dh-quicklinks-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                  <div className="dh-field">
                    <label htmlFor={passkeyLabelId} className="dh-label">
                      Nama Perangkat
                    </label>
                    <input
                      id={passkeyLabelId}
                      type="text"
                      maxLength={40}
                      required
                      value={passkeyLabel}
                      onChange={(e) => setPasskeyLabel(e.target.value)}
                      placeholder="Misal: HP Android / Laptop"
                      className="dh-input"
                    />
                  </div>

                  <div className="dh-field">
                    <label htmlFor={passkeyPinId} className="dh-label">
                      PIN Saat Ini (Verifikasi)
                    </label>
                    <input
                      id={passkeyPinId}
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{4,6}"
                      maxLength={6}
                      required
                      value={passkeyPin}
                      onChange={(e) => setPasskeyPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="4 - 6 digit PIN"
                      className="dh-input tabular"
                    />
                  </div>
                </div>

                <div className="dh-utility-actions">
                  <button
                    type="submit"
                    disabled={busy || !hwReady}
                    className="dh-btn dh-btn-primary"
                  >
                    {busy
                      ? 'Memindai...'
                      : !hwReady
                      ? 'Sensor Biometrik Tidak Tersedia'
                      : 'Daftarkan Face ID / Sidik Jari'}
                  </button>
                </div>
              </form>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
              <span className="dh-label">Kunci Otomatis Saat Pindah Tab / Ditinggal</span>
              <div className="dh-chip-rail">
                {AUTO_LOCK_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    aria-pressed={config.autoLockMinutes === opt.minutes}
                    onClick={() => void handleChangeAutoLock(opt.minutes)}
                    className="dh-pill-chip"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <IosSwitch
              label="Kunci Otomatis Saat Membuka Web"
              description="Kunci layar seketika saat tab atau PWA Ditya Hub dibuka"
              checked={config.lockOnStartup}
              onChange={() => void handleToggleStartupLock()}
            />

            <IosSwitch
              label="Langsung Pindai Face ID di HP / iOS"
              description="Otomatis memindai Face ID saat dibuka di HP atau iOS, sedangkan desktop langsung menampilkan papan PIN"
              checked={config.autoPromptBiometric !== false}
              onChange={() => void handleToggleAutoBiometric()}
            />

            <div className="dh-sentinel-box" aria-label="Security Sentinel dan Audit Keamanan">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div>
                  <div className="dh-label" style={{ marginBottom: 0 }}>
                    Security Sentinel
                  </div>
                  <div className="dh-person-sub">
                    Audit buka kunci, batas 3x PIN salah (30 dtk) &amp; kunci paksa lintas perangkat.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    setShowRemoteLockForm((prev) => !prev);
                    setShowDisableForm(false);
                  }}
                  aria-expanded={showRemoteLockForm}
                  className="dh-btn"
                >
                  {showRemoteLockForm ? 'Tutup Kunci Paksa' : 'Kunci Paksa Semua...'}
                </button>
              </div>

              {sentinel ? (
                <div className="dh-sentinel-stats">
                  <div className="dh-sentinel-stat">
                    <strong>{sentinel.unlockTotal}</strong>
                    <span>Total Buka</span>
                  </div>
                  <div className="dh-sentinel-stat">
                    <strong>{sentinel.failedTotal}</strong>
                    <span>Gagal PIN</span>
                  </div>
                  <div className="dh-sentinel-stat">
                    <strong>{sentinel.intrusionTotal}</strong>
                    <span>Intrusi 3x</span>
                  </div>
                </div>
              ) : null}

              <div className="ios-disclosure" hidden={!showRemoteLockForm}>
                <form
                  onSubmit={(e) => void handleTriggerRemoteLock(e)}
                  className="dh-state-box"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
                >
                  <div className="dh-field">
                    <label htmlFor={remoteLockPinId} className="dh-label">
                      Konfirmasi PIN untuk Mengunci Paksa Semua Tab &amp; Perangkat Aktif
                    </label>
                    <input
                      id={remoteLockPinId}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required={showRemoteLockForm}
                      value={remoteLockPin}
                      onChange={(e) => setRemoteLockPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="PIN saat ini"
                      className="dh-input tabular"
                    />
                  </div>
                  <div className="dh-utility-actions">
                    <button type="submit" disabled={busy} className="dh-btn dh-btn-primary">
                      {busy ? 'Mengunci...' : 'Kunci Paksa Sekarang'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRemoteLockForm(false)}
                      className="dh-btn"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              </div>

              {sentinelLoading ? (
                <div className="dh-person-sub" role="status">
                  Memuat log keamanan cloud...
                </div>
              ) : sentinel && sentinel.events.length > 0 ? (
                <div className="dh-sentinel-list" role="log" aria-label="Riwayat keamanan terbaru">
                  {sentinel.events.slice(0, 5).map((ev) => {
                    const title =
                      ev.type === 'pin_intrusion'
                        ? `Peringatan ${ev.attempts || 3}x PIN salah`
                        : ev.type === 'remote_lock'
                          ? 'Kunci paksa jarak jauh'
                          : ev.method === 'passkey'
                            ? `Terbuka via Face ID${ev.label ? ` (${ev.label})` : ''}`
                            : 'Terbuka via PIN Privasi';
                    return (
                      <div
                        key={ev.id}
                        className="dh-sentinel-item"
                        data-severity={ev.type === 'pin_intrusion' ? 'alert' : 'info'}
                      >
                        <div className="dh-sentinel-item-head">
                          <span>{title}</span>
                          <span className="tabular">{ev.atWib || ev.at.slice(0, 16)}</span>
                        </div>
                        <div className="dh-sentinel-item-meta">
                          {[ev.deviceLabel, ev.ipHint, ev.location].filter(Boolean).join(' • ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="dh-person-sub">
                  Belum ada catatan aktivitas keamanan terbaru.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => {
                  onTriggerTaptic('tap');
                  setShowDisableForm((prev) => !prev);
                  setShowRemoteLockForm(false);
                }}
                aria-expanded={showDisableForm}
                className="dh-btn"
              >
                {showDisableForm ? 'Tutup Form Nonaktifkan' : 'Nonaktifkan Kunci...'}
              </button>
            </div>

            <div className="ios-disclosure" hidden={!showDisableForm}>
              <form
                onSubmit={(e) => void handleDisableLock(e)}
                className="dh-state-box"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
              >
                <div className="dh-field">
                  <label htmlFor={disablePinId} className="dh-label">
                    Masukkan PIN Saat Ini untuk Menonaktifkan di Semua Perangkat
                  </label>
                  <input
                    id={disablePinId}
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required={showDisableForm}
                    value={disablePin}
                    onChange={(e) => setDisablePin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="PIN saat ini"
                    className="dh-input tabular"
                  />
                </div>
                <div className="dh-utility-actions">
                  <button type="submit" disabled={busy} className="dh-btn dh-btn-primary">
                    {busy ? 'Memproses...' : 'Konfirmasi Nonaktifkan'}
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
            </div>
          </div>
        )}
      </div>
    </NativeDialog>
  );
};

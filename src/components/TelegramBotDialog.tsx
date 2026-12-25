import React, { useCallback, useEffect, useState } from 'react';
import {
  activateTelegramWebhook,
  fetchTelegramWebhookStatus,
  type TelegramBotCommandItem,
  type TelegramWebhookStatus,
} from '../lib/ecosystemData';
import { NativeDialog } from './NativeDialog';

interface TelegramBotDialogProps {
  open: boolean;
  onClose: () => void;
  onSendBriefing: () => Promise<void>;
  briefingSending: boolean;
  briefingNotice: string | null;
}

const DEFAULT_COMMAND_HINTS: Array<TelegramBotCommandItem & { sample: string }> = [
  { command: 'panel', sample: '/panel', description: 'Buka panel tombol cepat (cuaca, rekan shift, wirid, status)' },
  { command: 'hariini', sample: '/hariini', description: 'Shift hari ini, rekan WH-A, cuaca, dan progres wirid' },
  { command: 'besok', sample: '/besok', description: 'Shift besok, rekan WH-A, dan prakiraan cuaca' },
  { command: 'jadwal', sample: '/jadwal 18', description: 'Jadwal 7 hari ke depan atau tanggal tertentu' },
  { command: 'cari', sample: '/cari Ajeng', description: 'Cari jadwal personel gudang WH' },
  { command: 'cuaca', sample: '/cuaca', description: 'Cuaca rute Pilangsari menuju PT Nabati' },
  { command: 'sholat', sample: '/sholat', description: 'Jadwal sholat Pilangsari, Majalengka (Kemenag RI) & hitung mundur adzan' },
  { command: 'status', sample: '/status', description: 'Cek online dan kecepatan 4 web Ditya Hub' },
  { command: 'agenda', sample: '/agenda', description: 'Lihat agenda kalender shift terdekat' },
  { command: 'drop', sample: '/drop Catatan cepat', description: 'Simpan teks atau kirim foto langsung ke Ditya Drop' },
  { command: 'handoff', sample: '/handoff https://elearning.ut.ac.id', description: 'Lempar link ke antrean baca laptop' },
  { command: 'quran', sample: '/quran', description: 'Lihat progres wirid Al-Waqiah, Al-Mulk, Al-Baqarah' },
  { command: 'ceklis', sample: '/ceklis waqiah', description: 'Centang wirid langsung dari Telegram' },
  { command: 'catat', sample: '/catat -25k kopi bca', description: 'Catat cepat pengeluaran atau pemasukan langsung ke Lar Finance' },
  { command: 'transaksi', sample: '/transaksi', description: 'Lihat detail transaksi harian Lar Finance (otomatis tiap 21:00 WIB)' },
  { command: 'tagihan', sample: '/tagihan', description: 'Daftar tagihan rutin Lar Finance & tombol Sudah Bayar' },
  { command: 'wrapped', sample: '/wrapped', description: 'Rapor mingguan 7 hari keuangan, habit & wirid (otomatis Minggu 20:00 WIB)' },
];

export const TelegramBotDialog: React.FC<TelegramBotDialogProps> = ({
  open,
  onClose,
  onSendBriefing,
  briefingSending,
  briefingNotice,
}) => {
  const [status, setStatus] = useState<TelegramWebhookStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [activating, setActivating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchTelegramWebhookStatus();
      setStatus(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengecek status webhook Telegram.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setActionNotice(null);
    void loadStatus();
  }, [loadStatus, open]);

  const handleActivateWebhook = async () => {
    setActivating(true);
    setErrorMsg(null);
    setActionNotice(null);
    try {
      const res = await activateTelegramWebhook();
      setStatus((prev) => ({
        configured: true,
        active: res.active,
        callbackEnabled: true,
        url: res.url,
        pendingUpdateCount: prev?.pendingUpdateCount ?? 0,
        lastErrorMessage: '',
        commands: res.commands,
      }));
      setActionNotice(
        `Webhook 2-arah & tombol interaktif aktif (${res.commandsCount} perintah terdaftar ke @DityaHub_Bot).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengaktifkan webhook Telegram.');
    } finally {
      setActivating(false);
    }
  };

  const handleCopySample = async (cmd: string, sample: string) => {
    try {
      await navigator.clipboard.writeText(sample);
      setCopiedCmd(cmd);
      window.setTimeout(() => {
        setCopiedCmd((cur) => (cur === cmd ? null : cur));
      }, 1800);
    } catch {
      setCopiedCmd(null);
    }
  };

  const needsCallbackUpgrade = Boolean(status?.active && status.callbackEnabled === false);
  const statusBadgeClass = loading
    ? 'badge-neutral'
    : status?.active && !needsCallbackUpgrade
    ? 'badge-emerald'
    : 'badge-amber';
  const statusBadgeText = loading
    ? 'Memeriksa...'
    : status?.active && !needsCallbackUpgrade
    ? 'Webhook 2-Arah & Tombol Aktif'
    : needsCallbackUpgrade
    ? 'Perlu Perbarui Webhook'
    : status?.configured === false
    ? 'Secret Belum Terpasang'
    : 'Belum Diaktifkan';

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Bot Telegram 2-Arah (@DityaHub_Bot)"
      subtitle="Asisten pribadi langsung dari chat Telegram tanpa menambah beban cron Cloudflare."
    >
      <div className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 740 }}>Status Koneksi Bot</span>
          <span className={`badge ${statusBadgeClass}`}>{statusBadgeText}</span>
        </div>

        <p className="dh-person-sub" style={{ margin: 0 }}>
          Mode Webhook berjalan event-driven hanya saat pesan masuk atau tombol ditekan (tetap 1 Cron Cloudflare).
        </p>

        <div className="dh-tg-cmd-row" style={{ marginBlockStart: '0.15rem' }}>
          <div style={{ minInlineSize: 0 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 720 }}>
              Fitur 2.0: Kirim Foto &amp; Tombol Interaktif
            </div>
            <div className="dh-person-sub" style={{ marginTop: '0.16rem' }}>
              Kirim foto atau screenshot ke chat @DityaHub_Bot untuk otomatis masuk ke Ditya Drop laptop, atau ketuk tombol ceklis wirid langsung di bawah pengingat.
            </div>
          </div>
        </div>

        {status?.lastErrorMessage ? (
          <div className="dh-person-sub" role="status" style={{ color: 'var(--amber-tint-text)' }}>
            Info Telegram: {status.lastErrorMessage}
          </div>
        ) : null}

        {errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert" style={{ padding: '0.72rem 0.85rem' }}>
            <p style={{ fontSize: '0.82rem', margin: '0 0 0.45rem' }}>{errorMsg}</p>
            <button type="button" onClick={() => void loadStatus()} className="dh-btn">
              Coba Lagi
            </button>
          </div>
        ) : null}

        {actionNotice ? (
          <div className="dh-person-sub" role="status" style={{ color: 'var(--emerald-tint-text)', fontWeight: 650 }}>
            {actionNotice}
          </div>
        ) : null}

        {briefingNotice ? (
          <div className="dh-person-sub" role="status" style={{ color: 'var(--cobalt-tint-text)', fontWeight: 650 }}>
            {briefingNotice}
          </div>
        ) : null}

        <div className="dh-utility-actions">
          <button
            type="button"
            onClick={() => void handleActivateWebhook()}
            disabled={activating}
            className="dh-btn dh-btn-primary"
          >
            {activating
              ? 'Mengaktifkan...'
              : status?.active
              ? 'Sinkronkan Webhook'
              : 'Aktifkan Webhook'}
          </button>
          <button
            type="button"
            onClick={() => void onSendBriefing()}
            disabled={briefingSending}
            className="dh-btn"
          >
            {briefingSending ? 'Mengirim...' : 'Kirim Briefing Sekarang'}
          </button>
          <a
            href="https://t.me/DityaHub_Bot"
            target="_blank"
            rel="noopener noreferrer"
            className="dh-btn"
          >
            Buka Bot
          </a>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 740 }}>Daftar Perintah Cepat</span>
          <span className="dh-person-sub tabular">{DEFAULT_COMMAND_HINTS.length} perintah</span>
        </div>

        <div className="dh-tg-cmd-list">
          {DEFAULT_COMMAND_HINTS.map((item) => (
            <div key={item.command} className="dh-tg-cmd-row">
              <div style={{ minInlineSize: 0, flex: '1 1 180px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                  <code className="dh-tg-code">{item.sample}</code>
                </div>
                <div className="dh-person-sub" style={{ marginTop: '0.16rem' }}>
                  {item.description}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopySample(item.command, item.sample)}
                className="dh-btn"
                style={{ flexShrink: 0, paddingInline: '0.75rem' }}
              >
                {copiedCmd === item.command ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </NativeDialog>
  );
};

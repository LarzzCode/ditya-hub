import React, { useId, useMemo, useState } from 'react';
import type { UptimeMonitorItem } from '../lib/ecosystemData';

interface UptimeMonitorPanelProps {
  items: UptimeMonitorItem[];
  lastCheckedAt: string;
  loading: boolean;
  checking: boolean;
  errorMsg: string | null;
  onRetry: () => void;
  onRunCheck: () => Promise<void>;
  onAddTarget: (input: { name: string; url: string }) => Promise<void>;
  onDeleteTarget: (id: string) => Promise<void>;
}

function formatWibClock(iso: string): string {
  if (!iso) return '-';
  try {
    return (
      new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }) + ' WIB'
    );
  } catch {
    return '-';
  }
}

export const UptimeMonitorPanel: React.FC<UptimeMonitorPanelProps> = ({
  items,
  lastCheckedAt,
  loading,
  checking,
  errorMsg,
  onRetry,
  onRunCheck,
  onAddTarget,
  onDeleteTarget,
}) => {
  const nameId = useId();
  const urlId = useId();

  const [isAdding, setIsAdding] = useState(false);
  const [isManaging, setIsManaging] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const onlineCount = useMemo(
    () => items.filter((item) => item.latest?.ok).length,
    [items]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    let cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onAddTarget({ name: cleanName, url: cleanUrl });
      setName('');
      setUrl('');
      setIsAdding(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menambah website monitor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="uptime-section"
      className="dh-card dh-uptime-card stagger-in"
      style={{ '--i': 6 } as React.CSSProperties}
      aria-labelledby="uptime-heading"
    >
      <div className="dh-quicklinks-head">
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
            <h2 id="uptime-heading" style={{ fontSize: '0.96rem', fontWeight: 760, margin: 0 }}>
              Monitor Uptime &amp; Kecepatan Web
            </h2>
            {items.length > 0 ? (
              <span
                className={`badge tabular ${
                  onlineCount === items.length ? 'badge-emerald' : 'badge-amber'
                }`}
              >
                {onlineCount}/{items.length} Online
              </span>
            ) : null}
          </div>
          <p className="dh-person-sub" style={{ margin: '0.15rem 0 0' }}>
            Cek otomatis tiap 30 menit di Cloudflare Cron + kirim alert Telegram jika ada web down.
            {lastCheckedAt ? ` Dicek: ${formatWibClock(lastCheckedAt)}.` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            onClick={() => void onRunCheck()}
            disabled={checking}
            className="dh-btn dh-btn-primary"
          >
            {checking ? 'Mengecek...' : 'Cek Sekarang'}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsAdding((prev) => !prev);
            }}
            aria-expanded={isAdding}
            className={`dh-btn ${isAdding ? 'dh-btn-primary' : ''}`}
          >
            {isAdding ? 'Tutup Form' : '+ Tambah Web'}
          </button>
          <button
            type="button"
            onClick={() => setIsManaging((prev) => !prev)}
            aria-pressed={isManaging}
            className={`dh-btn ${isManaging ? 'dh-btn-primary' : ''}`}
          >
            {isManaging ? 'Selesai' : 'Kelola'}
          </button>
        </div>
      </div>

      {isAdding ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="dh-state-box"
          style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
        >
          <div className="dh-quicklinks-form-grid">
            <div className="dh-field">
              <label htmlFor={nameId} className="dh-label">
                Nama Website / Project
              </label>
              <input
                id={nameId}
                type="text"
                maxLength={48}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Toko Online / API"
                className="dh-input"
              />
            </div>

            <div className="dh-field">
              <label htmlFor={urlId} className="dh-label">
                URL Tujuan
              </label>
              <input
                id={urlId}
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="dh-input"
              />
            </div>

            <div className="dh-field" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" disabled={submitting} className="dh-btn dh-btn-primary">
                {submitting ? 'Menyimpan...' : 'Simpan & Cek'}
              </button>
            </div>
          </div>

          {formError ? (
            <div className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)' }}>
              {formError}
            </div>
          ) : null}
        </form>
      ) : null}

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          <p style={{ fontSize: '0.84rem', margin: '0 0 0.5rem' }}>{errorMsg}</p>
          <button type="button" onClick={onRetry} className="dh-btn">
            Muat Ulang Status
          </button>
        </div>
      ) : loading && items.length === 0 ? (
        <div className="dh-state-box" role="status">
          Memuat status monitor website...
        </div>
      ) : items.length === 0 ? (
        <div className="dh-state-box">
          <p className="dh-person-sub" style={{ margin: 0 }}>
            Belum ada website dipantau. Ketuk + Tambah Web untuk mulai memantau.
          </p>
        </div>
      ) : (
        <div className="dh-uptime-grid">
          {items.map((item) => {
            const latest = item.latest;
            const statusText = !latest
              ? 'Menunggu Cek'
              : latest.ok
              ? 'Online'
              : latest.status > 0
              ? `HTTP ${latest.status}`
              : 'Down';
            const badgeClass = !latest
              ? 'badge-neutral'
              : latest.ok
              ? 'badge-emerald'
              : 'badge-amber';

            const paddedSamples = item.samples.slice(-24);

            return (
              <div key={item.id} className="dh-uptime-item">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    minInlineSize: 0,
                  }}
                >
                  <div style={{ flex: '1 1 0', minInlineSize: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 740 }}>{item.name}</div>
                    <div
                      className="dh-person-sub"
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.url}
                    </div>
                  </div>
                  <span className={`badge tabular ${badgeClass}`} style={{ flexShrink: 0 }}>
                    {statusText}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                  }}
                >
                  <span className="dh-person-sub tabular">
                    {latest ? `Respon: ${latest.ms} ms` : 'Belum dicek'}
                    {item.avgMs != null ? ` • Rata-rata ${item.avgMs} ms` : ''}
                  </span>
                  <span className="dh-person-sub tabular" style={{ fontWeight: 700 }}>
                    {item.uptimePct != null ? `Uptime ${item.uptimePct}%` : '-'}
                  </span>
                </div>

                <div className="dh-uptime-bars" aria-label={`Riwayat status 24 cek terakhir ${item.name}`}>
                  {paddedSamples.length === 0 ? (
                    <span className="dh-person-sub">Ketuk Cek Sekarang untuk membuat sampel pertama.</span>
                  ) : (
                    paddedSamples.map((s) => (
                      <span
                        key={s.t}
                        className="dh-uptime-bar"
                        data-ok={s.ok ? 'true' : 'false'}
                        title={`${formatWibClock(s.t)} • ${s.ok ? `Online (${s.ms} ms)` : s.error || `HTTP ${s.status}`}`}
                      />
                    ))
                  )}
                </div>

                {isManaging ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => void onDeleteTarget(item.id)}
                      className="dh-btn"
                    >
                      Hapus Monitor
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

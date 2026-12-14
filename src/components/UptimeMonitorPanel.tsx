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
  embedded?: boolean;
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
  embedded = false,
}) => {
  const nameId = useId();
  const urlId = useId();

  const [isAdding, setIsAdding] = useState(false);
  const [isManaging, setIsManaging] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const total = items.length;
    const onlineCount = items.filter((item) => item.latest?.ok).length;
    const checkedItems = items.filter((item) => item.latest != null);
    const avgLatencyMs =
      checkedItems.length > 0
        ? Math.round(
            checkedItems.reduce((sum, item) => sum + (item.latest?.ms ?? 0), 0) /
              checkedItems.length
          )
        : null;

    const withUptime = items.filter((item) => item.uptimePct != null);
    const avgUptimePct =
      withUptime.length > 0
        ? Math.round(
            withUptime.reduce((sum, item) => sum + (item.uptimePct ?? 0), 0) /
              withUptime.length
          )
        : null;

    const rawMax = Math.max(
      120,
      ...checkedItems.map((item) => item.latest?.ms ?? 0)
    );
    const maxMs = Math.ceil(rawMax / 50) * 50;

    return {
      total,
      onlineCount,
      avgLatencyMs,
      avgUptimePct,
      maxMs,
    };
  }, [items]);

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

  const ringRadius = 35;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringRatio =
    summary.total > 0
      ? summary.avgUptimePct != null
        ? Math.max(0, Math.min(1, summary.avgUptimePct / 100))
        : Math.max(0, Math.min(1, summary.onlineCount / summary.total))
      : 0;
  const ringOffset = ringCircumference * (1 - ringRatio);
  const allOnline = summary.total > 0 && summary.onlineCount === summary.total;

  const content = (
    <>
      <div className="dh-quicklinks-head">
        <div style={{ minInlineSize: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
            <h2
              id="uptime-heading"
              style={{ fontSize: embedded ? '0.94rem' : '0.96rem', fontWeight: 760, margin: 0 }}
            >
              Monitor Uptime &amp; Kecepatan Web
            </h2>
            {summary.total > 0 ? (
              <span
                className={`badge tabular ${allOnline ? 'badge-emerald' : 'badge-amber'}`}
              >
                {summary.onlineCount}/{summary.total} Online
              </span>
            ) : null}
          </div>
          <p className="dh-person-sub" style={{ margin: '0.18rem 0 0' }}>
            Cek otomatis tiap 30 menit di Cloudflare Cron + kirim alert Telegram jika ada web down.
            {lastCheckedAt ? ` Dicek: ${formatWibClock(lastCheckedAt)}.` : ''}
          </p>
        </div>

        <div className="dh-utility-actions">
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

      <div className="ios-disclosure" hidden={!isAdding}>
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
      </div>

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
        <>
          <div className="dh-uptime-viz">
            <div className="dh-uptime-ring-card">
              <div className="dh-uptime-ring-wrap">
                <svg
                  width="88"
                  height="88"
                  viewBox="0 0 88 88"
                  role="img"
                  aria-label={`Ketersediaan web ${summary.onlineCount} dari ${summary.total} situs online${
                    summary.avgUptimePct != null ? `, rata-rata uptime ${summary.avgUptimePct}%` : ''
                  }`}
                >
                  <circle
                    cx="44"
                    cy="44"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="44"
                    cy="44"
                    r={ringRadius}
                    fill="none"
                    stroke={
                      allOnline ? 'var(--emerald-tint-border)' : 'var(--amber-tint-border)'
                    }
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 44 44)"
                  />
                  <text
                    x="44"
                    y="47"
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="16"
                    fontWeight="800"
                    className="tabular"
                  >
                    {summary.onlineCount}/{summary.total}
                  </text>
                </svg>

                <div className="dh-uptime-ring-stats">
                  <div style={{ fontSize: '0.86rem', fontWeight: 740, color: 'var(--text-primary)' }}>
                    Kesehatan Ekosistem
                  </div>
                  <div className="dh-person-sub tabular">
                    {summary.avgLatencyMs != null
                      ? `Rata-rata respon: ${summary.avgLatencyMs} ms`
                      : 'Menunggu hasil cek pertama'}
                  </div>
                  <div className="dh-person-sub tabular">
                    {summary.avgUptimePct != null
                      ? `Uptime: ${summary.avgUptimePct}%`
                      : 'Uptime: Belum ada sampel'}
                  </div>
                  <div className="dh-person-sub tabular">
                    Cek terakhir: {lastCheckedAt ? formatWibClock(lastCheckedAt) : '-'}
                  </div>
                </div>
              </div>
            </div>

            <div className="dh-uptime-chart-card">
              <div style={{ marginBottom: '0.55rem' }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 740, color: 'var(--text-primary)' }}>
                  Kecepatan Respon Situs Saat Ini (ms)
                </div>
                <div className="dh-person-sub tabular">
                  Lebih pendek berarti lebih cepat • Skala 0 sampai {summary.maxMs} ms
                </div>
              </div>

              <div className="dh-latency-list">
                {items.map((item) => {
                  const latest = item.latest;
                  const msVal = latest ? latest.ms : 0;
                  const widthPct = latest
                    ? Math.max(4, Math.min(100, Math.round((msVal / summary.maxMs) * 100)))
                    : 0;
                  const barFill = !latest
                    ? 'var(--border-control)'
                    : !latest.ok
                    ? 'var(--amber-tint-border)'
                    : latest.ms <= 250
                    ? 'var(--emerald-tint-border)'
                    : 'var(--cobalt-solid)';
                  const valLabel = !latest
                    ? '-'
                    : latest.ok
                    ? `${latest.ms} ms`
                    : latest.status > 0
                    ? `HTTP ${latest.status}`
                    : 'Down';

                  return (
                    <div key={item.id} className="dh-latency-row">
                      <span className="dh-latency-name">{item.name}</span>
                      <svg
                        className="dh-bar-svg"
                        viewBox="0 0 240 12"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <rect
                          x="0"
                          y="0"
                          width="240"
                          height="12"
                          rx="6"
                          fill="var(--bg-surface)"
                        />
                        {latest ? (
                          <rect
                            x="0"
                            y="0"
                            width={(240 * widthPct) / 100}
                            height="12"
                            rx="6"
                            fill={barFill}
                          />
                        ) : null}
                      </svg>
                      <span className="dh-latency-val tabular">{valLabel}</span>
                    </div>
                  );
                })}
              </div>

              <div className="dh-latency-axis tabular">
                <span>0 ms</span>
                <span>{Math.round(summary.maxMs / 2)} ms</span>
                <span>{summary.maxMs} ms</span>
              </div>
            </div>
          </div>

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
        </>
      )}
    </>
  );

  if (embedded) {
    return (
      <div id="uptime-section" className="dh-utility-pane">
        {content}
      </div>
    );
  }

  return (
    <section
      id="uptime-section"
      className="dh-card dh-uptime-card stagger-in"
      style={{ '--i': 6 } as React.CSSProperties}
      aria-labelledby="uptime-heading"
    >
      {content}
    </section>
  );
};

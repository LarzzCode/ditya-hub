import React, { useId, useMemo, useState } from 'react';
import type { QuickLinkCategory, QuickLinkItem } from '../lib/ecosystemData';

interface QuickLinksPanelProps {
  links: QuickLinkItem[];
  loading: boolean;
  errorMsg: string | null;
  onRetry: () => void;
  onCreate: (input: {
    title: string;
    url: string;
    category: QuickLinkCategory;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenInStage?: (title: string, url: string) => void;
  embedded?: boolean;
}

const CATEGORIES: Array<'Semua' | QuickLinkCategory> = [
  'Semua',
  'Kerja',
  'Kuliah',
  'Bisnis',
  'Lainnya',
];

function formatHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export const QuickLinksPanel: React.FC<QuickLinksPanelProps> = ({
  links,
  loading,
  errorMsg,
  onRetry,
  onCreate,
  onDelete,
  onOpenInStage,
  embedded = false,
}) => {
  const titleId = useId();
  const urlId = useId();
  const catId = useId();

  const [activeCat, setActiveCat] = useState<'Semua' | QuickLinkCategory>('Semua');
  const [isAdding, setIsAdding] = useState(false);
  const [isManaging, setIsManaging] = useState(false);

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<QuickLinkCategory>('Kerja');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const visibleLinks = useMemo(
    () => (activeCat === 'Semua' ? links : links.filter((item) => item.category === activeCat)),
    [activeCat, links]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    let cleanUrl = url.trim();
    if (!cleanTitle || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreate({ title: cleanTitle, url: cleanUrl, category });
      setTitle('');
      setUrl('');
      setIsAdding(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan link pintasan.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <>
      <div className="dh-quicklinks-head">
        <div style={{ minInlineSize: 0 }}>
          <h2 id="quicklinks-heading" style={{ fontSize: embedded ? '0.94rem' : '0.96rem', fontWeight: 760, margin: 0 }}>
            Papan Pintasan Kerja &amp; Kuliah UT
          </h2>
          <p className="dh-person-sub" style={{ margin: '0.15rem 0 0' }}>
            Akses cepat 1-klik yang tersinkron lintas HP dan laptop.
          </p>
        </div>

        <div className="dh-utility-actions">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsAdding((prev) => !prev);
            }}
            aria-expanded={isAdding}
            className={`dh-btn ${isAdding ? 'dh-btn-primary' : ''}`}
          >
            {isAdding ? 'Tutup Form' : '+ Tambah Link'}
          </button>
          <button
            type="button"
            onClick={() => setIsManaging((prev) => !prev)}
            aria-pressed={isManaging}
            className={`dh-btn ${isManaging ? 'dh-btn-primary' : ''}`}
          >
            {isManaging ? 'Selesai Kelola' : 'Kelola'}
          </button>
        </div>
      </div>

      <div className="dh-chip-rail">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCat(cat)}
            aria-pressed={activeCat === cat}
            className="dh-pill-chip"
          >
            {cat}
          </button>
        ))}
      </div>

      {isAdding ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div className="dh-quicklinks-form-grid">
            <div className="dh-field">
              <label htmlFor={titleId} className="dh-label">
                Nama Pintasan
              </label>
              <input
                id={titleId}
                type="text"
                maxLength={48}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Absensi Gudang WH-A"
                className="dh-input"
              />
            </div>
            <div className="dh-field">
              <label htmlFor={urlId} className="dh-label">
                Alamat URL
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
            <div className="dh-field">
              <label htmlFor={catId} className="dh-label">
                Kategori
              </label>
              <select
                id={catId}
                value={category}
                onChange={(e) => setCategory(e.target.value as QuickLinkCategory)}
                className="dh-input"
              >
                <option value="Kerja">Kerja</option>
                <option value="Kuliah">Kuliah</option>
                <option value="Bisnis">Bisnis</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>

          {formError ? (
            <div className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)' }}>
              {formError}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="submit" disabled={submitting} className="dh-btn dh-btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan Pintasan'}
            </button>
          </div>
        </form>
      ) : null}

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          <p style={{ fontSize: '0.84rem', margin: '0 0 0.5rem' }}>{errorMsg}</p>
          <button type="button" onClick={onRetry} className="dh-btn">
            Muat Ulang Pintasan
          </button>
        </div>
      ) : loading && links.length === 0 ? (
        <div className="dh-state-box" role="status">
          Memuat papan pintasan...
        </div>
      ) : visibleLinks.length === 0 ? (
        <div className="dh-state-box">
          <p className="dh-person-sub" style={{ margin: 0 }}>
            Belum ada pintasan pada kategori ini. Ketuk + Tambah Link untuk menyimpan tautan penting.
          </p>
        </div>
      ) : (
        <div className="dh-quicklinks-grid">
          {visibleLinks.map((item) => (
            <div key={item.id} className="dh-quicklink-pill">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="dh-quicklink-anchor"
              >
                <span className="dh-quicklink-title">{item.title}</span>
                <span className="dh-person-sub">
                  {item.category} • {formatHost(item.url)}
                </span>
              </a>
              {isManaging ? (
                <button
                  type="button"
                  onClick={() => void onDelete(item.id)}
                  aria-label={`Hapus pintasan ${item.title}`}
                  className="dh-btn"
                  style={{ minBlockSize: '44px', paddingInline: '0.65rem', flexShrink: 0 }}
                >
                  Hapus
                </button>
              ) : onOpenInStage ? (
                <button
                  type="button"
                  onClick={() => onOpenInStage(item.title, item.url)}
                  aria-label={`Buka ${item.title} di Stage Manager`}
                  className="dh-btn"
                  style={{ minBlockSize: '44px', paddingInline: '0.68rem', flexShrink: 0 }}
                >
                  Stage
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <div id="quicklinks-section" className="dh-utility-pane">
        {content}
      </div>
    );
  }

  return (
    <section
      id="quicklinks-section"
      className="dh-card dh-quicklinks-card stagger-in"
      style={{ '--i': 5 } as React.CSSProperties}
      aria-labelledby="quicklinks-heading"
    >
      {content}
    </section>
  );
};

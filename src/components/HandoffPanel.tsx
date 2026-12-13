import React, { useId, useMemo, useState } from 'react';
import {
  detectCurrentDeviceType,
  type HandoffDevice,
  type HandoffItem,
  type HandoffStatus,
} from '../lib/ecosystemData';

interface HandoffPanelProps {
  items: HandoffItem[];
  loading: boolean;
  errorMsg: string | null;
  onRetry: () => void;
  onCreate: (input: {
    url: string;
    title?: string;
    note?: string;
    fromDevice: HandoffDevice;
  }) => Promise<void>;
  onToggleStatus: (id: string, status: HandoffStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClearDone: () => Promise<void>;
  onOpenInStage?: (title: string, url: string) => void;
  embedded?: boolean;
}

type FilterMode = 'unread' | 'done' | 'all';

function formatShortTimeWib(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    });
  } catch {
    return '-';
  }
}

export const HandoffPanel: React.FC<HandoffPanelProps> = ({
  items,
  loading,
  errorMsg,
  onRetry,
  onCreate,
  onToggleStatus,
  onDelete,
  onClearDone,
  onOpenInStage,
  embedded = false,
}) => {
  const urlId = useId();
  const titleId = useId();
  const noteId = useId();

  const currentDevice = useMemo(() => detectCurrentDeviceType(), []);
  const otherDevice: HandoffDevice = currentDevice === 'HP' ? 'Laptop' : 'HP';

  const [filter, setFilter] = useState<FilterMode>('unread');
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const unreadItems = useMemo(() => items.filter((item) => item.status === 'unread'), [items]);
  const doneItems = useMemo(() => items.filter((item) => item.status === 'done'), [items]);

  const highlightItem = useMemo(() => {
    const fromOther = unreadItems.find((item) => item.fromDevice === otherDevice);
    return fromOther || unreadItems[0] || null;
  }, [otherDevice, unreadItems]);

  const visibleItems = useMemo(() => {
    if (filter === 'unread') return unreadItems;
    if (filter === 'done') return doneItems;
    return items;
  }, [doneItems, filter, items, unreadItems]);

  const handlePasteUrl = async () => {
    setPasteNotice(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setPasteNotice('Tempel URL manual ke kolom di atas.');
      return;
    }
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setPasteNotice('Clipboard saat ini masih kosong.');
        return;
      }
      setUrl(clip);
    } catch {
      setPasteNotice('Izin baca clipboard ditolak browser. Tempel manual ke kolom URL.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanUrl = url.trim();
    if (!cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreate({
        url: cleanUrl,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
        fromDevice: currentDevice,
      });
      setUrl('');
      setTitle('');
      setNote('');
      setIsFormOpen(false);
      setFilter('unread');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengirim ke antrean Handoff.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <>
      <div className="dh-quicklinks-head">
        <div style={{ minInlineSize: 0 }}>
          <h2 id="handoff-heading" style={{ fontSize: embedded ? '0.94rem' : '0.96rem', fontWeight: 760, margin: 0 }}>
            Handoff HP &lt;-&gt; Laptop &amp; Antrean Baca
          </h2>
          <p className="dh-person-sub" style={{ margin: '0.15rem 0 0' }}>
            Lempar artikel riset bisnis atau modul kuliah UT dari HP untuk dilanjutkan di layar laptop.
          </p>
        </div>

        <div className="dh-utility-actions">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setPasteNotice(null);
              setIsFormOpen((prev) => !prev);
            }}
            aria-expanded={isFormOpen}
            className={`dh-btn ${isFormOpen ? 'dh-btn-primary' : ''}`}
          >
            {isFormOpen ? 'Tutup Form' : '+ Lempar Link'}
          </button>
          {doneItems.length > 0 ? (
            <button
              type="button"
              onClick={() => void onClearDone()}
              className="dh-btn"
            >
              Bersihkan Selesai
            </button>
          ) : null}
        </div>
      </div>

      {highlightItem ? (
        <div className="dh-handoff-highlight">
          <div style={{ minInlineSize: 0, flex: '1 1 200px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
              <span className="badge badge-cobalt">
                Lanjutkan dari {highlightItem.fromDevice}
              </span>
              <span className="dh-person-sub tabular">
                {formatShortTimeWib(highlightItem.createdAt)} WIB
              </span>
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 740 }}>
              {highlightItem.title}
            </div>
            {highlightItem.note ? (
              <div className="dh-person-sub" style={{ marginTop: '0.12rem' }}>
                {highlightItem.note}
              </div>
            ) : null}
          </div>

          <div className="dh-utility-actions">
            {onOpenInStage ? (
              <button
                type="button"
                onClick={() => onOpenInStage(highlightItem.title, highlightItem.url)}
                className="dh-btn dh-btn-primary"
              >
                Buka di Stage
              </button>
            ) : null}
            <a
              href={highlightItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className={onOpenInStage ? 'dh-btn' : 'dh-btn dh-btn-primary'}
            >
              Buka Sekarang
            </a>
            <button
              type="button"
              onClick={() => void onToggleStatus(highlightItem.id, 'done')}
              className="dh-btn"
            >
              Tandai Selesai
            </button>
          </div>
        </div>
      ) : null}

      {isFormOpen ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
            <span className="dh-person-sub">
              Perangkat pengirim terdeteksi: <strong>{currentDevice}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handlePasteUrl()}
              className="dh-btn"
            >
              Tempel URL
            </button>
          </div>

          <div className="dh-quicklinks-form-grid">
            <div className="dh-field">
              <label htmlFor={urlId} className="dh-label">
                Alamat URL Artikel / Materi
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
              <label htmlFor={titleId} className="dh-label">
                Judul Singkat (opsional)
              </label>
              <input
                id={titleId}
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Riset Supplier / Modul UT"
                className="dh-input"
              />
            </div>

            <div className="dh-field">
              <label htmlFor={noteId} className="dh-label">
                Catatan (opsional)
              </label>
              <input
                id={noteId}
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Baca pas di laptop..."
                className="dh-input"
              />
            </div>
          </div>

          {pasteNotice ? (
            <div className="dh-person-sub" role="status" style={{ color: 'var(--amber-tint-text)' }}>
              {pasteNotice}
            </div>
          ) : null}

          {formError ? (
            <div className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)' }}>
              {formError}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="submit" disabled={submitting} className="dh-btn dh-btn-primary">
              {submitting ? 'Mengirim...' : 'Kirim ke Antrean'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="dh-chip-rail">
        <button
          type="button"
          onClick={() => setFilter('unread')}
          aria-pressed={filter === 'unread'}
          className="dh-pill-chip tabular"
        >
          Belum Dibaca ({unreadItems.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('done')}
          aria-pressed={filter === 'done'}
          className="dh-pill-chip tabular"
        >
          Selesai ({doneItems.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
          className="dh-pill-chip tabular"
        >
          Semua ({items.length})
        </button>
      </div>

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          <p style={{ fontSize: '0.84rem', margin: '0 0 0.5rem' }}>{errorMsg}</p>
          <button type="button" onClick={onRetry} className="dh-btn">
            Muat Ulang Antrean
          </button>
        </div>
      ) : loading && items.length === 0 ? (
        <div className="dh-state-box" role="status">
          Memuat antrean Handoff...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="dh-state-box">
          <p className="dh-person-sub" style={{ margin: 0 }}>
            {filter === 'unread'
              ? 'Semua bacaan sudah selesai. Ketuk + Lempar Link dari HP untuk melanjutkan di laptop.'
              : 'Belum ada item pada tab ini.'}
          </p>
        </div>
      ) : (
        <div className="dh-handoff-list">
          {visibleItems.map((item) => (
            <div key={item.id} className="dh-handoff-row">
              <div style={{ minInlineSize: 0, flex: '1 1 200px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.38rem' }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: 720 }}>{item.title}</span>
                  <span className={`badge ${item.status === 'done' ? 'badge-emerald' : 'badge-neutral'}`}>
                    {item.fromDevice}
                  </span>
                </div>
                <div
                  className="dh-person-sub"
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.note ? `${item.note} • ` : ''}
                  {item.url}
                </div>
              </div>

              <div className="dh-utility-actions">
                {onOpenInStage ? (
                  <button
                    type="button"
                    onClick={() => onOpenInStage(item.title, item.url)}
                    className="dh-btn"
                  >
                    Stage
                  </button>
                ) : null}
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dh-btn"
                >
                  Buka
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void onToggleStatus(item.id, item.status === 'done' ? 'unread' : 'done')
                  }
                  className="dh-btn"
                >
                  {item.status === 'done' ? 'Baca Lagi' : 'Tandai Selesai'}
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(item.id)}
                  aria-label={`Hapus ${item.title}`}
                  className="dh-btn"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <div id="handoff-section" className="dh-utility-pane">
        {content}
      </div>
    );
  }

  return (
    <section
      id="handoff-section"
      className="dh-card dh-handoff-card stagger-in"
      style={{ '--i': 4 } as React.CSSProperties}
      aria-labelledby="handoff-heading"
    >
      {content}
    </section>
  );
};

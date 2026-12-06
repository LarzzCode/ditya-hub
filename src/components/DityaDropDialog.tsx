import React, { useCallback, useEffect, useId, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  clearAllDropItems,
  createDropItem,
  deleteDropItem,
  extractFirstHttpUrl,
  fetchDropItems,
  type DityaDropItem,
} from '../lib/ecosystemData';

interface DityaDropDialogProps {
  open: boolean;
  onClose: () => void;
}

function formatRemainingHours(expiresAt: number): string {
  const diffMs = Math.max(0, expiresAt - Date.now());
  const hrs = Math.ceil(diffMs / 3_600_000);
  if (hrs <= 1) return 'Kurang dari 1 jam lagi';
  return `Berlaku ${hrs} jam lagi`;
}

function formatCreatedWib(iso: string): string {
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

export const DityaDropDialog: React.FC<DityaDropDialogProps> = ({ open, onClose }) => {
  const labelId = useId();
  const contentId = useId();

  const [label, setLabel] = useState('');
  const [content, setContent] = useState('');
  const [items, setItems] = useState<DityaDropItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchDropItems();
      setItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat isi Ditya Drop.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setPasteNotice(null);
      setCopiedId(null);
      return;
    }
    void loadItems();
  }, [loadItems, open]);

  const handlePasteClipboard = async () => {
    setPasteNotice(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setPasteNotice('Browser ini belum mengizinkan tempel otomatis. Silakan tempel manual ke kotak teks.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setPasteNotice('Clipboard saat ini masih kosong.');
        return;
      }
      setContent(clip);
    } catch {
      setPasteNotice('Izin tempel clipboard ditolak. Silakan tempel manual (Ctrl+V / tahan kotak teks).');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setErrorMsg(null);
    setPasteNotice(null);
    try {
      const nextList = await createDropItem(trimmed, label.trim());
      setItems(nextList);
      setContent('');
      setLabel('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim teks ke Ditya Drop.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyItem = async (item: DityaDropItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setErrorMsg(null);
    try {
      const nextList = await deleteDropItem(id);
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus item Ditya Drop.');
    }
  };

  const handleClearAll = async () => {
    setErrorMsg(null);
    try {
      const nextList = await clearAllDropItems();
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan semua item.');
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Ditya Drop"
      subtitle="Papan klip lintas HP dan laptop. Teks dan tautan otomatis terhapus setelah 24 jam."
    >
      <div className="dh-dialog-body">
        <form onSubmit={handleSubmit} className="dh-dialog-body">
          <div className="dh-field">
            <label htmlFor={labelId} className="dh-label">
              Catatan singkat (opsional)
            </label>
            <input
              id={labelId}
              type="text"
              maxLength={60}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Misal: Nomor DO / Link Tuton"
              className="dh-input"
            />
          </div>

          <div className="dh-field">
            <label htmlFor={contentId} className="dh-label">
              Teks atau tautan yang ingin dikirim
            </label>
            <textarea
              id={contentId}
              rows={3}
              maxLength={4000}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tempel teks, nomor resi, rumus, atau tautan..."
              className="dh-textarea"
            />
          </div>

          {pasteNotice ? (
            <div className="dh-person-sub" role="status" style={{ color: 'var(--amber-tint-text)' }}>
              {pasteNotice}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="dh-btn dh-btn-primary"
            >
              {submitting ? 'Mengirim...' : 'Kirim ke Drop'}
            </button>
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className="dh-btn"
            >
              Tempel Clipboard
            </button>
            <button
              type="button"
              onClick={() => void loadItems()}
              disabled={loading}
              className="dh-btn"
            >
              {loading ? 'Memuat...' : 'Segarkan'}
            </button>
          </div>
        </form>

        {errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert">
            <p style={{ fontSize: '0.86rem', marginBottom: '0.6rem' }}>{errorMsg}</p>
            <button type="button" onClick={() => void loadItems()} className="dh-btn">
              Coba Muat Ulang
            </button>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="dh-state-box" role="status">
            Memuat isi Ditya Drop...
          </div>
        ) : items.length === 0 ? (
          <div className="dh-state-box">
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Belum ada teks tersimpan. Kirim dari HP atau laptop untuk menyalin lintas perangkat.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="tabular" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                Tersimpan ({items.length})
              </span>
              {items.length > 1 ? (
                <button
                  type="button"
                  onClick={() => void handleClearAll()}
                  className="dh-btn"
                  style={{ minBlockSize: '36px', paddingInline: '0.75rem', fontSize: '0.78rem' }}
                >
                  Bersihkan Semua
                </button>
              ) : null}
            </div>

            {items.map((item) => {
              const foundUrl = extractFirstHttpUrl(item.content);
              const isCopied = copiedId === item.id;
              return (
                <div key={item.id} className="dh-drop-card">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                    }}
                  >
                    <span style={{ fontSize: '0.84rem', fontWeight: 740 }}>
                      {item.label || 'Catatan Cepat'}
                    </span>
                    <span className="dh-person-sub tabular">
                      {formatCreatedWib(item.createdAt)} WIB • {formatRemainingHours(item.expiresAt)}
                    </span>
                  </div>

                  <div className="dh-drop-content">{item.content}</div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      onClick={() => void handleCopyItem(item)}
                      className={`dh-btn ${isCopied ? 'dh-btn-primary' : ''}`}
                    >
                      {isCopied ? 'Tersalin' : 'Salin'}
                    </button>
                    {foundUrl ? (
                      <a
                        href={foundUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dh-btn"
                      >
                        Buka Tautan
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleDeleteItem(item.id)}
                      className="dh-btn"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </NativeDialog>
  );
};

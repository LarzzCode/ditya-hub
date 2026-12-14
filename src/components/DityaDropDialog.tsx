import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  clearAllDropItems,
  createDropItem,
  deleteDropItem,
  extractFirstHttpUrl,
  fetchDropItems,
  type DityaDropItem,
} from '../lib/ecosystemData';
import {
  buildDropQrPayload,
  compressImageForDrop,
  formatFileSize,
  generateQrDataUrl,
  type PreparedDropImage,
} from '../lib/imageDropUtils';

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [label, setLabel] = useState('');
  const [content, setContent] = useState('');
  const [attachedImage, setAttachedImage] = useState<PreparedDropImage | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [items, setItems] = useState<DityaDropItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [openQrId, setOpenQrId] = useState<string | null>(null);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [qrLoadingId, setQrLoadingId] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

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
      setOpenQrId(null);
      setQrError(null);
      setIsDragging(false);
      return;
    }
    void loadItems();
  }, [loadItems, open]);

  const processSelectedFile = useCallback(async (file: File) => {
    setCompressingImage(true);
    setErrorMsg(null);
    setPasteNotice(null);
    try {
      const prepared = await compressImageForDrop(file);
      setAttachedImage(prepared);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setCompressingImage(false);
    }
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleFormPaste = async (e: React.ClipboardEvent<HTMLFormElement>) => {
    const clipItems = e.clipboardData?.items;
    if (!clipItems) return;
    for (const clipItem of Array.from(clipItems)) {
      if (clipItem.kind === 'file' && clipItem.type.startsWith('image/')) {
        const file = clipItem.getAsFile();
        if (file) {
          e.preventDefault();
          await processSelectedFile(file);
          return;
        }
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const handlePasteClipboard = async () => {
    setPasteNotice(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setPasteNotice('Browser ini belum mengizinkan tempel otomatis. Silakan tempel manual ke kotak teks.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setPasteNotice('Clipboard teks saat ini masih kosong.');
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
    if ((!trimmed && !attachedImage) || compressingImage) return;

    setSubmitting(true);
    setErrorMsg(null);
    setPasteNotice(null);
    try {
      const nextList = await createDropItem(
        trimmed,
        label.trim(),
        attachedImage
          ? {
              dataUrl: attachedImage.dataUrl,
              name: attachedImage.name,
              mime: attachedImage.mime,
            }
          : null
      );
      setItems(nextList);
      setContent('');
      setLabel('');
      setAttachedImage(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim item ke Ditya Drop.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyItem = async (item: DityaDropItem) => {
    const textToCopy =
      item.content ||
      (item.hasImage && item.imageUrl
        ? `${window.location.origin}${item.imageUrl}`
        : '');
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  const handleToggleQr = async (item: DityaDropItem) => {
    setQrError(null);
    if (openQrId === item.id) {
      setOpenQrId(null);
      return;
    }
    setOpenQrId(item.id);
    if (qrDataUrls[item.id]) return;

    setQrLoadingId(item.id);
    try {
      const origin =
        typeof window !== 'undefined' && window.location.origin
          ? window.location.origin
          : 'https://ditya-hub.wahidityagilar6.workers.dev';
      const payload = buildDropQrPayload(item, origin);
      const qrImgUrl = await generateQrDataUrl(payload.text);
      setQrDataUrls((prev) => ({ ...prev, [item.id]: qrImgUrl }));
    } catch (err) {
      setQrError(err instanceof Error ? err.message : 'Gagal membuat QR Code.');
    } finally {
      setQrLoadingId((prev) => (prev === item.id ? null : prev));
    }
  };

  const handleDeleteItem = async (id: string) => {
    setErrorMsg(null);
    if (openQrId === id) setOpenQrId(null);
    try {
      const nextList = await deleteDropItem(id);
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus item Ditya Drop.');
    }
  };

  const handleClearAll = async () => {
    setErrorMsg(null);
    setOpenQrId(null);
    try {
      const nextList = await clearAllDropItems();
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan semua item.');
    }
  };

  const canSubmit = Boolean(content.trim() || attachedImage) && !submitting && !compressingImage;

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Ditya Drop"
      subtitle="Kirim teks, tautan, foto, atau QR Code lintas HP dan laptop. Otomatis terhapus setelah 24 jam."
    >
      <div className="dh-dialog-body">
        <form onSubmit={handleSubmit} onPaste={(e) => void handleFormPaste(e)} className="dh-dialog-body">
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
              placeholder="Misal: Foto Surat Jalan / Link Tuton"
              className="dh-input"
            />
          </div>

          <div className="dh-field">
            <label htmlFor={contentId} className="dh-label">
              Teks atau tautan (opsional jika melampirkan foto)
            </label>
            <textarea
              id={contentId}
              rows={3}
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tempel teks, tautan, atau tekan Ctrl+V untuk menempel screenshot..."
              className="dh-textarea"
            />
          </div>

          <div
            className="dh-drop-upload-zone"
            data-dragging={isDragging ? 'true' : 'false'}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={(e) => void handleDropFile(e)}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              style={{ display: 'none' }}
              aria-label="Pilih foto atau screenshot untuk Ditya Drop"
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.55rem' }}>
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 720 }}>
                  Lampiran Foto / Screenshot
                </div>
                <div className="dh-person-sub">
                  {compressingImage
                    ? 'Mengompresi foto agar unggahan cepat...'
                    : 'Tarik gambar, tempel (Ctrl+V), pilih file, atau kirim foto langsung ke @DityaHub_Bot (maks. 2 MB).'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressingImage || submitting}
                className="dh-btn"
              >
                {compressingImage ? 'Memproses...' : 'Pilih Foto / Screenshot'}
              </button>
            </div>

            {attachedImage ? (
              <div className="dh-drop-attach-preview">
                <img
                  src={attachedImage.dataUrl}
                  alt={attachedImage.name}
                  width={64}
                  height={64}
                  className="dh-drop-attach-thumb"
                />
                <div style={{ flex: '1 1 160px', minInlineSize: 0 }}>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {attachedImage.name}
                  </div>
                  <div className="dh-person-sub tabular">
                    {formatFileSize(attachedImage.sizeBytes)} • {attachedImage.width}x{attachedImage.height} px
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="dh-btn"
                >
                  Hapus Foto
                </button>
              </div>
            ) : null}
          </div>

          {pasteNotice ? (
            <div className="dh-person-sub" role="status" style={{ color: 'var(--amber-tint-text)' }}>
              {pasteNotice}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="submit"
              disabled={!canSubmit}
              className="dh-btn dh-btn-primary"
            >
              {submitting ? 'Mengirim...' : 'Kirim ke Drop'}
            </button>
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className="dh-btn"
            >
              Tempel Teks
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
              Belum ada teks atau foto tersimpan. Kirim dari HP, laptop, atau langsung kirim foto ke chat @DityaHub_Bot.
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
                  style={{ minBlockSize: '44px', paddingInline: '0.85rem', fontSize: '0.78rem' }}
                >
                  Bersihkan Semua
                </button>
              ) : null}
            </div>

            {items.map((item) => {
              const foundUrl = item.content ? extractFirstHttpUrl(item.content) : null;
              const isCopied = copiedId === item.id;
              const isQrOpen = openQrId === item.id;
              const qrSrc = qrDataUrls[item.id];
              const isQrLoading = qrLoadingId === item.id;
              const origin =
                typeof window !== 'undefined' && window.location.origin
                  ? window.location.origin
                  : 'https://ditya-hub.wahidityagilar6.workers.dev';
              const qrPayload = buildDropQrPayload(item, origin);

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
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 740 }}>
                        {item.label || (item.hasImage ? 'Lampiran Foto' : 'Catatan Cepat')}
                      </span>
                      {item.source === 'telegram' || item.label?.toLowerCase().includes('telegram') ? (
                        <span className="badge badge-cobalt">Telegram</span>
                      ) : null}
                    </span>
                    <span className="dh-person-sub tabular">
                      {formatCreatedWib(item.createdAt)} WIB • {formatRemainingHours(item.expiresAt)}
                    </span>
                  </div>

                  {item.hasImage && item.imageUrl ? (
                    <div className="dh-drop-img-wrap">
                      <img
                        src={item.imageUrl}
                        alt={item.label || item.imageName || 'Lampiran Ditya Drop'}
                        loading="lazy"
                        className="dh-drop-img"
                      />
                      <div className="dh-person-sub tabular" style={{ paddingInline: '0.15rem' }}>
                        {item.imageName || 'lampiran.jpg'}
                        {item.imageSize ? ` (${formatFileSize(item.imageSize)})` : ''}
                      </div>
                    </div>
                  ) : null}

                  {item.content ? (
                    <div className="dh-drop-content">{item.content}</div>
                  ) : null}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {item.content ? (
                      <button
                        type="button"
                        onClick={() => void handleCopyItem(item)}
                        className={`dh-btn ${isCopied ? 'dh-btn-primary' : ''}`}
                      >
                        {isCopied ? 'Tersalin' : 'Salin'}
                      </button>
                    ) : null}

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

                    {item.hasImage && item.imageUrl ? (
                      <>
                        <a
                          href={`${item.imageUrl}&download=1`}
                          download={item.imageName || 'ditya-drop.jpg'}
                          className="dh-btn"
                        >
                          Unduh Foto
                        </a>
                        <a
                          href={item.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dh-btn"
                        >
                          Buka Penuh
                        </a>
                      </>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => void handleToggleQr(item)}
                      aria-expanded={isQrOpen}
                      className={`dh-btn ${isQrOpen ? 'dh-btn-primary' : ''}`}
                    >
                      {isQrOpen ? 'Tutup QR' : 'Tampilkan QR'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteItem(item.id)}
                      className="dh-btn"
                    >
                      Hapus
                    </button>
                  </div>

                  {isQrOpen ? (
                    <div className="dh-drop-qr-box">
                      {isQrLoading ? (
                        <span className="dh-person-sub" role="status">
                          Membuat QR Code...
                        </span>
                      ) : qrError && !qrSrc ? (
                        <span className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)' }}>
                          {qrError}
                        </span>
                      ) : qrSrc ? (
                        <>
                          <div className="dh-drop-qr-frame">
                            <img
                              src={qrSrc}
                              alt={`QR Code untuk ${item.label || item.imageName || 'item Ditya Drop'}`}
                              width={184}
                              height={184}
                              className="dh-drop-qr-img"
                            />
                          </div>
                          <p className="dh-person-sub" style={{ textAlign: 'center', margin: 0 }}>
                            {qrPayload.kindLabel}
                          </p>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </NativeDialog>
  );
};

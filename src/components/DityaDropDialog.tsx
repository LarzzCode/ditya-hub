import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AirDropRadarPanel } from './AirDropRadarPanel';
import { ContinuityHubPanel } from './ContinuityHubPanel';
import { IosSwitch } from './IosSwitch';
import { NativeDialog } from './NativeDialog';
import type { ContinuityRemoteAction } from '../lib/continuityEngine';
import type { TapticKind } from '../lib/tapticEngine';
import {
  clearAllDropItems,
  clearTemporaryDropItems,
  createDropItem,
  deleteDropItem,
  extractFirstHttpUrl,
  fetchDropItems,
  togglePinDropItem,
  uploadDropBinaryFile,
  type DityaDropItem,
  type DropTtlMode,
} from '../lib/ecosystemData';
import {
  AIRDROP_ACCEPT_STRING,
  buildDropQrPayload,
  compressImageForDrop,
  formatFileSize,
  generateQrDataUrl,
  getDropFileMonogram,
  validateAndClassifyDropFile,
  type DropFileClassification,
} from '../lib/imageDropUtils';

interface DityaDropDialogProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'radar' | 'continuity' | 'cloud';
  activeView?: string;
  isStealth?: boolean;
  onRemoteCommand?: (command: ContinuityRemoteAction) => { ok: boolean; label: string };
  onTriggerTaptic?: (kind: TapticKind) => void;
}

interface QueuedDropFile {
  id: string;
  file: File;
  info: DropFileClassification;
  previewUrl?: string;
}

type DropFilterTab = 'all' | 'pinned' | 'documents' | 'media_text';

const MAX_QUEUE_FILES = 5;

const TTL_OPTIONS: ReadonlyArray<{ mode: DropTtlMode; label: string }> = [
  { mode: '24h', label: '24 Jam' },
  { mode: '3d', label: '3 Hari' },
  { mode: 'pinned', label: 'Pin Permanen' },
];

function formatRetentionRemaining(item: DityaDropItem): string {
  if (item.pinned || item.ttlMode === 'pinned' || item.expiresAt === 0) {
    return 'Pin Permanen';
  }
  const diffMs = Math.max(0, item.expiresAt - Date.now());
  const totalHours = Math.ceil(diffMs / 3_600_000);
  if (totalHours <= 1) return 'Kurang dari 1 jam lagi';
  if (totalHours > 24) {
    const days = Math.floor(totalHours / 24);
    const remHrs = totalHours % 24;
    return remHrs > 0 ? `Berlaku ${days} hr ${remHrs} jam` : `Berlaku ${days} hari`;
  }
  return `Berlaku ${totalHours} jam lagi`;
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

export const DityaDropDialog: React.FC<DityaDropDialogProps> = ({
  open,
  onClose,
  initialTab = 'radar',
  activeView = 'home',
  isStealth = false,
  onRemoteCommand,
  onTriggerTaptic,
}) => {
  const [dialogTab, setDialogTab] = useState<'radar' | 'continuity' | 'cloud'>(initialTab);
  const labelId = useId();
  const contentId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [label, setLabel] = useState('');
  const [content, setContent] = useState('');
  const [ttlMode, setTtlMode] = useState<DropTtlMode>('24h');
  const [autoCompressPhotos, setAutoCompressPhotos] = useState(true);
  const [queuedFiles, setQueuedFiles] = useState<QueuedDropFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [filterTab, setFilterTab] = useState<DropFilterTab>('all');
  const [items, setItems] = useState<DityaDropItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    index: number;
    total: number;
    fileName: string;
    pct: number;
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pinBusyId, setPinBusyId] = useState<string | null>(null);

  const [openPdfId, setOpenPdfId] = useState<string | null>(null);
  const [openQrId, setOpenQrId] = useState<string | null>(null);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [qrLoadingId, setQrLoadingId] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  const revokeQueuePreviews = useCallback((list: QueuedDropFile[]) => {
    for (const q of list) {
      if (q.previewUrl) {
        URL.revokeObjectURL(q.previewUrl);
      }
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchDropItems();
      setItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat isi Ditya AirDrop Pro.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setStatusNotice(null);
      setCopiedId(null);
      setOpenQrId(null);
      setOpenPdfId(null);
      setQrError(null);
      setIsDragging(false);
      return;
    }
    setDialogTab(initialTab);
    void loadItems();
  }, [initialTab, loadItems, open]);

  useEffect(() => {
    return () => {
      revokeQueuePreviews(queuedFiles);
    };
  }, [queuedFiles, revokeQueuePreviews]);

  const enqueueFiles = useCallback((fileList: FileList | File[]) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;
    setErrorMsg(null);
    setStatusNotice(null);

    const added: QueuedDropFile[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      try {
        const info = validateAndClassifyDropFile(file);
        const previewUrl =
          info.category === 'image' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(file)
            : undefined;
        added.push({
          id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          info,
          previewUrl,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `File ${file.name} ditolak.`);
      }
    }

    if (added.length > 0) {
      setQueuedFiles((prev) => {
        const merged = [...prev, ...added];
        if (merged.length > MAX_QUEUE_FILES) {
          revokeQueuePreviews(merged.slice(MAX_QUEUE_FILES));
          errors.push(`Maksimal ${MAX_QUEUE_FILES} file sekaligus dalam satu antrean unggah.`);
        }
        return merged.slice(0, MAX_QUEUE_FILES);
      });
    }

    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    }
  }, [revokeQueuePreviews]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      enqueueFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleFormPaste = (e: React.ClipboardEvent<HTMLFormElement>) => {
    const clipItems = e.clipboardData?.items;
    if (!clipItems) return;
    const files: File[] = [];
    for (const clipItem of Array.from(clipItems)) {
      if (clipItem.kind === 'file') {
        const file = clipItem.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      enqueueFiles(files);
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

  const handleDropFiles = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      enqueueFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveQueuedFile = (queueId: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((q) => q.id === queueId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== queueId);
    });
  };

  const handlePasteClipboard = async () => {
    setStatusNotice(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setStatusNotice('Browser ini belum mengizinkan tempel otomatis. Silakan tempel manual ke kotak teks.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setStatusNotice('Clipboard teks saat ini masih kosong.');
        return;
      }
      setContent(clip);
    } catch {
      setStatusNotice('Izin tempel clipboard ditolak. Silakan tempel manual (Ctrl+V / tahan kotak teks).');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed && queuedFiles.length === 0) return;

    setSubmitting(true);
    setErrorMsg(null);
    setStatusNotice(null);

    try {
      let latestItems = items;
      if (queuedFiles.length > 0) {
        const totalFiles = queuedFiles.length;
        for (let i = 0; i < totalFiles; i += 1) {
          const entry = queuedFiles[i];
          setUploadProgress({
            index: i + 1,
            total: totalFiles,
            fileName: entry.info.fileName,
            pct: 5,
          });

          const noteForItem = i === 0 ? trimmed : '';
          const customLabel =
            totalFiles === 1 ? label.trim() : label.trim() || entry.info.fileName.slice(0, 60);

          if (autoCompressPhotos && entry.info.compressibleRasterImage) {
            try {
              const compressed = await compressImageForDrop(entry.file);
              setUploadProgress({
                index: i + 1,
                total: totalFiles,
                fileName: compressed.name,
                pct: 60,
              });
              latestItems = await createDropItem(
                noteForItem,
                customLabel,
                {
                  dataUrl: compressed.dataUrl,
                  name: compressed.name,
                  mime: compressed.mime,
                },
                ttlMode
              );
              continue;
            } catch {
              // Fall back to direct raw binary upload if client canvas compression is unsuitable
            }
          }

          latestItems = await uploadDropBinaryFile({
            file: entry.file,
            fileName: entry.info.fileName,
            mime: entry.info.mime,
            label: customLabel,
            note: noteForItem,
            ttlMode,
            onProgress: (loaded, total) => {
              const pct = Math.max(5, Math.min(99, Math.round((loaded / total) * 100)));
              setUploadProgress({
                index: i + 1,
                total: totalFiles,
                fileName: entry.info.fileName,
                pct,
              });
            },
          });
        }
        setUploadProgress(null);
        setItems(latestItems);
        revokeQueuePreviews(queuedFiles);
        setQueuedFiles([]);
        setStatusNotice(
          `${totalFiles} file berhasil dikirim ke Ditya AirDrop Pro (${TTL_OPTIONS.find((t) => t.mode === ttlMode)?.label || '24 Jam'}).`
        );
      } else {
        latestItems = await createDropItem(trimmed, label.trim(), null, ttlMode);
        setItems(latestItems);
        setStatusNotice('Teks atau tautan berhasil disimpan ke Ditya AirDrop Pro.');
      }

      setContent('');
      setLabel('');
    } catch (err) {
      setUploadProgress(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim item ke Ditya AirDrop Pro.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyItem = async (item: DityaDropItem) => {
    const mediaPath = item.fileUrl || item.imageUrl || '';
    const textToCopy =
      item.content || (mediaPath ? `${window.location.origin}${mediaPath}` : '');
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  const handleTogglePin = async (item: DityaDropItem) => {
    if (pinBusyId) return;
    const nextPinned = item.pinned !== true;
    setPinBusyId(item.id);
    setErrorMsg(null);
    try {
      const nextList = await togglePinDropItem(item.id, nextPinned, nextPinned ? 'pinned' : '24h');
      setItems(nextList);
      setStatusNotice(nextPinned ? 'Item di-pin permanen.' : 'Pin dilepas (kedaluwarsa 24 jam).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status pin.');
    } finally {
      setPinBusyId(null);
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
    if (openPdfId === id) setOpenPdfId(null);
    try {
      const nextList = await deleteDropItem(id);
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus item Ditya AirDrop Pro.');
    }
  };

  const handleClearTemporary = async () => {
    setErrorMsg(null);
    setOpenQrId(null);
    setOpenPdfId(null);
    try {
      const nextList = await clearTemporaryDropItems();
      setItems(nextList);
      setStatusNotice('Semua item sementara dibersihkan; file yang di-pin tetap aman.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan item sementara.');
    }
  };

  const handleClearAll = async () => {
    setErrorMsg(null);
    setOpenQrId(null);
    setOpenPdfId(null);
    try {
      const nextList = await clearAllDropItems();
      setItems(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan semua item.');
    }
  };

  const pinnedCount = useMemo(() => items.filter((i) => i.pinned === true).length, [items]);
  const docCount = useMemo(
    () => items.filter((i) => i.hasFile && i.fileCategory && i.fileCategory !== 'image').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filterTab === 'pinned') {
      return items.filter((i) => i.pinned === true);
    }
    if (filterTab === 'documents') {
      return items.filter((i) => i.hasFile && i.fileCategory && i.fileCategory !== 'image');
    }
    if (filterTab === 'media_text') {
      return items.filter((i) => !i.fileCategory || i.fileCategory === 'image');
    }
    return items;
  }, [filterTab, items]);

  const canSubmit = Boolean(content.trim() || queuedFiles.length > 0) && !submitting;

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Ditya AirDrop & Continuity"
      subtitle={
        dialogTab === 'radar'
          ? 'Kirim file langsung HP <-> Laptop via WebRTC P2P tanpa batas ukuran dan tanpa simpan di server.'
          : dialogTab === 'continuity'
          ? 'Continuity Camera, Stream Deck jarak jauh, dan radar baterai langsung HP <-> Laptop (P2P).'
          : 'Kirim file PDF, Excel, Word, ZIP, foto, atau teks lintas iPhone, laptop, dan @DityaHub_Bot (maks. 10 MB/file).'
      }
    >
      <div className="dh-dialog-body">
        <div
          role="tablist"
          aria-label="Pilih mode Ditya AirDrop dan Continuity"
          className="p2p-seg-shell"
          style={
            {
              '--p2p-seg-count': 3,
              '--p2p-seg-idx': dialogTab === 'radar' ? 0 : dialogTab === 'continuity' ? 1 : 2,
            } as React.CSSProperties
          }
        >
          <span className="p2p-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={dialogTab === 'radar'}
            className="p2p-seg-btn"
            onClick={() => setDialogTab('radar')}
          >
            Radar P2P
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dialogTab === 'continuity'}
            className="p2p-seg-btn"
            onClick={() => setDialogTab('continuity')}
          >
            Continuity
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dialogTab === 'cloud'}
            className="p2p-seg-btn"
            onClick={() => setDialogTab('cloud')}
          >
            Cloud ({items.length})
          </button>
        </div>

        {dialogTab === 'radar' ? (
          <AirDropRadarPanel active={open && dialogTab === 'radar'} />
        ) : dialogTab === 'continuity' ? (
          <ContinuityHubPanel
            active={open && dialogTab === 'continuity'}
            activeView={activeView}
            isStealth={isStealth}
            onRemoteCommand={onRemoteCommand}
            onTriggerTaptic={onTriggerTaptic}
          />
        ) : (
        <>
        <form onSubmit={handleSubmit} onPaste={handleFormPaste} className="dh-dialog-body">
          <div className="dh-field">
            <label htmlFor={labelId} className="dh-label">
              Judul / Catatan Singkat (opsional)
            </label>
            <input
              id={labelId}
              type="text"
              maxLength={60}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Misal: Rekap Shift Des / Modul Sistem Informasi UT"
              className="dh-input"
            />
          </div>

          <div className="dh-field">
            <label htmlFor={contentId} className="dh-label">
              Teks atau tautan (opsional jika melampirkan file)
            </label>
            <textarea
              id={contentId}
              rows={2}
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tempel teks, tautan, atau tekan Ctrl+V untuk menempel file/screenshot..."
              className="dh-textarea"
            />
          </div>

          <div className="dh-field">
            <span className="dh-label">Durasi Simpan</span>
            <div className="dh-chip-rail" role="group" aria-label="Pilih durasi simpan file">
              {TTL_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  aria-pressed={ttlMode === opt.mode}
                  onClick={() => setTtlMode(opt.mode)}
                  className="dh-pill-chip"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="dh-drop-upload-zone"
            data-dragging={isDragging ? 'true' : 'false'}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDropFiles}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={AIRDROP_ACCEPT_STRING}
              onChange={handleFileChange}
              style={{ display: 'none' }}
              aria-label="Pilih satu atau beberapa file (PDF, Excel, Word, ZIP, atau foto) untuk Ditya AirDrop Pro"
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.55rem' }}>
              <div style={{ flex: '1 1 200px', minInlineSize: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 720 }}>
                  Lampiran Multi-File &amp; Dokumen (maks. 10 MB/file)
                </div>
                <div className="dh-person-sub">
                  Tarik lepas file PDF, Excel (.xlsx/.csv), Word, PPTX, ZIP, atau foto sekaligus, atau kirim langsung ke chat @DityaHub_Bot.
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
                className="dh-btn"
              >
                Pilih File / Foto
              </button>
            </div>

            <IosSwitch
              label="Kompres Foto Otomatis"
              description="Kecilkan resolusi foto kamera agar upload cepat; file PDF/Excel/Word tetap utuh asli."
              checked={autoCompressPhotos}
              disabled={submitting}
              onChange={setAutoCompressPhotos}
            />

            {queuedFiles.length > 0 ? (
              <div className="dh-drop-queue-list" aria-label="Antrean file siap kirim">
                {queuedFiles.map((q) => (
                  <div key={q.id} className="dh-drop-queue-row">
                    {q.previewUrl ? (
                      <img
                        src={q.previewUrl}
                        alt={q.info.fileName}
                        width={40}
                        height={40}
                        className="dh-drop-attach-thumb"
                        style={{ inlineSize: '40px', blockSize: '40px' }}
                      />
                    ) : (
                      <span className="dh-drop-monogram" data-cat={q.info.category} aria-hidden="true">
                        {q.info.monogram}
                      </span>
                    )}
                    <div style={{ flex: '1 1 150px', minInlineSize: 0 }}>
                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {q.info.fileName}
                      </div>
                      <div className="dh-person-sub tabular">
                        {formatFileSize(q.file.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRemoveQueuedFile(q.id)}
                      className="dh-btn"
                    >
                      Batal
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="ios-disclosure" hidden={!uploadProgress}>
              {uploadProgress ? (
                <div className="dh-drop-progress-wrap">
                  <div className="dh-drop-progress-meta">
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Mengunggah ({uploadProgress.index}/{uploadProgress.total}): {uploadProgress.fileName}
                    </span>
                    <span className="tabular">{uploadProgress.pct}%</span>
                  </div>
                  <progress
                    max={100}
                    value={uploadProgress.pct}
                    aria-label={`Progres unggahan ${uploadProgress.fileName}`}
                    className="dh-drop-progress"
                  />
                </div>
              ) : null}
            </div>
          </div>

          {statusNotice ? (
            <div className="dh-person-sub" role="status" style={{ color: 'var(--cobalt-tint-text)', fontWeight: 650 }}>
              {statusNotice}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="submit"
              disabled={!canSubmit}
              className="dh-btn dh-btn-primary"
            >
              {submitting
                ? 'Mengunggah...'
                : queuedFiles.length > 1
                  ? `Kirim ${queuedFiles.length} File ke AirDrop`
                  : 'Kirim ke AirDrop Pro'}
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
            Memuat isi Ditya AirDrop Pro...
          </div>
        ) : items.length === 0 ? (
          <div className="dh-state-box">
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Belum ada file, foto, atau catatan tersimpan. Tarik file ke atas atau kirim dokumen ke chat @DityaHub_Bot.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div className="dh-chip-rail" role="tablist" aria-label="Filter isi Ditya AirDrop Pro">
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'all'}
                onClick={() => setFilterTab('all')}
                className="dh-pill-chip"
              >
                Semua ({items.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'pinned'}
                onClick={() => setFilterTab('pinned')}
                className="dh-pill-chip"
              >
                Dipin ({pinnedCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'documents'}
                onClick={() => setFilterTab('documents')}
                className="dh-pill-chip"
              >
                Dokumen ({docCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterTab === 'media_text'}
                onClick={() => setFilterTab('media_text')}
                className="dh-pill-chip"
              >
                Foto &amp; Teks
              </button>
            </div>

            {items.length > 1 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '0.45rem' }}>
                {pinnedCount > 0 && pinnedCount < items.length ? (
                  <button
                    type="button"
                    onClick={() => void handleClearTemporary()}
                    className="dh-btn"
                    style={{ minBlockSize: '44px', paddingInline: '0.85rem', fontSize: '0.78rem' }}
                  >
                    Bersihkan Sementara
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleClearAll()}
                  className="dh-btn"
                  style={{ minBlockSize: '44px', paddingInline: '0.85rem', fontSize: '0.78rem' }}
                >
                  Bersihkan Semua
                </button>
              </div>
            ) : null}

            {filteredItems.map((item) => {
              const foundUrl = item.content ? extractFirstHttpUrl(item.content) : null;
              const isCopied = copiedId === item.id;
              const isQrOpen = openQrId === item.id;
              const isPdfOpen = openPdfId === item.id;
              const isPinned = item.pinned === true || item.ttlMode === 'pinned';
              const isPdfFile = item.hasFile && item.fileCategory === 'pdf';
              const isImageOnly =
                (item.hasImage && item.imageUrl && (!item.fileCategory || item.fileCategory === 'image'));
              const fileDownloadUrl = item.fileUrl || item.imageUrl || '';
              const fileNameDisplay = item.fileName || item.imageName || 'lampiran';
              const fileSizeDisplay = item.fileSize || item.imageSize || 0;
              const monogram = getDropFileMonogram(fileNameDisplay, item.fileCategory);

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
                        {item.label || (item.hasFile ? fileNameDisplay : item.hasImage ? 'Lampiran Foto' : 'Catatan Cepat')}
                      </span>
                      {isPinned ? (
                        <span className="badge badge-emerald">Dipin</span>
                      ) : null}
                      {item.source === 'telegram' || item.label?.toLowerCase().includes('telegram') ? (
                        <span className="badge badge-cobalt">Telegram</span>
                      ) : null}
                    </span>
                    <span className="dh-person-sub tabular">
                      {formatCreatedWib(item.createdAt)} WIB • {formatRetentionRemaining(item)}
                    </span>
                  </div>

                  {isImageOnly && fileDownloadUrl ? (
                    <div className="dh-drop-img-wrap">
                      <img
                        src={fileDownloadUrl}
                        alt={item.label || fileNameDisplay}
                        loading="lazy"
                        className="dh-drop-img"
                      />
                      <div className="dh-person-sub tabular" style={{ paddingInline: '0.15rem' }}>
                        {fileNameDisplay}
                        {fileSizeDisplay ? ` (${formatFileSize(fileSizeDisplay)})` : ''}
                      </div>
                    </div>
                  ) : item.hasFile && fileDownloadUrl ? (
                    <div className="dh-drop-file-card">
                      <span className="dh-drop-monogram" data-cat={item.fileCategory || 'document'} aria-hidden="true">
                        {monogram}
                      </span>
                      <div style={{ flex: '1 1 160px', minInlineSize: 0 }}>
                        <div
                          style={{
                            fontSize: '0.84rem',
                            fontWeight: 720,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {fileNameDisplay}
                        </div>
                        <div className="dh-person-sub tabular">
                          {fileSizeDisplay ? formatFileSize(fileSizeDisplay) : 'Dokumen AirDrop'}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {item.content ? (
                    <div className="dh-drop-content">{item.content}</div>
                  ) : null}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      disabled={pinBusyId === item.id}
                      onClick={() => void handleTogglePin(item)}
                      aria-pressed={isPinned}
                      className={`dh-btn ${isPinned ? 'dh-btn-primary' : ''}`}
                    >
                      {pinBusyId === item.id ? 'Menyimpan...' : isPinned ? 'Dipin' : 'Pin'}
                    </button>

                    {fileDownloadUrl ? (
                      <a
                        href={`${fileDownloadUrl}&download=1`}
                        download={fileNameDisplay}
                        className="dh-btn"
                      >
                        {isImageOnly ? 'Unduh Foto' : 'Unduh File'}
                      </a>
                    ) : null}

                    {isPdfFile && fileDownloadUrl ? (
                      <button
                        type="button"
                        onClick={() => setOpenPdfId((prev) => (prev === item.id ? null : item.id))}
                        aria-expanded={isPdfOpen}
                        className={`dh-btn ${isPdfOpen ? 'dh-btn-primary' : ''}`}
                      >
                        {isPdfOpen ? 'Tutup PDF' : 'Pratinjau PDF'}
                      </button>
                    ) : null}

                    {isImageOnly && fileDownloadUrl ? (
                      <a
                        href={fileDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dh-btn"
                      >
                        Buka Penuh
                      </a>
                    ) : null}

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

                  {isPdfFile && fileDownloadUrl ? (
                    <div className="ios-disclosure" hidden={!isPdfOpen}>
                      {isPdfOpen ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <iframe
                            src={fileDownloadUrl}
                            title={`Pratinjau PDF ${fileNameDisplay}`}
                            className="dh-drop-pdf-frame"
                          />
                          <a
                            href={fileDownloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="dh-btn"
                          >
                            Buka PDF di Tab Baru
                          </a>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="ios-disclosure" hidden={!isQrOpen}>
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
                                alt={`QR Code untuk ${item.label || fileNameDisplay || 'item Ditya AirDrop Pro'}`}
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
                </div>
              );
            })}
          </div>
        )}
        </>
        )}
      </div>
    </NativeDialog>
  );
};

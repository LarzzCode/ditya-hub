import React, { useEffect, useMemo, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  buildSevenDayScheduleRows,
  buildSevenDayTextSummary,
  renderSevenDayCardPng,
} from '../lib/scheduleShareCard';
import type { ScheduleDataset } from '../lib/shiftEngine';

interface ScheduleShareDialogProps {
  open: boolean;
  onClose: () => void;
  dataset: ScheduleDataset;
  startDate: string;
}

export const ScheduleShareDialog: React.FC<ScheduleShareDialogProps> = ({
  open,
  onClose,
  dataset,
  startDate,
}) => {
  const rows = useMemo(
    () => buildSevenDayScheduleRows(dataset, startDate),
    [dataset, startDate]
  );
  const fallbackText = useMemo(() => buildSevenDayTextSummary(rows), [rows]);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [filename, setFilename] = useState<string>(`jadwal-7-hari-${startDate}.png`);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [textCopied, setTextCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setRendering(true);
    setErrorMsg(null);
    setTextCopied(false);

    void renderSevenDayCardPng(rows)
      .then((res) => {
        if (!active) return;
        setPreviewUrl(res.dataUrl);
        setPngBlob(res.blob);
        setFilename(res.filename);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat kartu gambar jadwal.');
      })
      .finally(() => {
        if (active) setRendering(false);
      });

    return () => {
      active = false;
    };
  }, [open, rows]);

  const handleDownloadPng = () => {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleShareWhatsApp = async () => {
    if (pngBlob) {
      const file = new File([pngBlob], filename, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: 'Jadwal Kerja 7 Hari (Ditya Hub)',
            text: fallbackText,
          });
          return;
        } catch {
          // User canceled native share or fallback to WhatsApp link
        }
      }
      handleDownloadPng();
    }

    const waUrl = `https://wa.me/?text=${encodeURIComponent(fallbackText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(fallbackText);
      setTextCopied(true);
      window.setTimeout(() => setTextCopied(false), 2400);
    } catch {
      setTextCopied(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Bagikan Kartu Jadwal 7 Hari"
      subtitle="Pratinjau gambar PNG siap kirim ke WhatsApp keluarga atau rekan kerja."
    >
      <div className="dh-dialog-body">
        {rendering ? (
          <div className="dh-state-box" role="status">
            Menyiapkan kartu jadwal PNG resolusi tinggi...
          </div>
        ) : errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert">
            {errorMsg}
          </div>
        ) : previewUrl ? (
          <div className="dh-share-preview-wrap">
            <img
              src={previewUrl}
              alt={`Kartu jadwal kerja 7 hari mulai ${startDate}`}
              className="dh-share-preview"
            />
          </div>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => void handleShareWhatsApp()}
            disabled={rendering}
            className="dh-btn dh-btn-primary"
          >
            Bagikan ke WhatsApp / Aplikasi
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={rendering || !previewUrl}
            className="dh-btn"
          >
            Unduh PNG
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="dh-btn"
          >
            {textCopied ? 'Teks Disalin' : 'Salin Teks Jadwal'}
          </button>
        </div>
      </div>
    </NativeDialog>
  );
};

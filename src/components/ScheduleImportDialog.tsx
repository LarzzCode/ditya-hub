import React, { useId, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import { parseDelimitedSchedule, parseUploadedScheduleFile } from '../lib/scheduleParser';
import type { ScheduleDataset } from '../lib/shiftEngine';

interface ScheduleImportDialogProps {
  open: boolean;
  onClose: () => void;
  currentLabel: string;
  isCustomSchedule: boolean;
  onImportSuccess: (dataset: ScheduleDataset) => void;
  onResetDefault: () => void;
}

export const ScheduleImportDialog: React.FC<ScheduleImportDialogProps> = ({
  open,
  onClose,
  currentLabel,
  isCustomSchedule,
  onImportSuccess,
  onResetDefault,
}) => {
  const fileInputId = useId();
  const pasteInputId = useId();
  const [pasteText, setPasteText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const parsed = await parseUploadedScheduleFile(file);
      onImportSuccess(parsed);
      setStatusMsg(
        `Berhasil memuat ${parsed.people.length} personel dan ${parsed.dates.length} hari jadwal dari ${file.name}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file jadwal.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) {
      setErrorMsg('Tempelkan baris tabel dari Excel atau CSV terlebih dahulu.');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsed = parseDelimitedSchedule(pasteText, 'Jadwal Tempel Manual');
      onImportSuccess(parsed);
      setPasteText('');
      setStatusMsg(
        `Berhasil menyimpan ${parsed.people.length} personel (${parsed.dates[0]} s/d ${parsed.dates[parsed.dates.length - 1]}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Format teks jadwal tidak dikenali.');
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Perbarui Jadwal Shift WH"
      subtitle={`Aktif saat ini: ${currentLabel}`}
    >
      <div className="dh-field">
        <label htmlFor={fileInputId} className="dh-label">
          Pilih file Excel (.xlsx / .xls) atau CSV dari kantor
        </label>
        <input
          id={fileInputId}
          type="file"
          accept=".xlsx,.xls,.csv,.tsv"
          onChange={handleFileChange}
          disabled={loading}
          className="dh-input"
        />
      </div>

      <form onSubmit={handlePasteSubmit} className="dh-field">
        <label htmlFor={pasteInputId} className="dh-label">
          Atau salin-tempel langsung sel tabel dari Excel (termasuk baris tanggal YYYY-MM-DD)
        </label>
        <textarea
          id={pasteInputId}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="No	Position	Name	Source	Company	Warehouse	Group	2027-01-01..."
          className="dh-textarea"
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.35rem' }}>
          <button type="submit" className="dh-btn dh-btn-primary" disabled={loading}>
            {loading ? 'Memproses jadwal...' : 'Simpan Teks Jadwal'}
          </button>
          {isCustomSchedule ? (
            <button
              type="button"
              onClick={() => {
                onResetDefault();
                setStatusMsg('Dikembalikan ke jadwal bawaan Linc Group (28 Nov - 31 Des 2026).');
                setErrorMsg(null);
              }}
              className="dh-btn"
            >
              Kembalikan Jadwal Des 2026
            </button>
          ) : null}
        </div>
      </form>

      {loading ? (
        <div className="dh-state-box" role="status" aria-live="polite">
          Membaca struktur sheet dan memetakan kolom tanggal...
        </div>
      ) : null}

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          {errorMsg}
        </div>
      ) : null}

      {statusMsg ? (
        <div className="dh-state-box badge-emerald" role="status" aria-live="polite">
          {statusMsg}
        </div>
      ) : null}
    </NativeDialog>
  );
};

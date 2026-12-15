import React, { useId, useState } from 'react';
import { IosSwitch } from './IosSwitch';
import { NativeDialog } from './NativeDialog';
import { parseDelimitedSchedule, parseUploadedScheduleFile } from '../lib/scheduleParser';
import {
  publishPublicCloudRoster,
  resetPublicCloudRoster,
} from '../lib/publicWarehouseEngine';
import type { ScheduleDataset } from '../lib/shiftEngine';

interface ScheduleImportDialogProps {
  open: boolean;
  onClose: () => void;
  currentLabel: string;
  activeDataset?: ScheduleDataset;
  isCustomSchedule: boolean;
  onImportSuccess: (dataset: ScheduleDataset) => void;
  onResetDefault: () => void;
}

export const ScheduleImportDialog: React.FC<ScheduleImportDialogProps> = ({
  open,
  onClose,
  currentLabel,
  activeDataset,
  isCustomSchedule,
  onImportSuccess,
  onResetDefault,
}) => {
  const fileInputId = useId();
  const pasteInputId = useId();
  const pinInputId = useId();
  const [pasteText, setPasteText] = useState('');
  const [loading, setLoading] = useState(false);
  const [publishPublic, setPublishPublic] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const maybeSyncPublicRoster = async (ds: ScheduleDataset, baseStatus: string) => {
    if (!publishPublic) {
      setStatusMsg(baseStatus);
      return;
    }
    const res = await publishPublicCloudRoster(ds, pinCode.trim());
    if (!res.ok) {
      setErrorMsg(
        `Jadwal lokal tersimpan, tetapi sinkron ke /jadwal-wh gagal: ${res.error || 'PIN diperlukan.'}`
      );
      setStatusMsg(baseStatus);
      return;
    }
    setStatusMsg(`${baseStatus} Sekaligus dipublikasikan ke Portal Publik (/jadwal-wh).`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const parsed = await parseUploadedScheduleFile(file);
      onImportSuccess(parsed);
      await maybeSyncPublicRoster(
        parsed,
        `Berhasil memuat ${parsed.people.length} personel dan ${parsed.dates.length} hari jadwal dari ${file.name}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file jadwal.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) {
      setErrorMsg('Tempelkan baris tabel dari Excel atau CSV terlebih dahulu.');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const parsed = parseDelimitedSchedule(pasteText, 'Jadwal Tempel Manual');
      onImportSuccess(parsed);
      setPasteText('');
      await maybeSyncPublicRoster(
        parsed,
        `Berhasil menyimpan ${parsed.people.length} personel (${parsed.dates[0]} s/d ${parsed.dates[parsed.dates.length - 1]}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Format teks jadwal tidak dikenali.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCloudSync = async () => {
    if (!activeDataset) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await publishPublicCloudRoster(activeDataset, pinCode.trim());
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal menyinkronkan ke Portal Publik.');
      } else {
        setStatusMsg(
          `Berhasil menerbitkan ${activeDataset.people.length} personel ke Portal Publik (/jadwal-wh).`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetCloudPortal = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await resetPublicCloudRoster(pinCode.trim());
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal mereset jadwal cloud Portal Publik.');
      } else {
        setStatusMsg('Portal Publik (/jadwal-wh) dikembalikan ke jadwal bawaan Des 2026.');
      }
    } finally {
      setLoading(false);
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

      <div
        style={{
          padding: '0.78rem 0.85rem',
          borderRadius: '16px',
          background: 'var(--bg-raised)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
        }}
      >
        <IosSwitch
          label="Sinkronkan ke Portal Publik (/jadwal-wh)"
          description="Perbarui jadwal rekan kerja di /jadwal-wh (memerlukan PIN Privasi jika aktif)."
          checked={publishPublic}
          onChange={setPublishPublic}
        />

        <div className="ios-disclosure" data-open={publishPublic ? 'true' : 'false'}>
          <div className="ios-disclosure-inner">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingTop: '0.25rem' }}>
              <div className="dh-field">
                <label htmlFor={pinInputId} className="dh-label">
                  PIN Otorisasi (4-6 angka jika Kunci Privasi aktif)
                </label>
                <input
                  id={pinInputId}
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Masukkan PIN..."
                  className="dh-input"
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {activeDataset ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleManualCloudSync()}
                    className="dh-btn dh-btn-primary"
                  >
                    Terbitkan Jadwal Aktif Sekarang
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleResetCloudPortal()}
                  className="dh-btn"
                >
                  Reset Cloud Portal Publik
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="dh-state-box" role="status" aria-live="polite">
          Memproses dan menyinkronkan jadwal...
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

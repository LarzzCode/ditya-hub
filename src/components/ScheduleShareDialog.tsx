import React, { useEffect, useId, useMemo, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  buildCustomDateScheduleRows,
  buildSelectedPeopleRows,
  buildSelectedPeopleTextSummary,
  buildSevenDayTextSummary,
  renderSelectedPeopleCardPng,
  renderSevenDayCardPng,
} from '../lib/scheduleShareCard';
import {
  OWNER_GROUP,
  addDaysIso,
  formatDateChip,
  formatDateIdShort,
  getShiftMeta,
  resolveOwnerShiftForDate,
  type ScheduleDataset,
} from '../lib/shiftEngine';

interface ScheduleShareDialogProps {
  open: boolean;
  onClose: () => void;
  dataset: ScheduleDataset;
  startDate: string;
}

type ShareMode = 'dates' | 'people';

export const ScheduleShareDialog: React.FC<ScheduleShareDialogProps> = ({
  open,
  onClose,
  dataset,
  startDate,
}) => {
  const searchInputId = useId();
  const [mode, setMode] = useState<ShareMode>('dates');

  const candidateDates = useMemo(
    () => Array.from({ length: 14 }, (_, idx) => addDaysIso(startDate, idx)),
    [startDate]
  );

  const [selectedDates, setSelectedDates] = useState<string[]>(() =>
    Array.from({ length: 7 }, (_, idx) => addDaysIso(startDate, idx))
  );

  const defaultGroupCIds = useMemo(
    () =>
      dataset.people
        .filter((p) => p.group === OWNER_GROUP)
        .slice(0, 15)
        .map((p) => p.id),
    [dataset.people]
  );

  const [selectedPeopleIds, setSelectedPeopleIds] = useState<string[]>(defaultGroupCIds);
  const [peopleSearch, setPeopleSearch] = useState('');

  // Reset default 7-day & Group C selection whenever dialog opens or startDate shifts
  useEffect(() => {
    if (!open) return;
    setSelectedDates(Array.from({ length: 7 }, (_, idx) => addDaysIso(startDate, idx)));
    if (selectedPeopleIds.length === 0) {
      setSelectedPeopleIds(defaultGroupCIds);
    }
    setPeopleSearch('');
    setTextCopied(false);
  }, [defaultGroupCIds, open, startDate]);

  const customDateRows = useMemo(
    () => buildCustomDateScheduleRows(dataset, selectedDates),
    [dataset, selectedDates]
  );

  const selectedPeopleRows = useMemo(
    () => buildSelectedPeopleRows(dataset, selectedPeopleIds, startDate),
    [dataset, selectedPeopleIds, startDate]
  );

  const fallbackText = useMemo(() => {
    if (mode === 'dates') {
      return buildSevenDayTextSummary(customDateRows);
    }
    return buildSelectedPeopleTextSummary(selectedPeopleRows, startDate);
  }, [customDateRows, mode, selectedPeopleRows, startDate]);

  const filteredPeopleOptions = useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    const list = q
      ? dataset.people.filter((p) =>
          `${p.name} ${p.position} ${p.group} ${p.warehouse}`.toLowerCase().includes(q)
        )
      : dataset.people;
    return list.slice(0, 45);
  }, [dataset.people, peopleSearch]);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [filename, setFilename] = useState<string>(`jadwal-7-hari-${startDate}.png`);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [textCopied, setTextCopied] = useState(false);

  const hasSelection =
    mode === 'dates' ? customDateRows.length > 0 : selectedPeopleRows.length > 0;

  useEffect(() => {
    if (!open) return;
    if (!hasSelection) {
      setPreviewUrl('');
      setPngBlob(null);
      setRendering(false);
      return;
    }

    let active = true;
    setRendering(true);
    setErrorMsg(null);

    const timer = window.setTimeout(() => {
      const renderTask =
        mode === 'dates'
          ? renderSevenDayCardPng(customDateRows)
          : renderSelectedPeopleCardPng(selectedPeopleRows, startDate);

      void renderTask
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
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [customDateRows, hasSelection, mode, open, selectedPeopleRows, startDate]);

  const toggleDateSelection = (iso: string) => {
    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso]
    );
  };

  const togglePersonSelection = (id: string) => {
    setSelectedPeopleIds((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      if (prev.length >= 15) return prev;
      return [...prev, id];
    });
  };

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
            title: 'Kartu Jadwal Kerja (Ditya Hub)',
            text: fallbackText,
          });
          return;
        } catch {
          // Fallback to download + WA text
        }
      }
      handleDownloadPng();
    }

    const waUrl = `https://wa.me/?text=${encodeURIComponent(fallbackText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    if (!fallbackText) return;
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
      title="Bagikan Kartu Jadwal"
      subtitle="Pilih tanggal pribadi atau pilih personel gudang untuk dijadikan gambar PNG siap kirim ke WhatsApp."
    >
      <div className="dh-dialog-body">
        <div role="tablist" aria-label="Mode pilihan jadwal" className="ios-segmented" style={{ marginBlockEnd: '0.2rem' }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'dates'}
            onClick={() => setMode('dates')}
            className="ios-seg-btn tabular"
          >
            Pilih Tanggal ({selectedDates.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'people'}
            onClick={() => setMode('people')}
            className="ios-seg-btn tabular"
          >
            Pilih Personel ({selectedPeopleIds.length})
          </button>
        </div>

        {mode === 'dates' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={() => setSelectedDates(candidateDates.slice(0, 5))}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                5 Hari
              </button>
              <button
                type="button"
                onClick={() => setSelectedDates(candidateDates.slice(0, 7))}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                7 Hari
              </button>
              <button
                type="button"
                onClick={() => setSelectedDates(candidateDates)}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                14 Hari
              </button>
              <button
                type="button"
                onClick={() => setSelectedDates([])}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                Kosongkan
              </button>
            </div>

            <div className="dh-select-grid" role="group" aria-label="Pilih tanggal jadwal pribadi">
              {candidateDates.map((iso) => {
                const selected = selectedDates.includes(iso);
                const chip = formatDateChip(iso);
                const code = resolveOwnerShiftForDate(dataset, iso).code;
                const meta = getShiftMeta(code);
                return (
                  <button
                    key={iso}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleDateSelection(iso)}
                    className="dh-select-chip tabular"
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                      {chip.dow} {chip.dayNum} {chip.monthShort}
                    </span>
                    <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={() => setSelectedPeopleIds(defaultGroupCIds)}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                Group C
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedPeopleIds(
                    dataset.people
                      .filter((p) => p.roleGroup === 'Admin WH')
                      .slice(0, 15)
                      .map((p) => p.id)
                  )
                }
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                Admin WH
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedPeopleIds(
                    dataset.people
                      .filter((p) => ['1', '2', '3'].includes(p.shifts[startDate] || ''))
                      .slice(0, 15)
                      .map((p) => p.id)
                  )
                }
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                Shift Masuk ({formatDateIdShort(startDate)})
              </button>
              <button
                type="button"
                onClick={() => setSelectedPeopleIds([])}
                className="dh-btn"
                style={{ minBlockSize: '36px', paddingInline: '0.7rem', fontSize: '0.78rem' }}
              >
                Bersihkan
              </button>
            </div>

            <div className="dh-field">
              <label htmlFor={searchInputId} className="skip-link">
                Cari personel untuk dibagikan
              </label>
              <input
                id={searchInputId}
                type="search"
                value={peopleSearch}
                onChange={(e) => setPeopleSearch(e.target.value)}
                placeholder="Cari nama, posisi, atau grup (maks 15 personel)..."
                className="dh-input"
              />
            </div>

            <div className="dh-select-people-list" role="group" aria-label="Daftar personel">
              {filteredPeopleOptions.map((person) => {
                const checked = selectedPeopleIds.includes(person.id);
                const code = person.shifts[startDate] || '';
                const meta = getShiftMeta(code);
                return (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => togglePersonSelection(person.id)}
                    className="dh-select-person-row"
                  >
                    <span style={{ minInlineSize: 0 }}>
                      <span style={{ display: 'block', fontSize: '0.84rem', fontWeight: 720 }}>
                        {person.name}
                      </span>
                      <span className="dh-person-sub">
                        {person.position} • {person.warehouse} • {person.group}
                      </span>
                    </span>
                    <span className="dh-spotlight-badge tabular">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!hasSelection ? (
          <div className="dh-state-box">
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              {mode === 'dates'
                ? 'Pilih minimal 1 tanggal di atas untuk membuat gambar jadwal.'
                : 'Pilih minimal 1 personel untuk membuat gambar jadwal.'}
            </p>
          </div>
        ) : rendering ? (
          <div className="dh-state-box" role="status">
            Menyiapkan kartu jadwal PNG sesuai pilihan Anda...
          </div>
        ) : errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert">
            {errorMsg}
          </div>
        ) : previewUrl ? (
          <div className="dh-share-preview-wrap">
            <img
              src={previewUrl}
              alt="Pratinjau kartu jadwal pilihan"
              className="dh-share-preview"
            />
          </div>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => void handleShareWhatsApp()}
            disabled={rendering || !hasSelection}
            className="dh-btn dh-btn-primary"
          >
            Bagikan ke WhatsApp / Aplikasi
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={rendering || !previewUrl || !hasSelection}
            className="dh-btn"
          >
            Unduh PNG
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            disabled={!fallbackText}
            className="dh-btn"
          >
            {textCopied ? 'Teks Disalin' : 'Salin Teks Jadwal'}
          </button>
        </div>
      </div>
    </NativeDialog>
  );
};

import React, { useEffect, useId, useMemo, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  OWNER_NAME,
  formatDateIdShort,
  type PersonSchedule,
  type ScheduleDataset,
} from '../lib/shiftEngine';
import {
  buildOverlapShareText,
  computeShiftOverlap,
  type OverlapMode,
} from '../lib/shiftOverlap';

interface ShiftOverlapDialogProps {
  open: boolean;
  onClose: () => void;
  dataset: ScheduleDataset;
  todayIso: string;
}

type QuickGroupFilter = 'ALL' | 'Group C' | 'WH-A' | 'Admin WH';

export const ShiftOverlapDialog: React.FC<ShiftOverlapDialogProps> = ({
  open,
  onClose,
  dataset,
  todayIso,
}) => {
  const searchId = useId();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mode, setMode] = useState<OverlapMode>('same_off');
  const [groupFilter, setGroupFilter] = useState<QuickGroupFilter>('ALL');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }
    const owner = dataset.people.find((p) =>
      p.name.toLowerCase().includes(OWNER_NAME.toLowerCase())
    );
    if (owner) {
      setSelectedIds((prev) => (prev.length > 0 ? prev : [owner.id]));
    }
  }, [dataset.people, open]);

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.people.filter((p) => {
      if (groupFilter === 'Group C' && p.group !== 'Group C') return false;
      if (groupFilter === 'WH-A' && p.warehouse !== 'WH-A') return false;
      if (groupFilter === 'Admin WH' && p.roleGroup !== 'Admin WH') return false;
      if (!q) return true;
      return `${p.name} ${p.position} ${p.group} ${p.warehouse}`.toLowerCase().includes(q);
    });
  }, [dataset.people, groupFilter, query]);

  const selectedPeople = useMemo(
    () =>
      selectedIds
        .map((id) => dataset.people.find((p) => p.id === id))
        .filter((p): p is PersonSchedule => Boolean(p)),
    [dataset.people, selectedIds]
  );

  const matches = useMemo(
    () => computeShiftOverlap(dataset, selectedIds, mode, todayIso),
    [dataset, mode, selectedIds, todayIso]
  );

  const togglePerson = (id: string) => {
    setCopied(false);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  const handleCopyWhatsApp = async () => {
    if (selectedPeople.length < 2) return;
    const text = buildOverlapShareText(selectedPeople, matches, mode);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Cek Libur & Shift Bareng"
      subtitle="Pilih 2 sampai 6 personel gudang untuk menemukan tanggal OFF bersama atau shift yang sama."
    >
      <div className="dh-dialog-body">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {(
            [
              { id: 'same_off', label: 'Libur Bareng (OFF)' },
              { id: 'same_shift', label: 'Satu Shift Bareng' },
              { id: 'same_any', label: 'Semua Sama' },
            ] as Array<{ id: OverlapMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              aria-pressed={mode === tab.id}
              className={`dh-btn ${mode === tab.id ? 'dh-btn-primary' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="dh-field">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
            <label htmlFor={searchId} className="dh-label">
              Pilih Personel ({selectedPeople.length}/6 dipilih)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              {(['ALL', 'Group C', 'WH-A', 'Admin WH'] as QuickGroupFilter[]).map((gf) => (
                <button
                  key={gf}
                  type="button"
                  onClick={() => setGroupFilter(gf)}
                  aria-pressed={groupFilter === gf}
                  className={`dh-pill-chip ${groupFilter === gf ? 'dh-btn-primary' : ''}`}
                  style={{ minBlockSize: '36px', paddingBlock: '0.2rem' }}
                >
                  {gf === 'ALL' ? 'Semua' : gf}
                </button>
              ))}
            </div>
          </div>

          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama rekan, posisi, atau grup..."
            className="dh-input"
          />

          {selectedPeople.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              {selectedPeople.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePerson(p.id)}
                  className="dh-pill-chip"
                  aria-pressed="true"
                  title="Ketuk untuk hapus dari pilihan"
                >
                  <span>{p.name}</span>
                  <span>x</span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="dh-select-people-list" role="group" aria-label="Daftar personel WH">
            {filteredPeople.slice(0, 45).map((person) => {
              const checked = selectedIds.includes(person.id);
              const disabled = !checked && selectedIds.length >= 6;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => togglePerson(person.id)}
                  disabled={disabled}
                  aria-pressed={checked}
                  className="dh-select-person-row"
                >
                  <div style={{ minInlineSize: 0 }}>
                    <div className="dh-person-name">{person.name}</div>
                    <div className="dh-person-sub">
                      {person.position} • {person.warehouse} • {person.group}
                    </div>
                  </div>
                  <span className={`badge ${checked ? 'badge-cobalt' : 'badge-neutral'}`}>
                    {checked ? 'Dipilih' : 'Pilih'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="dh-state-box">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.55rem' }}>
            <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 740 }}>
              {selectedPeople.length < 2
                ? 'Pilih minimal 2 personel untuk melihat tanggal yang cocok'
                : `Ditemukan ${matches.length} tanggal cocok`}
            </span>
            {selectedPeople.length >= 2 ? (
              <button
                type="button"
                onClick={() => void handleCopyWhatsApp()}
                className={`dh-btn ${copied ? 'dh-btn-primary' : ''}`}
              >
                {copied ? 'Tersalin ke Clipboard' : 'Salin ke WhatsApp'}
              </button>
            ) : null}
          </div>

          {selectedPeople.length >= 2 ? (
            matches.length === 0 ? (
              <p className="dh-person-sub" style={{ margin: 0 }}>
                Tidak ada tanggal yang sama persis untuk kombinasi personel dan mode ini pada periode jadwal aktif.
              </p>
            ) : (
              <div className="dh-overlap-list">
                {matches.map((m) => (
                  <div key={m.isoDate} className="dh-overlap-row">
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 720 }}>
                        {formatDateIdShort(m.isoDate)} {m.isoDate === todayIso ? '(Hari Ini)' : ''}
                      </div>
                      <div className="dh-person-sub tabular">{m.shiftHours}</div>
                    </div>
                    <span
                      className={`badge tabular ${
                        m.code === 'OFF'
                          ? 'badge-emerald'
                          : m.code === '3'
                          ? 'badge-violet'
                          : 'badge-cobalt'
                      }`}
                    >
                      {m.code === 'OFF' ? 'OFF' : `Shift ${m.code}`}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>
      </div>
    </NativeDialog>
  );
};

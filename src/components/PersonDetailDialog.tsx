import React from 'react';
import { NativeDialog } from './NativeDialog';
import {
  formatDateChip,
  getInitials,
  getShiftMeta,
  resolveOwnerShiftForDate,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from '../lib/shiftEngine';

interface PersonDetailDialogProps {
  person: PersonSchedule | null;
  dataset: ScheduleDataset;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onClose: () => void;
}

function shiftBadgeClass(code: ShiftCode): string {
  if (code === '1' || code === '2') return 'badge-cobalt';
  if (code === '3') return 'badge-violet';
  if (code === 'OFF') return 'badge-emerald';
  if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') return 'badge-amber';
  return 'badge-neutral';
}

export const PersonDetailDialog: React.FC<PersonDetailDialogProps> = ({
  person,
  dataset,
  selectedDate,
  onSelectDate,
  onClose,
}) => {
  if (!person) return null;

  const sameShiftCount = dataset.dates.filter((iso) => {
    const pCode = person.shifts[iso];
    const gCode = resolveOwnerShiftForDate(dataset, iso).code;
    return pCode && pCode !== 'OFF' && pCode === gCode;
  }).length;

  return (
    <NativeDialog
      open={Boolean(person)}
      onClose={onClose}
      title="Detail Jadwal Personel"
      subtitle="Ketuk tanggal mana saja untuk melompat ke daftar shift hari tersebut"
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '0.45rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div
          className="dh-blue-tile dh-violet-tile"
          style={{ width: '52px', height: '52px', borderRadius: '15px', fontSize: '1rem' }}
          aria-hidden="true"
        >
          {getInitials(person.name)}
        </div>
        <div style={{ fontSize: '1.14rem', fontWeight: 750 }}>{person.name}</div>
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          {person.position} • {person.source || person.company}
        </div>
        <div className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '0.15rem' }}>
          {sameShiftCount} hari <span style={{ fontWeight: 500, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>/ satu shift bersama</span>
        </div>
        <div className="dh-obsidian-tags" style={{ justifyContent: 'center', marginTop: '0.25rem' }}>
          <span className="dh-obsidian-tag">{person.warehouse}</span>
          <span className="dh-obsidian-tag">{person.group}</span>
          {person.company ? <span className="dh-obsidian-tag">{person.company}</span> : null}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
          gap: '0.45rem',
          maxHeight: '42dvh',
          overflowY: 'auto',
          paddingRight: '0.2rem',
        }}
      >
        {dataset.dates.map((iso) => {
          const code = person.shifts[iso] || '';
          const meta = getShiftMeta(code);
          const chip = formatDateChip(iso);
          const ownerCode = resolveOwnerShiftForDate(dataset, iso).code;
          const isSelected = iso === selectedDate;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => {
                onSelectDate(iso);
                onClose();
              }}
              className={`dh-btn ${shiftBadgeClass(code)}`}
              style={{
                flexDirection: 'column',
                padding: '0.45rem 0.35rem',
                minHeight: '68px',
                outline: isSelected ? '2px solid var(--focus-ring)' : undefined,
              }}
            >
              <span className="tabular" style={{ fontSize: '0.72rem' }}>
                {chip.dow} {chip.dayNum}/{chip.monthShort}
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 750 }}>{meta.shortLabel}</span>
              <span style={{ fontSize: '0.66rem', opacity: 0.9 }}>
                Anda: {ownerCode || '-'}
              </span>
            </button>
          );
        })}
      </div>
    </NativeDialog>
  );
};

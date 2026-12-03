import React from 'react';
import { NativeDialog } from './NativeDialog';
import {
  formatDateChip,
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
  if (code === '1') return 'badge-cobalt';
  if (code === '2') return 'badge-cobalt';
  if (code === '3') return 'badge-violet';
  if (code === 'OFF') return 'badge-emerald';
  if (code === 'MID' || code === 'BACKUP') return 'badge-amber';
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
      title={person.name}
      subtitle={`${person.position} • ${person.warehouse} • ${person.group} (${person.company})`}
    >
      <div className="dh-state-box">
        <p style={{ fontSize: '0.86rem' }}>
          Satu jam kerja bareng lu di periode ini: <strong className="tabular">{sameShiftCount} hari</strong>.
          Ketuk tanggal mana pun di bawah untuk melihat daftar penuh shift pada hari tersebut.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
          gap: '0.45rem',
          maxHeight: '46dvh',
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
                Gilar: {ownerCode || '-'}
              </span>
            </button>
          );
        })}
      </div>
    </NativeDialog>
  );
};

import {
  formatDateIdShort,
  getShiftMeta,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from './shiftEngine';

export type OverlapMode = 'same_off' | 'same_shift' | 'same_any';

export interface OverlapDayMatch {
  isoDate: string;
  code: ShiftCode;
  shiftTitle: string;
  shiftHours: string;
  isUpcoming: boolean;
}

export function computeShiftOverlap(
  dataset: ScheduleDataset,
  personIds: string[],
  mode: OverlapMode,
  todayIso: string
): OverlapDayMatch[] {
  const uniqueIds = Array.from(new Set(personIds));
  const selected = uniqueIds
    .map((id) => dataset.people.find((p) => p.id === id))
    .filter((p): p is PersonSchedule => Boolean(p));

  if (selected.length < 2) return [];

  const matches: OverlapDayMatch[] = [];

  for (const isoDate of dataset.dates) {
    const codes = selected.map((person) => person.shifts[isoDate] || '');
    if (codes.some((c) => !c)) continue;

    const first = codes[0];
    const allEqual = codes.every((c) => c === first);
    if (!allEqual) continue;

    if (mode === 'same_off' && first !== 'OFF') continue;
    if (mode === 'same_shift' && (first === 'OFF' || first === '')) continue;

    const meta = getShiftMeta(first);
    matches.push({
      isoDate,
      code: first,
      shiftTitle: meta.title,
      shiftHours: meta.hours,
      isUpcoming: isoDate >= todayIso,
    });
  }

  return matches;
}

export function buildOverlapShareText(
  selectedPeople: PersonSchedule[],
  matches: OverlapDayMatch[],
  mode: OverlapMode,
  footerText = 'Dikirim dari Ditya Hub (WH-A)'
): string {
  const names = selectedPeople.map((p) => p.name).join(', ');
  const modeLabel =
    mode === 'same_off'
      ? 'Libur Bareng (OFF)'
      : mode === 'same_shift'
      ? 'Satu Shift Bareng'
      : 'Semua Jadwal Sama (Shift & OFF)';

  const upcomingMatches = matches.filter((m) => m.isUpcoming);
  const shown = upcomingMatches.length > 0 ? upcomingMatches : matches;

  const lines = [
    `Cek Jadwal Bareng (${modeLabel})`,
    `Personel: ${names}`,
    '',
  ];

  if (shown.length === 0) {
    lines.push('Belum ada tanggal yang cocok pada periode jadwal aktif.');
  } else {
    for (const item of shown) {
      const tag = item.code === 'OFF' ? 'OFF' : `Shift ${item.code}`;
      lines.push(`- ${formatDateIdShort(item.isoDate)}: ${tag} (${item.shiftHours})`);
    }
  }

  lines.push('');
  lines.push(footerText);
  return lines.join('\n');
}

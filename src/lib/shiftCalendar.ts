import {
  OWNER_GROUP,
  addDaysIso,
  dayOfWeekIndex,
  epochDaysToIso,
  getInitials,
  isoToEpochDays,
  parseIsoParts,
  resolveOwnerShiftForDate,
  type ScheduleDataset,
  type ShiftCode,
} from './shiftEngine';

export type AgendaCategory = 'Kuliah UT' | 'Kerja WH' | 'Keuangan' | 'Pribadi';

export interface ShiftCalendarAgenda {
  id: string;
  dateIso: string;
  title: string;
  category: AgendaCategory;
  note: string;
  notifyTelegram: boolean;
  createdAt: string;
}

export interface CalendarDayCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  shiftCode: ShiftCode;
  isProjected: boolean;
  agendas: ShiftCalendarAgenda[];
}

export interface MonthShiftSummary {
  s1Days: number;
  s2Days: number;
  s3Days: number;
  offDays: number;
  agendaCount: number;
}

export interface ShiftColleagueChip {
  id: string;
  name: string;
  initials: string;
  roleLabel: string;
  isSpvOrLeader: boolean;
}

export const CALENDAR_WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
export const AGENDA_CATEGORIES: AgendaCategory[] = ['Kuliah UT', 'Kerja WH', 'Keuangan', 'Pribadi'];
export const AGENDAS_LOCAL_STORAGE_KEY = 'ditya-hub-calendar-agendas-v1';
export const DITYA_AGENDAS_API_URL = '/api/agendas';

const ID_MONTHS_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseYearMonth(isoDate: string): { year: number; month: number } {
  const { year, month } = parseIsoParts(isoDate);
  return {
    year: Number.isFinite(year) && year > 2000 ? year : 2026,
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : 12,
  };
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const zeroIndexed = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroIndexed / 12);
  const nextMonth = ((zeroIndexed % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function formatMonthYearId(year: number, month: number): string {
  const mName = ID_MONTHS_FULL[Math.max(0, Math.min(11, month - 1))] || 'Desember';
  return `${mName} ${year}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function buildMonthCalendarGrid(params: {
  year: number;
  month: number;
  dataset: ScheduleDataset;
  todayIso: string;
  selectedIso: string;
  agendas: ShiftCalendarAgenda[];
}): { cells: CalendarDayCell[]; summary: MonthShiftSummary } {
  const { year, month, dataset, todayIso, selectedIso, agendas } = params;
  const firstIso = `${year}-${pad2(month)}-01`;
  const firstDowSun0 = dayOfWeekIndex(firstIso);
  // Monday-first offset: Sen=0, Sel=1, ..., Min=6
  const leadingOffset = (firstDowSun0 + 6) % 7;
  const totalInMonth = daysInMonth(year, month);
  const totalCells = Math.ceil((leadingOffset + totalInMonth) / 7) * 7;

  const agendasByDate = new Map<string, ShiftCalendarAgenda[]>();
  for (const item of agendas) {
    if (!item || typeof item.dateIso !== 'string') continue;
    const bucket = agendasByDate.get(item.dateIso) || [];
    bucket.push(item);
    agendasByDate.set(item.dateIso, bucket);
  }

  const startEpochDays = isoToEpochDays(firstIso) - leadingOffset;
  const cells: CalendarDayCell[] = [];
  const summary: MonthShiftSummary = {
    s1Days: 0,
    s2Days: 0,
    s3Days: 0,
    offDays: 0,
    agendaCount: 0,
  };

  for (let i = 0; i < totalCells; i += 1) {
    const isoDate = epochDaysToIso(startEpochDays + i);
    const parts = parseIsoParts(isoDate);
    const inCurrentMonth = parts.year === year && parts.month === month;
    const resolved = resolveOwnerShiftForDate(dataset, isoDate);
    const dayAgendas = agendasByDate.get(isoDate) || [];

    if (inCurrentMonth) {
      if (resolved.code === '1') summary.s1Days += 1;
      else if (resolved.code === '2') summary.s2Days += 1;
      else if (resolved.code === '3') summary.s3Days += 1;
      else if (resolved.code === 'OFF') summary.offDays += 1;
      summary.agendaCount += dayAgendas.length;
    }

    cells.push({
      isoDate,
      dayNumber: parts.day,
      inCurrentMonth,
      isToday: isoDate === todayIso,
      isSelected: isoDate === selectedIso,
      shiftCode: resolved.code,
      isProjected: resolved.isProjected,
      agendas: dayAgendas,
    });
  }

  return { cells, summary };
}

export function findNextUpcomingAgenda(
  agendas: ShiftCalendarAgenda[],
  fromIso: string
): ShiftCalendarAgenda | null {
  const upcoming = agendas
    .filter((item) => item && typeof item.dateIso === 'string' && item.dateIso >= fromIso)
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  return upcoming[0] || null;
}

export function pickTodayShiftColleagues(
  dataset: ScheduleDataset,
  isoDate: string,
  targetShift: '1' | '2' | '3'
): { colleagues: ShiftColleagueChip[]; totalCount: number } {
  const matched = dataset.people.filter((p) => {
    if (p.name.toLowerCase().includes('gilar wahiditya')) return false;
    return p.shifts[isoDate] === targetShift;
  });

  const prioritized = [...matched].sort((a, b) => {
    const score = (p: typeof a) => {
      const spvOrLeader = p.roleGroup === 'Supervisor' || p.roleGroup === 'Leader';
      if (spvOrLeader) return 0;
      if (p.group === OWNER_GROUP) return 1;
      if (p.roleGroup === 'Admin WH') return 2;
      return 3;
    };
    const diff = score(a) - score(b);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });

  return {
    colleagues: prioritized.slice(0, 4).map((p) => ({
      id: p.id,
      name: p.name,
      initials: getInitials(p.name),
      roleLabel: p.roleGroup || p.position,
      isSpvOrLeader: p.roleGroup === 'Supervisor' || p.roleGroup === 'Leader',
    })),
    totalCount: matched.length,
  };
}

function normalizeAgendaList(raw: unknown): ShiftCalendarAgenda[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is ShiftCalendarAgenda =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ShiftCalendarAgenda).id === 'string' &&
        typeof (item as ShiftCalendarAgenda).dateIso === 'string' &&
        typeof (item as ShiftCalendarAgenda).title === 'string'
    )
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

export function loadCachedAgendas(): ShiftCalendarAgenda[] {
  try {
    const raw = localStorage.getItem(AGENDAS_LOCAL_STORAGE_KEY);
    if (!raw) return [];
    return normalizeAgendaList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCachedAgendas(list: ShiftCalendarAgenda[]): void {
  try {
    localStorage.setItem(AGENDAS_LOCAL_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage error
  }
}

export async function fetchCalendarAgendas(): Promise<ShiftCalendarAgenda[]> {
  try {
    const res = await fetch(DITYA_AGENDAS_API_URL, { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return loadCachedAgendas();
    }
    const json = (await res.json()) as { agendas?: unknown };
    const list = normalizeAgendaList(json?.agendas);
    saveCachedAgendas(list);
    return list;
  } catch {
    return loadCachedAgendas();
  }
}

export async function createCalendarAgenda(input: {
  dateIso: string;
  title: string;
  category: AgendaCategory;
  note?: string;
  notifyTelegram?: boolean;
}): Promise<ShiftCalendarAgenda[]> {
  const payload = {
    dateIso: input.dateIso,
    title: input.title.trim(),
    category: input.category,
    note: (input.note || '').trim(),
    notifyTelegram: input.notifyTelegram !== false,
  };

  try {
    const res = await fetch(DITYA_AGENDAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const json = (await res.json()) as { agendas?: unknown };
      const list = normalizeAgendaList(json?.agendas);
      saveCachedAgendas(list);
      return list;
    }
    if (ct.includes('application/json')) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || 'Gagal menyimpan agenda kalender.');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Fallback for static Vite preview / offline cache
  const nextItem: ShiftCalendarAgenda = {
    id: `ag_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dateIso: payload.dateIso,
    title: payload.title,
    category: payload.category,
    note: payload.note,
    notifyTelegram: payload.notifyTelegram,
    createdAt: new Date().toISOString(),
  };
  const nextList = [...loadCachedAgendas(), nextItem].sort((a, b) =>
    a.dateIso.localeCompare(b.dateIso)
  );
  saveCachedAgendas(nextList);
  return nextList;
}

export async function deleteCalendarAgenda(id: string): Promise<ShiftCalendarAgenda[]> {
  try {
    const res = await fetch(`${DITYA_AGENDAS_API_URL}?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const json = (await res.json()) as { agendas?: unknown };
      const list = normalizeAgendaList(json?.agendas);
      saveCachedAgendas(list);
      return list;
    }
  } catch {
    // Fall back to local deletion
  }
  const nextList = loadCachedAgendas().filter((item) => item.id !== id);
  saveCachedAgendas(nextList);
  return nextList;
}

export function buildNextMonthPreviewIso(isoDate: string): string {
  return addDaysIso(isoDate, 30);
}

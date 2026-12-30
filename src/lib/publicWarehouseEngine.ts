import {
  addDaysIso,
  formatDateChip,
  formatDateIdLong,
  formatDateIdShort,
  getShiftMeta,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from './shiftEngine';

export const PUBLIC_PORTAL_PATH = '/jadwal-wh';
export const PUBLIC_MY_PERSON_STORAGE_KEY = 'jadwal-wh-my-person-v1';
export const PUBLIC_THEME_STORAGE_KEY = 'jadwal-wh-theme-v1';

export type PublicWarehouseTab = 'SEMUA' | 'WH-A' | 'WH-CE' | 'MANAJEMEN';
export type PublicShiftFilter = 'ALL' | '1' | '2' | '3' | 'OFF' | 'MID';

export interface ActiveDutyShiftInfo {
  activeShift: '1' | '2' | '3';
  label: string;
  shortTag: string;
  timeRange: string;
  nextShift: '1' | '2' | '3';
  nextShiftLabel: string;
  nextShiftInMinutes: number;
  progress: number;
  usesPreviousCalendarDateForNightShift: boolean;
}

export interface DailyShiftHeadcounts {
  total: number;
  s1: number;
  s2: number;
  s3: number;
  off: number;
  mid: number;
}

export interface PublicPersonRosterEntry {
  person: PersonSchedule;
  code: ShiftCode;
  tomorrowCode: ShiftCode;
  isPinned: boolean;
}

export interface WarehouseGroupCell {
  dateIso: string;
  dominantCode: ShiftCode;
  memberCount: number;
  overrideCount: number;
}

export interface WarehouseGroupMatrixRow {
  group: string;
  warehouse: 'WH-A' | 'WH-CE';
  memberCount: number;
  cells: WarehouseGroupCell[];
}

export interface WarehouseGroupMatrixResult {
  dates: string[];
  whA: WarehouseGroupMatrixRow[];
  whCe: WarehouseGroupMatrixRow[];
}

export interface PersonSevenDaySlot {
  dateIso: string;
  dow: string;
  dayNum: string;
  monthShort: string;
  shortDate: string;
  code: ShiftCode;
}

export interface PersonSpotlightModel {
  person: PersonSchedule;
  focusIso: string;
  todayCode: ShiftCode;
  tomorrowIso: string;
  tomorrowCode: ShiftCode;
  nextOffIso: string | null;
  daysUntilOff: number | null;
  sevenDayStrip: PersonSevenDaySlot[];
  periodStats: {
    workDays: number;
    offDays: number;
    s1: number;
    s2: number;
    s3: number;
    mid: number;
  };
}

export function isPublicWarehouseRoute(pathname: string): boolean {
  const normalized = String(pathname || '').trim().toLowerCase();
  if (!normalized) return false;
  return normalized === PUBLIC_PORTAL_PATH || normalized.startsWith(`${PUBLIC_PORTAL_PATH}/`);
}

export function clampPublicDatasetDate(dataset: ScheduleDataset, targetIso: string): string {
  if (!dataset.dates || dataset.dates.length === 0) return targetIso;
  if (dataset.dates.includes(targetIso)) return targetIso;
  if (targetIso < dataset.dates[0]) return dataset.dates[0];
  return dataset.dates[dataset.dates.length - 1];
}

export function getActiveDutyShiftInfo(minuteOfDay: number): ActiveDutyShiftInfo {
  const safeMinute = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;

  if (safeMinute >= 360 && safeMinute < 840) {
    return {
      activeShift: '1',
      label: 'Shift 1 Pagi sedang bertugas',
      shortTag: 'S1 Aktif',
      timeRange: '06:00 - 14:00 WIB',
      nextShift: '2',
      nextShiftLabel: 'Shift 2 Siang',
      nextShiftInMinutes: 840 - safeMinute,
      progress: Math.min(1, Math.max(0, (safeMinute - 360) / 480)),
      usesPreviousCalendarDateForNightShift: false,
    };
  }

  if (safeMinute >= 840 && safeMinute < 1320) {
    return {
      activeShift: '2',
      label: 'Shift 2 Siang sedang bertugas',
      shortTag: 'S2 Aktif',
      timeRange: '14:00 - 22:00 WIB',
      nextShift: '3',
      nextShiftLabel: 'Shift 3 Malam',
      nextShiftInMinutes: 1320 - safeMinute,
      progress: Math.min(1, Math.max(0, (safeMinute - 840) / 480)),
      usesPreviousCalendarDateForNightShift: false,
    };
  }

  const elapsed = safeMinute >= 1320 ? safeMinute - 1320 : safeMinute + 120;
  return {
    activeShift: '3',
    label: 'Shift 3 Malam sedang bertugas',
    shortTag: 'S3 Aktif',
    timeRange: '22:00 - 06:00 WIB',
    nextShift: '1',
    nextShiftLabel: 'Shift 1 Pagi',
    nextShiftInMinutes: Math.max(0, 480 - elapsed),
    progress: Math.min(1, Math.max(0, elapsed / 480)),
    usesPreviousCalendarDateForNightShift: safeMinute < 360,
  };
}

export function formatRemainingShiftDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours <= 0) return `${mins}m menuju pergantian shift`;
  if (mins === 0) return `${hours}j menuju pergantian shift`;
  return `${hours}j ${mins}m menuju pergantian shift`;
}

export function resolvePublicPersonShift(person: PersonSchedule, dateIso: string): ShiftCode {
  return person.shifts[dateIso] ?? '';
}

export function matchesPublicWarehouseTab(
  person: PersonSchedule,
  warehouseTab: PublicWarehouseTab
): boolean {
  if (warehouseTab === 'SEMUA') return true;
  if (warehouseTab === 'MANAJEMEN') {
    return person.warehouse === 'All' || person.roleGroup === 'Manajemen';
  }
  return person.warehouse === warehouseTab;
}

export function computeDailyShiftHeadcounts(
  dataset: ScheduleDataset,
  dateIso: string,
  warehouseTab: PublicWarehouseTab = 'SEMUA'
): DailyShiftHeadcounts {
  const counts: DailyShiftHeadcounts = {
    total: 0,
    s1: 0,
    s2: 0,
    s3: 0,
    off: 0,
    mid: 0,
  };

  for (const person of dataset.people) {
    if (!matchesPublicWarehouseTab(person, warehouseTab)) continue;
    counts.total += 1;
    const code = resolvePublicPersonShift(person, dateIso);
    if (code === '1') counts.s1 += 1;
    else if (code === '2') counts.s2 += 1;
    else if (code === '3') counts.s3 += 1;
    else if (code === 'OFF') counts.off += 1;
    else if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') counts.mid += 1;
  }

  return counts;
}

const SHIFT_SORT_WEIGHT: Record<string, number> = {
  '1': 1,
  '2': 2,
  '3': 3,
  NON: 4,
  '5JK': 5,
  MID: 6,
  BACKUP: 7,
  OFF: 8,
  '': 9,
};

export function filterPublicPersonnel(
  dataset: ScheduleDataset,
  opts: {
    dateIso: string;
    query?: string;
    warehouseTab?: PublicWarehouseTab;
    groupFilter?: string;
    shiftFilter?: PublicShiftFilter;
    pinnedPersonId?: string | null;
  }
): PublicPersonRosterEntry[] {
  const query = String(opts.query || '').trim().toLowerCase();
  const warehouseTab = opts.warehouseTab || 'SEMUA';
  const groupFilter = opts.groupFilter && opts.groupFilter !== 'ALL' ? opts.groupFilter : '';
  const shiftFilter = opts.shiftFilter || 'ALL';
  const pinnedId = opts.pinnedPersonId || null;
  const tomorrowIso = addDaysIso(opts.dateIso, 1);

  const items: PublicPersonRosterEntry[] = [];

  for (const person of dataset.people) {
    if (!matchesPublicWarehouseTab(person, warehouseTab)) continue;
    if (groupFilter && person.group !== groupFilter) continue;

    const code = resolvePublicPersonShift(person, opts.dateIso);
    if (shiftFilter !== 'ALL') {
      if (shiftFilter === 'MID') {
        if (code !== 'MID' && code !== 'BACKUP' && code !== 'NON' && code !== '5JK') continue;
      } else if (code !== shiftFilter) {
        continue;
      }
    }

    if (query) {
      const hay = `${person.name} ${person.position} ${person.group} ${person.warehouse} ${person.company}`.toLowerCase();
      if (!hay.includes(query)) continue;
    }

    items.push({
      person,
      code,
      tomorrowCode: resolvePublicPersonShift(person, tomorrowIso),
      isPinned: pinnedId === person.id,
    });
  }

  items.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const wA = SHIFT_SORT_WEIGHT[a.code] ?? 9;
    const wB = SHIFT_SORT_WEIGHT[b.code] ?? 9;
    if (wA !== wB) return wA - wB;
    return a.person.name.localeCompare(b.person.name, 'id');
  });

  return items;
}

const WH_A_GROUPS = ['Group A', 'Group B', 'Group C', 'Group D'] as const;
const WH_CE_LEGACY_GROUPS = ['Group E', 'Group F', 'Group G', 'Group H'] as const;

function buildGroupRows(
  dataset: ScheduleDataset,
  groups: readonly string[],
  warehouse: 'WH-A' | 'WH-CE',
  dates: string[]
): WarehouseGroupMatrixRow[] {
  return groups.map((group) => {
    const members = dataset.people.filter(
      (person) => person.warehouse === warehouse && person.group === group
    );

    const cells: WarehouseGroupCell[] = dates.map((dateIso) => {
      if (members.length === 0) {
        return { dateIso, dominantCode: '', memberCount: 0, overrideCount: 0 };
      }

      const tally = new Map<ShiftCode, number>();
      for (const m of members) {
        const c = resolvePublicPersonShift(m, dateIso);
        tally.set(c, (tally.get(c) || 0) + 1);
      }

      let dominantCode: ShiftCode = '';
      let maxCount = -1;
      for (const [c, cnt] of tally.entries()) {
        if (cnt > maxCount || (cnt === maxCount && c !== '' && dominantCode === '')) {
          dominantCode = c;
          maxCount = cnt;
        }
      }

      let overrideCount = 0;
      for (const m of members) {
        const c = resolvePublicPersonShift(m, dateIso);
        if (c && dominantCode && c !== dominantCode) {
          overrideCount += 1;
        }
      }

      return {
        dateIso,
        dominantCode,
        memberCount: members.length,
        overrideCount,
      };
    });

    return {
      group,
      warehouse,
      memberCount: members.length,
      cells,
    };
  });
}

export interface DailyGroupSummaryItem {
  group: string;
  memberCount: number;
  todayCode: ShiftCode;
  tomorrowCode: ShiftCode;
  overrideCount: number;
}

function resolveDominantCode(members: PersonSchedule[], dateIso: string): {
  dominantCode: ShiftCode;
  overrideCount: number;
} {
  if (members.length === 0) {
    return { dominantCode: '', overrideCount: 0 };
  }
  const tally = new Map<ShiftCode, number>();
  for (const m of members) {
    const c = resolvePublicPersonShift(m, dateIso);
    tally.set(c, (tally.get(c) || 0) + 1);
  }
  let dominantCode: ShiftCode = '';
  let maxCount = -1;
  for (const [c, cnt] of tally.entries()) {
    if (cnt > maxCount || (cnt === maxCount && c !== '' && dominantCode === '')) {
      dominantCode = c;
      maxCount = cnt;
    }
  }
  let overrideCount = 0;
  for (const m of members) {
    const c = resolvePublicPersonShift(m, dateIso);
    if (c && dominantCode && c !== dominantCode) {
      overrideCount += 1;
    }
  }
  return { dominantCode, overrideCount };
}

export function buildDailyGroupSummary(
  dataset: ScheduleDataset,
  dateIso: string
): DailyGroupSummaryItem[] {
  const tomorrowIso = addDaysIso(dateIso, 1);
  return WH_A_GROUPS.map((group) => {
    const members = dataset.people.filter((person) => person.group === group);
    const today = resolveDominantCode(members, dateIso);
    const tomorrow = resolveDominantCode(members, tomorrowIso);
    return {
      group,
      memberCount: members.length,
      todayCode: today.dominantCode,
      tomorrowCode: tomorrow.dominantCode,
      overrideCount: today.overrideCount,
    };
  });
}

export function buildWarehouseGroupMatrix(
  dataset: ScheduleDataset,
  startIso: string,
  dayCount = 10
): WarehouseGroupMatrixResult {
  const allDates = dataset.dates || [];
  if (allDates.length === 0) {
    return { dates: [], whA: [], whCe: [] };
  }

  const safeDayCount = Math.max(1, Math.min(allDates.length, dayCount));
  let startIdx = allDates.findIndex((d) => d >= startIso);
  if (startIdx < 0) startIdx = Math.max(0, allDates.length - safeDayCount);
  if (startIdx + safeDayCount > allDates.length) {
    startIdx = Math.max(0, allDates.length - safeDayCount);
  }

  const dates = allDates.slice(startIdx, startIdx + safeDayCount);
  const hasLegacyCeGroups = dataset.people.some(
    (person) =>
      person.warehouse === 'WH-CE' &&
      (person.group === 'Group E' ||
        person.group === 'Group F' ||
        person.group === 'Group G' ||
        person.group === 'Group H')
  );
  const whCeGroups = hasLegacyCeGroups ? WH_CE_LEGACY_GROUPS : WH_A_GROUPS;
  return {
    dates,
    whA: buildGroupRows(dataset, WH_A_GROUPS, 'WH-A', dates),
    whCe: buildGroupRows(dataset, whCeGroups, 'WH-CE', dates),
  };
}

export function buildPersonSpotlightModel(
  dataset: ScheduleDataset,
  person: PersonSchedule,
  focusIso: string
): PersonSpotlightModel {
  const safeFocusIso = clampPublicDatasetDate(dataset, focusIso);
  const tomorrowIso = addDaysIso(safeFocusIso, 1);
  const todayCode = resolvePublicPersonShift(person, safeFocusIso);
  const tomorrowCode = resolvePublicPersonShift(person, tomorrowIso);

  let nextOffIso: string | null = null;
  let daysUntilOff: number | null = null;
  if (todayCode === 'OFF') {
    nextOffIso = safeFocusIso;
    daysUntilOff = 0;
  } else {
    const idx = dataset.dates.indexOf(safeFocusIso);
    const startSearchIdx = idx >= 0 ? idx + 1 : 0;
    for (let i = startSearchIdx; i < dataset.dates.length; i += 1) {
      const candidateIso = dataset.dates[i];
      if (resolvePublicPersonShift(person, candidateIso) === 'OFF') {
        nextOffIso = candidateIso;
        daysUntilOff = i - (idx >= 0 ? idx : 0);
        break;
      }
    }
  }

  const sevenDayStrip: PersonSevenDaySlot[] = [];
  for (let i = 0; i < 7; i += 1) {
    const iso = addDaysIso(safeFocusIso, i);
    const chip = formatDateChip(iso);
    sevenDayStrip.push({
      dateIso: iso,
      dow: chip.dow,
      dayNum: chip.dayNum,
      monthShort: chip.monthShort,
      shortDate: formatDateIdShort(iso),
      code: resolvePublicPersonShift(person, iso),
    });
  }

  const periodStats = {
    workDays: 0,
    offDays: 0,
    s1: 0,
    s2: 0,
    s3: 0,
    mid: 0,
  };

  for (const iso of dataset.dates) {
    const code = resolvePublicPersonShift(person, iso);
    if (code === '1') {
      periodStats.s1 += 1;
      periodStats.workDays += 1;
    } else if (code === '2') {
      periodStats.s2 += 1;
      periodStats.workDays += 1;
    } else if (code === '3') {
      periodStats.s3 += 1;
      periodStats.workDays += 1;
    } else if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') {
      periodStats.mid += 1;
      periodStats.workDays += 1;
    } else if (code === 'OFF') {
      periodStats.offDays += 1;
    }
  }

  return {
    person,
    focusIso: safeFocusIso,
    todayCode,
    tomorrowIso,
    tomorrowCode,
    nextOffIso,
    daysUntilOff,
    sevenDayStrip,
    periodStats,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function publicBadgeColorsForShift(code: ShiftCode): {
  bg: string;
  border: string;
  text: string;
  label: string;
} {
  if (code === '1') {
    return { bg: '#172554', border: '#60A5FA', text: '#BFDBFE', label: 'S1' };
  }
  if (code === '2') {
    return { bg: '#1E2756', border: '#818CF8', text: '#E0E7FF', label: 'S2' };
  }
  if (code === '3') {
    return { bg: '#2E1065', border: '#A78BFA', text: '#DDD6FE', label: 'S3' };
  }
  if (code === 'OFF') {
    return { bg: '#064E3B', border: '#34D399', text: '#A7F3D0', label: 'OFF' };
  }
  if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') {
    return {
      bg: '#451A03',
      border: '#FBBF24',
      text: '#FDE68A',
      label: code === 'MID' ? 'MID' : code === 'BACKUP' ? 'BKP' : code,
    };
  }
  return { bg: '#1A2440', border: '#5D74A8', text: '#F4F6FF', label: code || '-' };
}

export async function renderPersonSevenDayPng(
  dataset: ScheduleDataset,
  person: PersonSchedule,
  startIso: string
): Promise<{
  blob: Blob;
  dataUrl: string;
  filename: string;
  textSummary: string;
}> {
  const model = buildPersonSpotlightModel(dataset, person, startIso);
  const rows = model.sevenDayStrip;
  const width = 1080;
  const height = 1350;
  const padX = 64;
  const cardW = width - padX * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pembuatan kartu PNG.');
  }

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#0B101B');
  bgGrad.addColorStop(0.55, '#111932');
  bgGrad.addColorStop(1, '#1A1538');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glowLeft = ctx.createRadialGradient(180, 120, 20, 180, 120, 420);
  glowLeft.addColorStop(0, 'rgba(37, 99, 235, 0.25)');
  glowLeft.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 0, width, 600);

  drawRoundedRect(ctx, padX, 54, cardW, 214, 30);
  const headerGrad = ctx.createLinearGradient(padX, 54, padX + cardW, 268);
  headerGrad.addColorStop(0, '#1B2552');
  headerGrad.addColorStop(1, '#292266');
  ctx.fillStyle = headerGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#6366F1';
  ctx.stroke();

  ctx.fillStyle = '#BFDBFE';
  ctx.font = '700 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('PORTAL JADWAL WH • LINC GROUP', padX + 36, 108);

  const displayName =
    person.name.length > 34 ? `${person.name.slice(0, 31)}...` : person.name;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.fillText(displayName, padX + 36, 162);

  const subtitle = `${person.position} • ${person.warehouse} • ${person.group}${person.company ? ` • ${person.company}` : ''}`;
  ctx.fillStyle = '#DCE5FF';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    subtitle.length > 62 ? `${subtitle.slice(0, 59)}...` : subtitle,
    padX + 36,
    206
  );

  const rangeLabel = `Jadwal 7 Hari: ${rows[0].shortDate} s.d. ${rows[rows.length - 1].shortDate}`;
  ctx.fillStyle = '#93C5FD';
  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(rangeLabel, padX + 36, 242);

  const rowStartY = 296;
  const rowHeight = 122;
  const rowGap = 14;

  rows.forEach((row, index) => {
    const y = rowStartY + index * (rowHeight + rowGap);
    const meta = getShiftMeta(row.code);
    const badge = publicBadgeColorsForShift(row.code);

    drawRoundedRect(ctx, padX, y, cardW, rowHeight, 24);
    ctx.fillStyle = row.code === 'OFF' ? 'rgba(6, 78, 59, 0.34)' : 'rgba(19, 28, 46, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = row.code === 'OFF' ? 'rgba(52, 211, 153, 0.48)' : 'rgba(93, 116, 168, 0.38)';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatDateIdLong(row.dateIso), padX + 32, y + 48);

    ctx.fillStyle = '#A9B8DC';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${meta.title} (${meta.hours})`, padX + 32, y + 88);

    const pillW = 112;
    const pillH = 54;
    const pillX = padX + cardW - pillW - 28;
    const pillY = y + (rowHeight - pillH) / 2;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 16);
    ctx.fillStyle = badge.bg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = badge.border;
    ctx.stroke();

    ctx.fillStyle = badge.text;
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge.label, pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  });

  ctx.fillStyle = '#A9B8DC';
  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Portal Jadwal WH Linc Group · Dibuat oleh Gilar Wahiditya · portogilar.vercel.app',
    width / 2,
    height - 46
  );
  ctx.textAlign = 'left';

  const safeSlug = person.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const filename = `jadwal-wh-${safeSlug || 'personel'}-${rows[0].dateIso}.png`;
  const textSummary = [
    `Jadwal 7 Hari: ${person.name} (${person.position} • ${person.warehouse} • ${person.group})`,
    ...rows.map((r) => `- ${r.shortDate}: ${getShiftMeta(r.code).title} (${getShiftMeta(r.code).hours})`),
    'Portal Jadwal WH Linc Group (/jadwal-wh)',
  ].join('\n');

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('Gagal membuat gambar PNG jadwal.'));
    }, 'image/png');
  });

  return { blob, dataUrl, filename, textSummary };
}

export async function fetchPublicCloudRoster(): Promise<{
  dataset: ScheduleDataset | null;
  updatedAt: string;
}> {
  if (typeof fetch !== 'function') {
    return { dataset: null, updatedAt: '' };
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), 5000)
      : null;

  try {
    const res = await fetch('/api/public-roster', {
      method: 'GET',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return { dataset: null, updatedAt: '' };
    const data = (await res.json()) as {
      dataset?: (ScheduleDataset & { updatedAt?: string }) | null;
    };
    const ds = data?.dataset;
    if (!ds || !Array.isArray(ds.dates) || !Array.isArray(ds.people) || ds.people.length === 0) {
      return { dataset: null, updatedAt: '' };
    }
    return {
      dataset: {
        label: ds.label,
        dates: ds.dates,
        people: ds.people,
        importedAt: ds.updatedAt || ds.importedAt,
      },
      updatedAt: typeof ds.updatedAt === 'string' ? ds.updatedAt : '',
    };
  } catch {
    return { dataset: null, updatedAt: '' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function publishPublicCloudRoster(
  dataset: ScheduleDataset,
  pin: string
): Promise<{ ok: boolean; error?: string; updatedAt?: string }> {
  try {
    const res = await fetch('/api/public-roster', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataset, pin }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      dataset?: { updatedAt?: string };
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Gagal sinkron ke Portal Publik (HTTP ${res.status}).`,
      };
    }
    return { ok: true, updatedAt: data.dataset?.updatedAt || '' };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mengirim jadwal ke Portal Publik.' };
  }
}

export async function resetPublicCloudRoster(
  pin: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/public-roster', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Gagal mereset Portal Publik (HTTP ${res.status}).`,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mereset Portal Publik.' };
  }
}

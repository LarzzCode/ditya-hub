import type { PersonSchedule, ScheduleDataset, ShiftCode } from './shiftEngine';

export type AttendanceStatusCode = 'H' | 'T' | 'I' | 'S' | 'C' | 'A' | '';
export type AttendanceShiftBucket = '1' | '2' | '3' | 'NON';

export interface AttendanceAuditEntry {
  revision: number;
  actor: string;
  at: string;
  atWib: string;
  action: 'created' | 'updated' | 'unlocked_edit';
  summaryText: string;
}

export interface AttendanceStatusMeta {
  code: Exclude<AttendanceStatusCode, ''>;
  label: string;
  shortLabel: string;
  tone: 'emerald' | 'amber' | 'cobalt' | 'indigo' | 'violet' | 'danger';
}

export const ATTENDANCE_STATUS_LIST: AttendanceStatusMeta[] = [
  { code: 'H', label: 'Hadir', shortLabel: 'H', tone: 'emerald' },
  { code: 'T', label: 'Telat', shortLabel: 'T', tone: 'amber' },
  { code: 'I', label: 'Izin', shortLabel: 'I', tone: 'cobalt' },
  { code: 'S', label: 'Sakit', shortLabel: 'S', tone: 'indigo' },
  { code: 'C', label: 'Cuti', shortLabel: 'C', tone: 'violet' },
  { code: 'A', label: 'Alpha', shortLabel: 'A', tone: 'danger' },
];

export const ATTENDANCE_SESSION_STORAGE_KEY = 'jwh-absen-session-v1';

export interface AttendanceEntry {
  personId: string;
  no: string;
  name: string;
  position: string;
  warehouse: string;
  group: string;
  status: AttendanceStatusCode;
  note: string;
  isBackup: boolean;
}

export interface AttendanceSummary {
  total: number;
  H: number;
  T: number;
  I: number;
  S: number;
  C: number;
  A: number;
  unmarked: number;
}

export interface ShiftAttendanceRecord {
  recordKey: string;
  monthKey: string;
  dateIso: string;
  shiftCode: AttendanceShiftBucket;
  submittedBy: string;
  tkbmCount: number;
  tkbmWhA?: number;
  tkbmWhCe?: number;
  tkbmNote: string;
  entries: AttendanceEntry[];
  summary: AttendanceSummary;
  createdAt?: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  revision?: number;
  manualLocked?: boolean;
  auditLog?: AttendanceAuditEntry[];
  sheetsSyncStatus: 'unconfigured' | 'synced' | 'failed';
  sheetsSyncedAt: string;
  sheetsSyncError: string;
}

export interface SpvLeaderOption {
  id: string;
  name: string;
  position: string;
  group: string;
  isOnDuty: boolean;
}

export interface AttendanceAuthStatus {
  configured: boolean;
  hasEnvPassword: boolean;
  requiresAdminPin: boolean;
  sheetsConnected: boolean;
  sheetsUrlPreview: string;
  updatedAt: string;
}

export interface AttendanceSession {
  token: string;
  expiresAt: string;
  officerName: string;
}

export interface AttendanceConfigInfo {
  sheetsConnected: boolean;
  sheetsWebhookUrl: string;
  sheetsUrlPreview: string;
  sheetsSecret: string;
  hasEnvPassword: boolean;
  hasEnvSheets: boolean;
  autoLockHours?: number;
  updatedAt: string;
}

export interface AttendanceSyncResult {
  status: 'unconfigured' | 'synced' | 'failed';
  syncedAt: string;
  error: string;
}

export interface GroupAttendanceMetric {
  group: string;
  markedTotal: number;
  H: number;
  T: number;
  ISC: number;
  A: number;
  attendancePct: number;
  punctualPct: number;
}

export interface WarehouseAttendanceMetric {
  warehouse: string;
  markedTotal: number;
  H: number;
  T: number;
  ISC: number;
  A: number;
  attendancePct: number;
  tkbmTotal: number;
}

export interface DailyTkbmPoint {
  dateIso: string;
  shortLabel: string;
  totalTkbm: number;
  whATkbm: number;
  whCeTkbm: number;
  unassignedTkbm: number;
  shiftsRecorded: number;
  presentEmployees: number;
}

export interface AttentionEmployeeItem {
  personId: string;
  name: string;
  group: string;
  warehouse: string;
  H: number;
  T: number;
  I: number;
  S: number;
  C: number;
  A: number;
}

export interface MonthlyAttendanceAnalytics {
  monthKey: string;
  recordedShiftsCount: number;
  markedEntriesTotal: number;
  presentTotal: number;
  punctualTotal: number;
  lateTotal: number;
  leaveTotal: number;
  alphaTotal: number;
  overallAttendancePct: number;
  punctualPct: number;
  tkbmTotal: number;
  tkbmWhATotal: number;
  tkbmWhCeTotal: number;
  tkbmUnassignedTotal: number;
  avgTkbmPerShift: number;
  peakTkbmDay: { dateIso: string; total: number } | null;
  groupMetrics: GroupAttendanceMetric[];
  warehouseMetrics: WarehouseAttendanceMetric[];
  dailyTkbmSeries: DailyTkbmPoint[];
  attentionEmployees: AttentionEmployeeItem[];
}

export interface ShiftQuickPatch {
  id: string;
  personId: string;
  personName: string;
  group: string;
  warehouse: string;
  startDate: string;
  endDate: string;
  newCode: ShiftCode;
  summary: string;
}

const ROLE_PRIORITY: Record<string, number> = {
  Supervisor: 1,
  Leader: 2,
  'Admin WH': 3,
  Checker: 4,
  Picker: 5,
};

const WAREHOUSE_PRIORITY: Record<string, number> = {
  All: 1,
  'WH-A': 2,
  'WH-CE': 3,
};

export function getAttendanceShiftLabel(shift: AttendanceShiftBucket): string {
  if (shift === '1') return 'Shift 1 Pagi (06:00 - 14:00)';
  if (shift === '2') return 'Shift 2 Siang (14:00 - 22:00)';
  if (shift === '3') return 'Shift 3 Malam (22:00 - 06:00)';
  return 'Non-Shift (NON / 5JK)';
}

export function getAttendanceShiftShortLabel(shift: AttendanceShiftBucket): string {
  if (shift === '1') return 'Shift 1';
  if (shift === '2') return 'Shift 2';
  if (shift === '3') return 'Shift 3';
  return 'Non-Shift';
}

export function getAttendanceStatusMeta(status: AttendanceStatusCode): AttendanceStatusMeta | null {
  return ATTENDANCE_STATUS_LIST.find((item) => item.code === status) || null;
}

export function getScheduledPeopleForAttendanceShift(
  dataset: ScheduleDataset,
  dateIso: string,
  shiftBucket: AttendanceShiftBucket
): PersonSchedule[] {
  const matched = dataset.people.filter((person) => {
    const code = person.shifts[dateIso] || '';
    if (shiftBucket === 'NON') {
      return code === 'NON' || code === '5JK';
    }
    return code === shiftBucket;
  });

  return matched.sort((a, b) => {
    const rA = ROLE_PRIORITY[a.position] ?? ROLE_PRIORITY[a.roleGroup] ?? 9;
    const rB = ROLE_PRIORITY[b.position] ?? ROLE_PRIORITY[b.roleGroup] ?? 9;
    if (rA !== rB) return rA - rB;
    const wA = WAREHOUSE_PRIORITY[a.warehouse] ?? 9;
    const wB = WAREHOUSE_PRIORITY[b.warehouse] ?? 9;
    if (wA !== wB) return wA - wB;
    return a.name.localeCompare(b.name, 'id');
  });
}

export function getBackupCandidatePeople(
  dataset: ScheduleDataset,
  existingEntries: AttendanceEntry[]
): PersonSchedule[] {
  const existingIds = new Set(existingEntries.map((e) => e.personId));
  return dataset.people
    .filter((person) => !existingIds.has(person.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export function getSpvLeaderOptions(
  dataset: ScheduleDataset,
  dateIso: string,
  shiftBucket: AttendanceShiftBucket
): SpvLeaderOption[] {
  const items: SpvLeaderOption[] = [];
  for (const person of dataset.people) {
    const posLower = person.position.toLowerCase();
    const isLead =
      posLower.includes('supervisor') ||
      posLower.includes('leader') ||
      person.roleGroup === 'Manajemen';
    if (!isLead) continue;
    const code = person.shifts[dateIso] || '';
    const isOnDuty =
      shiftBucket === 'NON' ? code === 'NON' || code === '5JK' : code === shiftBucket;
    items.push({
      id: person.id,
      name: person.name,
      position: person.position,
      group: person.group,
      isOnDuty,
    });
  }

  return items.sort((a, b) => {
    if (a.isOnDuty !== b.isOnDuty) return a.isOnDuty ? -1 : 1;
    const pA = a.position.toLowerCase().includes('supervisor') ? 1 : 2;
    const pB = b.position.toLowerCase().includes('supervisor') ? 1 : 2;
    if (pA !== pB) return pA - pB;
    return a.name.localeCompare(b.name, 'id');
  });
}

export function computeAttendanceSummary(entries: AttendanceEntry[]): AttendanceSummary {
  const summary: AttendanceSummary = {
    total: entries.length,
    H: 0,
    T: 0,
    I: 0,
    S: 0,
    C: 0,
    A: 0,
    unmarked: 0,
  };
  for (const entry of entries) {
    if (entry.status === 'H') summary.H += 1;
    else if (entry.status === 'T') summary.T += 1;
    else if (entry.status === 'I') summary.I += 1;
    else if (entry.status === 'S') summary.S += 1;
    else if (entry.status === 'C') summary.C += 1;
    else if (entry.status === 'A') summary.A += 1;
    else summary.unmarked += 1;
  }
  return summary;
}

export function buildInitialAttendanceDraft(
  dataset: ScheduleDataset,
  dateIso: string,
  shiftBucket: AttendanceShiftBucket,
  existingRecord?: ShiftAttendanceRecord | null
): AttendanceEntry[] {
  const scheduled = getScheduledPeopleForAttendanceShift(dataset, dateIso, shiftBucket);
  const existingById = new Map<string, AttendanceEntry>();
  const savedBackups: AttendanceEntry[] = [];

  if (existingRecord && Array.isArray(existingRecord.entries)) {
    for (const entry of existingRecord.entries) {
      existingById.set(entry.personId, entry);
      if (entry.isBackup) {
        savedBackups.push(entry);
      }
    }
  }

  const scheduledIds = new Set(scheduled.map((p) => p.id));
  const merged: AttendanceEntry[] = scheduled.map((person) => {
    const prev = existingById.get(person.id);
    return {
      personId: person.id,
      no: person.no,
      name: person.name,
      position: person.position,
      warehouse: person.warehouse,
      group: person.group,
      status: prev ? prev.status : '',
      note: prev ? prev.note : '',
      isBackup: false,
    };
  });

  for (const backup of savedBackups) {
    if (!scheduledIds.has(backup.personId)) {
      merged.push({ ...backup, isBackup: true });
    }
  }

  return merged;
}

export function resolveRecordTkbmAreaSplit(record: Pick<ShiftAttendanceRecord, 'tkbmCount' | 'tkbmWhA' | 'tkbmWhCe'>): {
  tkbmWhA: number;
  tkbmWhCe: number;
  tkbmCount: number;
  isLegacyUnassigned: boolean;
} {
  const hasExplicitA = typeof record.tkbmWhA === 'number' && Number.isFinite(record.tkbmWhA);
  const hasExplicitCe = typeof record.tkbmWhCe === 'number' && Number.isFinite(record.tkbmWhCe);
  const whA = hasExplicitA ? Math.max(0, Math.round(record.tkbmWhA || 0)) : 0;
  const whCe = hasExplicitCe ? Math.max(0, Math.round(record.tkbmWhCe || 0)) : 0;
  const rawTotal = Math.max(0, Math.round(Number(record.tkbmCount) || 0));
  if (whA > 0 || whCe > 0) {
    return {
      tkbmWhA: whA,
      tkbmWhCe: whCe,
      tkbmCount: whA + whCe,
      isLegacyUnassigned: false,
    };
  }
  return {
    tkbmWhA: 0,
    tkbmWhCe: 0,
    tkbmCount: rawTotal,
    isLegacyUnassigned: rawTotal > 0,
  };
}

export function isShiftRecordLocked(
  record: Pick<ShiftAttendanceRecord, 'manualLocked' | 'createdAt' | 'updatedAt'> | null | undefined,
  autoLockHours = 24,
  nowMs = Date.now()
): { locked: boolean; reason: 'manual' | 'auto' | null; ageHours: number } {
  if (!record) {
    return { locked: false, reason: null, ageHours: 0 };
  }
  const baseMs = Date.parse(record.createdAt || record.updatedAt || '');
  const ageHours = Number.isFinite(baseMs) ? Math.max(0, (nowMs - baseMs) / (3600 * 1000)) : 0;
  if (record.manualLocked === true) {
    return { locked: true, reason: 'manual', ageHours };
  }
  if (autoLockHours > 0 && Number.isFinite(baseMs) && ageHours >= autoLockHours) {
    return { locked: true, reason: 'auto', ageHours };
  }
  return { locked: false, reason: null, ageHours };
}

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeMonthlyAttendanceAnalytics(
  records: ShiftAttendanceRecord[],
  dataset: ScheduleDataset,
  monthKey: string
): MonthlyAttendanceAnalytics {
  void dataset;
  const scoped = records
    .filter((r) => (r.monthKey || r.dateIso.slice(0, 7)) === monthKey)
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.shiftCode.localeCompare(b.shiftCode));

  let markedEntriesTotal = 0;
  let punctualTotal = 0;
  let lateTotal = 0;
  let leaveTotal = 0;
  let alphaTotal = 0;

  let tkbmTotal = 0;
  let tkbmWhATotal = 0;
  let tkbmWhCeTotal = 0;
  let tkbmUnassignedTotal = 0;

  const baseGroups = ['Group A', 'Group B', 'Group C', 'Group D', 'NON SHIFT'];
  const groupAcc = new Map<string, { H: number; T: number; ISC: number; A: number }>();
  for (const g of baseGroups) {
    groupAcc.set(g, { H: 0, T: 0, ISC: 0, A: 0 });
  }

  const whAcc = new Map<string, { H: number; T: number; ISC: number; A: number; tkbmTotal: number }>();
  whAcc.set('WH-A', { H: 0, T: 0, ISC: 0, A: 0, tkbmTotal: 0 });
  whAcc.set('WH-CE', { H: 0, T: 0, ISC: 0, A: 0, tkbmTotal: 0 });

  const dailyMap = new Map<
    string,
    {
      whATkbm: number;
      whCeTkbm: number;
      unassignedTkbm: number;
      totalTkbm: number;
      shiftsRecorded: number;
      presentEmployees: number;
    }
  >();

  const empMap = new Map<string, AttentionEmployeeItem>();

  for (const rec of scoped) {
    const split = resolveRecordTkbmAreaSplit(rec);
    tkbmTotal += split.tkbmCount;
    tkbmWhATotal += split.tkbmWhA;
    tkbmWhCeTotal += split.tkbmWhCe;
    if (split.isLegacyUnassigned) {
      tkbmUnassignedTotal += split.tkbmCount;
    }

    whAcc.get('WH-A')!.tkbmTotal += split.tkbmWhA;
    whAcc.get('WH-CE')!.tkbmTotal += split.tkbmWhCe;

    const dayBucket = dailyMap.get(rec.dateIso) || {
      whATkbm: 0,
      whCeTkbm: 0,
      unassignedTkbm: 0,
      totalTkbm: 0,
      shiftsRecorded: 0,
      presentEmployees: 0,
    };
    dayBucket.whATkbm += split.tkbmWhA;
    dayBucket.whCeTkbm += split.tkbmWhCe;
    dayBucket.unassignedTkbm += split.isLegacyUnassigned ? split.tkbmCount : 0;
    dayBucket.totalTkbm += split.tkbmCount;
    dayBucket.shiftsRecorded += 1;

    for (const entry of rec.entries || []) {
      const st = entry.status;
      if (!st) continue;
      markedEntriesTotal += 1;

      const gKey = entry.group || 'NON SHIFT';
      if (!groupAcc.has(gKey)) {
        groupAcc.set(gKey, { H: 0, T: 0, ISC: 0, A: 0 });
      }
      const gBucket = groupAcc.get(gKey)!;

      const whKey = entry.warehouse === 'WH-A' || entry.warehouse === 'WH-CE' ? entry.warehouse : null;
      const wBucket = whKey ? whAcc.get(whKey)! : null;

      let emp = empMap.get(entry.personId);
      if (!emp) {
        emp = {
          personId: entry.personId,
          name: entry.name,
          group: entry.group,
          warehouse: entry.warehouse,
          H: 0,
          T: 0,
          I: 0,
          S: 0,
          C: 0,
          A: 0,
        };
        empMap.set(entry.personId, emp);
      }

      if (st === 'H') {
        punctualTotal += 1;
        gBucket.H += 1;
        if (wBucket) wBucket.H += 1;
        emp.H += 1;
        dayBucket.presentEmployees += 1;
      } else if (st === 'T') {
        lateTotal += 1;
        gBucket.T += 1;
        if (wBucket) wBucket.T += 1;
        emp.T += 1;
        dayBucket.presentEmployees += 1;
      } else if (st === 'I' || st === 'S' || st === 'C') {
        leaveTotal += 1;
        gBucket.ISC += 1;
        if (wBucket) wBucket.ISC += 1;
        if (st === 'I') emp.I += 1;
        if (st === 'S') emp.S += 1;
        if (st === 'C') emp.C += 1;
      } else if (st === 'A') {
        alphaTotal += 1;
        gBucket.A += 1;
        if (wBucket) wBucket.A += 1;
        emp.A += 1;
      }
    }

    dailyMap.set(rec.dateIso, dayBucket);
  }

  const presentTotal = punctualTotal + lateTotal;
  const overallAttendancePct =
    markedEntriesTotal > 0 ? roundOneDecimal((presentTotal / markedEntriesTotal) * 100) : 0;
  const punctualPct =
    markedEntriesTotal > 0 ? roundOneDecimal((punctualTotal / markedEntriesTotal) * 100) : 0;
  const avgTkbmPerShift =
    scoped.length > 0 ? roundOneDecimal(tkbmTotal / scoped.length) : 0;

  const groupMetrics: GroupAttendanceMetric[] = Array.from(groupAcc.entries()).map(([group, g]) => {
    const markedTotal = g.H + g.T + g.ISC + g.A;
    return {
      group,
      markedTotal,
      H: g.H,
      T: g.T,
      ISC: g.ISC,
      A: g.A,
      attendancePct: markedTotal > 0 ? roundOneDecimal(((g.H + g.T) / markedTotal) * 100) : 0,
      punctualPct: markedTotal > 0 ? roundOneDecimal((g.H / markedTotal) * 100) : 0,
    };
  });

  const warehouseMetrics: WarehouseAttendanceMetric[] = Array.from(whAcc.entries()).map(
    ([warehouse, w]) => {
      const markedTotal = w.H + w.T + w.ISC + w.A;
      return {
        warehouse,
        markedTotal,
        H: w.H,
        T: w.T,
        ISC: w.ISC,
        A: w.A,
        attendancePct: markedTotal > 0 ? roundOneDecimal(((w.H + w.T) / markedTotal) * 100) : 0,
        tkbmTotal: w.tkbmTotal,
      };
    }
  );

  const dailyTkbmSeries: DailyTkbmPoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateIso, d]) => ({
      dateIso,
      shortLabel: dateIso.slice(8, 10),
      totalTkbm: d.totalTkbm,
      whATkbm: d.whATkbm,
      whCeTkbm: d.whCeTkbm,
      unassignedTkbm: d.unassignedTkbm,
      shiftsRecorded: d.shiftsRecorded,
      presentEmployees: d.presentEmployees,
    }));

  let peakTkbmDay: { dateIso: string; total: number } | null = null;
  for (const pt of dailyTkbmSeries) {
    if (!peakTkbmDay || pt.totalTkbm > peakTkbmDay.total) {
      peakTkbmDay = { dateIso: pt.dateIso, total: pt.totalTkbm };
    }
  }

  const attentionEmployees: AttentionEmployeeItem[] = Array.from(empMap.values())
    .filter((emp) => emp.A > 0 || emp.T >= 2 || emp.I + emp.S >= 2)
    .sort((a, b) => {
      const scoreA = a.A * 3 + a.T + a.I + a.S;
      const scoreB = b.A * 3 + b.T + b.I + b.S;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name, 'id');
    })
    .slice(0, 8);

  return {
    monthKey,
    recordedShiftsCount: scoped.length,
    markedEntriesTotal,
    presentTotal,
    punctualTotal,
    lateTotal,
    leaveTotal,
    alphaTotal,
    overallAttendancePct,
    punctualPct,
    tkbmTotal,
    tkbmWhATotal,
    tkbmWhCeTotal,
    tkbmUnassignedTotal,
    avgTkbmPerShift,
    peakTkbmDay,
    groupMetrics,
    warehouseMetrics,
    dailyTkbmSeries,
    attentionEmployees,
  };
}

export function applyQuickPatchesToDataset(
  dataset: ScheduleDataset,
  patches: ShiftQuickPatch[],
  officerName?: string
): { dataset: ScheduleDataset; changedCells: number } {
  const nextPeople = dataset.people.map((p) => ({
    ...p,
    shifts: { ...p.shifts },
  }));
  const byId = new Map<string, PersonSchedule>();
  for (const person of nextPeople) {
    byId.set(person.id, person);
  }

  let changedCells = 0;
  for (const patch of patches) {
    const target = byId.get(patch.personId);
    if (!target) continue;
    const minDate = patch.startDate <= patch.endDate ? patch.startDate : patch.endDate;
    const maxDate = patch.startDate <= patch.endDate ? patch.endDate : patch.startDate;
    for (const iso of dataset.dates) {
      if (iso >= minDate && iso <= maxDate) {
        if (target.shifts[iso] !== patch.newCode) {
          target.shifts[iso] = patch.newCode;
          changedCells += 1;
        }
      }
    }
  }

  const cleanOfficer = String(officerName || '').trim();
  const baseLabel = dataset.label.replace(/\s*\(Revisi SPV.*\)$/i, '').trim() || 'Jadwal WH Linc Group';
  return {
    dataset: {
      ...dataset,
      label: cleanOfficer ? `${baseLabel} (Revisi SPV)` : dataset.label,
      people: nextPeople,
      importedAt: new Date().toISOString(),
    },
    changedCells,
  };
}

export function buildShiftSwapPatches(
  dataset: ScheduleDataset,
  personAId: string,
  personBId: string,
  dateIso: string
): ShiftQuickPatch[] {
  const personA = dataset.people.find((p) => p.id === personAId);
  const personB = dataset.people.find((p) => p.id === personBId);
  if (!personA || !personB || personA.id === personB.id) return [];
  const codeA: ShiftCode = personA.shifts[dateIso] || '';
  const codeB: ShiftCode = personB.shifts[dateIso] || '';
  const stamp = Date.now().toString(36);
  return [
    {
      id: `swap-a-${stamp}`,
      personId: personA.id,
      personName: personA.name,
      group: personA.group,
      warehouse: personA.warehouse,
      startDate: dateIso,
      endDate: dateIso,
      newCode: codeB,
      summary: `Tukar dgn ${personB.name}: ${codeA || '-'} -> ${codeB || '-'}`,
    },
    {
      id: `swap-b-${stamp}`,
      personId: personB.id,
      personName: personB.name,
      group: personB.group,
      warehouse: personB.warehouse,
      startDate: dateIso,
      endDate: dateIso,
      newCode: codeA,
      summary: `Tukar dgn ${personA.name}: ${codeB || '-'} -> ${codeA || '-'}`,
    },
  ];
}

export function buildAttendanceWhatsappReport(record: ShiftAttendanceRecord): string {
  const summary = computeAttendanceSummary(record.entries);
  const split = resolveRecordTkbmAreaSplit(record);
  const lines: string[] = [
    '*LAPORAN ABSENSI SHIFT WH LINC GROUP*',
    `Tanggal: ${record.dateIso}`,
    `Shift: ${getAttendanceShiftLabel(record.shiftCode)}`,
    `Pengisi: ${record.submittedBy || '-'}`,
  ];
  if ((record.revision || 1) > 1) {
    lines.push(`Revisi: #${record.revision}`);
  }
  lines.push('');
  lines.push('*Ringkasan Karyawan:*');
  lines.push(`Total Terjadwal/Backup: ${summary.total} org`);
  lines.push(`Hadir: ${summary.H} | Telat: ${summary.T} | Izin: ${summary.I} | Sakit: ${summary.S} | Cuti: ${summary.C} | Alpha: ${summary.A}`);

  if (summary.unmarked > 0) {
    lines.push(`Belum Ditandai: ${summary.unmarked} org`);
  }

  lines.push('');
  lines.push(`*TKBM (Tenaga Kerja Bongkar Muat):* ${record.tkbmCount} orang`);
  if (!split.isLegacyUnassigned && (split.tkbmWhA > 0 || split.tkbmWhCe > 0)) {
    lines.push(`Rincian Area TKBM: WH-A ${split.tkbmWhA} orang | WH-CE ${split.tkbmWhCe} orang`);
  }
  if (record.tkbmNote.trim()) {
    lines.push(`Catatan TKBM: ${record.tkbmNote.trim()}`);
  }

  const exceptions = record.entries.filter(
    (entry) => entry.status === 'T' || entry.status === 'I' || entry.status === 'S' || entry.status === 'C' || entry.status === 'A'
  );
  if (exceptions.length > 0) {
    lines.push('');
    lines.push('*Catatan Ketidakhadiran / Telat:*');
    for (const entry of exceptions) {
      const label = getAttendanceStatusMeta(entry.status)?.label || entry.status;
      const notePart = entry.note.trim() ? ` (${entry.note.trim()})` : '';
      lines.push(`- ${entry.name} [${entry.warehouse}]: ${label}${notePart}`);
    }
  }

  const backups = record.entries.filter((entry) => entry.isBackup);
  if (backups.length > 0) {
    lines.push('');
    lines.push('*Personel Backup:*');
    for (const entry of backups) {
      const label = getAttendanceStatusMeta(entry.status)?.label || 'Belum Ditandai';
      const notePart = entry.note.trim() ? ` (${entry.note.trim()})` : '';
      lines.push(`- ${entry.name} [${entry.group}]: ${label}${notePart}`);
    }
  }

  lines.push('');
  lines.push('Dicatat via Portal Jadwal WH Linc Group (/jadwal-wh)');
  return lines.join('\n');
}

export function buildGoogleAppsScriptCode(sharedSecret: string): string {
  const safeSecret = String(sharedSecret || '').replace(/['"\\]/g, '').trim() || 'GANTI_SECRET_DARI_PORTAL';
  return `// Tempel kode ini di Google Sheets -> Ekstensi -> Apps Script (Code.gs)
// Lalu Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone

const SHARED_SECRET = '${safeSecret}';
const SHEET_EMP = 'Absen_Karyawan';
const SHEET_TKBM = 'Rekap_TKBM';

function ensureSheet(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < headers.length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

function replaceRowsByKey(sh, keyColIndex, shiftKey, newRows) {
  const data = sh.getDataRange().getValues();
  const kept = data.length > 0 ? [data[0]] : [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][keyColIndex] || '') !== String(shiftKey)) {
      kept.push(data[i]);
    }
  }
  for (let r = 0; r < newRows.length; r++) {
    kept.push(newRows[r]);
  }
  if (kept.length === 0) {
    sh.clearContents();
    return;
  }
  let width = 0;
  for (let i = 0; i < kept.length; i++) {
    if (kept[i].length > width) width = kept[i].length;
  }
  const normalized = kept.map(function (row) {
    const copy = row.slice();
    while (copy.length < width) copy.push('');
    return copy;
  });
  sh.clearContents();
  sh.getRange(1, 1, normalized.length, width).setValues(normalized);
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (String(body.secret || '') !== SHARED_SECRET) {
      return jsonOut({ ok: false, error: 'Secret tidak valid' });
    }
    if (body.type === 'ping') {
      return jsonOut({ ok: true, message: 'Koneksi Google Sheets aktif' });
    }
    if (body.type === 'upsert_shift_attendance') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const empHeaders = [
        'Shift_Key', 'Timestamp_WIB', 'Tanggal', 'Shift', 'No', 'Nama',
        'Posisi', 'Warehouse', 'Group', 'Backup', 'Status', 'Keterangan', 'Pengisi'
      ];
      const tkbmHeaders = [
        'Shift_Key', 'Timestamp_WIB', 'Tanggal', 'Shift', 'Jumlah_TKBM',
        'Catatan_TKBM', 'Total_Karyawan', 'Hadir', 'Telat', 'Izin', 'Sakit', 'Cuti', 'Alpha', 'Pengisi',
        'TKBM_WH_A', 'TKBM_WH_CE', 'Revisi', 'Log_Terakhir'
      ];
      const empSheet = ensureSheet(ss, SHEET_EMP, empHeaders);
      const tkbmSheet = ensureSheet(ss, SHEET_TKBM, tkbmHeaders);
      const shiftKey = String(body.shiftKey || '');
      const empRows = Array.isArray(body.employeeRows) ? body.employeeRows : [];
      const tkbmRow = Array.isArray(body.tkbmRow) ? [body.tkbmRow] : [];
      replaceRowsByKey(empSheet, 0, shiftKey, empRows);
      replaceRowsByKey(tkbmSheet, 0, shiftKey, tkbmRow);
      return jsonOut({ ok: true, shiftKey: shiftKey, employeeCount: empRows.length });
    }
    return jsonOut({ ok: false, error: 'Tipe payload tidak dikenal' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}`;
}

export async function exportAttendanceToXlsx(
  records: ShiftAttendanceRecord[],
  fileLabel: string
): Promise<void> {
  const XLSX = await import('xlsx');
  const empHeaders = [
    'Shift_Key',
    'Diperbarui',
    'Tanggal',
    'Shift',
    'No',
    'Nama',
    'Posisi',
    'Warehouse',
    'Group',
    'Backup',
    'Status',
    'Keterangan',
    'Pengisi',
  ];
  const tkbmHeaders = [
    'Shift_Key',
    'Diperbarui',
    'Tanggal',
    'Shift',
    'Jumlah_TKBM',
    'Catatan_TKBM',
    'Total_Karyawan',
    'Hadir',
    'Telat',
    'Izin',
    'Sakit',
    'Cuti',
    'Alpha',
    'Pengisi',
    'TKBM_WH_A',
    'TKBM_WH_CE',
    'Revisi',
    'Diubah_Oleh',
  ];
  const auditHeaders = [
    'Shift_Key',
    'Tanggal',
    'Shift',
    'Revisi',
    'Aksi',
    'Petugas',
    'Waktu_WIB',
    'Ringkasan_Perubahan',
  ];

  const sorted = [...records].sort((a, b) => a.recordKey.localeCompare(b.recordKey));
  const empRows: Array<Array<string | number>> = [empHeaders];
  const tkbmRows: Array<Array<string | number>> = [tkbmHeaders];
  const auditRows: Array<Array<string | number>> = [auditHeaders];

  for (const rec of sorted) {
    const sum = computeAttendanceSummary(rec.entries);
    const shiftLabel = getAttendanceShiftShortLabel(rec.shiftCode);
    const split = resolveRecordTkbmAreaSplit(rec);
    tkbmRows.push([
      rec.recordKey,
      rec.updatedAt,
      rec.dateIso,
      shiftLabel,
      rec.tkbmCount,
      rec.tkbmNote,
      sum.total,
      sum.H,
      sum.T,
      sum.I,
      sum.S,
      sum.C,
      sum.A,
      rec.submittedBy,
      split.tkbmWhA,
      split.tkbmWhCe,
      rec.revision || 1,
      rec.updatedBy || rec.submittedBy || '-',
    ]);

    for (const entry of rec.entries) {
      const statusLabel = getAttendanceStatusMeta(entry.status)?.label || 'Belum Ditandai';
      empRows.push([
        rec.recordKey,
        rec.updatedAt,
        rec.dateIso,
        shiftLabel,
        entry.no,
        entry.name,
        entry.position,
        entry.warehouse,
        entry.group,
        entry.isBackup ? 'Ya' : 'Tidak',
        statusLabel,
        entry.note,
        rec.submittedBy,
      ]);
    }

    if (Array.isArray(rec.auditLog)) {
      for (const item of rec.auditLog) {
        auditRows.push([
          rec.recordKey,
          rec.dateIso,
          shiftLabel,
          item.revision,
          item.action === 'created'
            ? 'Input Awal'
            : item.action === 'unlocked_edit'
              ? 'Edit Terkunci'
              : 'Pembaruan',
          item.actor,
          item.atWib || item.at,
          item.summaryText,
        ]);
      }
    }
  }

  const wb = XLSX.utils.book_new();
  const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
  const wsTkbm = XLSX.utils.aoa_to_sheet(tkbmRows);
  const wsAudit = XLSX.utils.aoa_to_sheet(auditRows);
  XLSX.utils.book_append_sheet(wb, wsEmp, 'Absen_Karyawan');
  XLSX.utils.book_append_sheet(wb, wsTkbm, 'Rekap_TKBM');
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Log_Audit');
  const safeName = String(fileLabel || 'absen-wh')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `${safeName || 'absen-wh'}.xlsx`);
}

export function loadStoredAttendanceSession(): AttendanceSession | null {
  try {
    const raw = sessionStorage.getItem(ATTENDANCE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AttendanceSession>;
    if (
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      typeof parsed.expiresAt !== 'string'
    ) {
      return null;
    }
    if (Date.parse(parsed.expiresAt) <= Date.now()) {
      sessionStorage.removeItem(ATTENDANCE_SESSION_STORAGE_KEY);
      return null;
    }
    return {
      token: parsed.token,
      expiresAt: parsed.expiresAt,
      officerName: typeof parsed.officerName === 'string' ? parsed.officerName : '',
    };
  } catch {
    return null;
  }
}

export function saveStoredAttendanceSession(session: AttendanceSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(ATTENDANCE_SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(ATTENDANCE_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors on restricted browsers
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const ct = String(res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchAttendanceAuthStatus(): Promise<AttendanceAuthStatus | null> {
  try {
    const res = await fetch('/api/wh-attendance-auth', { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    return await parseJsonSafe<AttendanceAuthStatus>(res);
  } catch {
    return null;
  }
}

export async function setupAttendancePassword(params: {
  password: string;
  confirmPassword: string;
  adminPin?: string;
  officerName?: string;
}): Promise<{ ok: boolean; session?: AttendanceSession; sheetsConnected?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'setup', ...params }),
    });
    const data = await parseJsonSafe<{
      ok?: boolean;
      token?: string;
      expiresAt?: string;
      officerName?: string;
      sheetsConnected?: boolean;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.token || !data.expiresAt) {
      return { ok: false, error: data?.error || `Gagal mengaktifkan password (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      session: {
        token: data.token,
        expiresAt: data.expiresAt,
        officerName: data.officerName || params.officerName || '',
      },
      sheetsConnected: Boolean(data.sheetsConnected),
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mengaktifkan password Absen.' };
  }
}

export async function loginAttendanceSession(params: {
  password: string;
  officerName?: string;
}): Promise<{
  ok: boolean;
  session?: AttendanceSession;
  sheetsConnected?: boolean;
  sheetsUrlPreview?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/wh-attendance-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', ...params }),
    });
    const data = await parseJsonSafe<{
      ok?: boolean;
      token?: string;
      expiresAt?: string;
      officerName?: string;
      sheetsConnected?: boolean;
      sheetsUrlPreview?: string;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.token || !data.expiresAt) {
      return { ok: false, error: data?.error || `Gagal membuka Tab Absen (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      session: {
        token: data.token,
        expiresAt: data.expiresAt,
        officerName: data.officerName || params.officerName || '',
      },
      sheetsConnected: Boolean(data.sheetsConnected),
      sheetsUrlPreview: data.sheetsUrlPreview || '',
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat verifikasi password Absen.' };
  }
}

export async function verifyAttendanceToken(token: string): Promise<{
  valid: boolean;
  officerName?: string;
  expiresAt?: string;
  sheetsConnected?: boolean;
  sheetsUrlPreview?: string;
}> {
  try {
    const res = await fetch('/api/wh-attendance-auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'verify' }),
    });
    if (!res.ok) return { valid: false };
    const data = await parseJsonSafe<{
      valid?: boolean;
      officerName?: string;
      expiresAt?: string;
      sheetsConnected?: boolean;
      sheetsUrlPreview?: string;
    }>(res);
    return {
      valid: Boolean(data?.valid),
      officerName: data?.officerName,
      expiresAt: data?.expiresAt,
      sheetsConnected: data?.sheetsConnected,
      sheetsUrlPreview: data?.sheetsUrlPreview,
    };
  } catch {
    return { valid: false };
  }
}

export async function fetchAttendanceMonth(
  token: string,
  monthKey: string
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  records: ShiftAttendanceRecord[];
  sheetsConnected: boolean;
  autoLockHours: number;
  error?: string;
}> {
  try {
    const res = await fetch(`/api/wh-attendance?month=${encodeURIComponent(monthKey)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true, records: [], sheetsConnected: false, autoLockHours: 24 };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      records?: ShiftAttendanceRecord[];
      sheetsConnected?: boolean;
      autoLockHours?: number;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        records: [],
        sheetsConnected: false,
        autoLockHours: 24,
        error: data?.error || `Gagal memuat data absensi (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      records: Array.isArray(data.records) ? data.records : [],
      sheetsConnected: Boolean(data.sheetsConnected),
      autoLockHours: typeof data.autoLockHours === 'number' ? data.autoLockHours : 24,
    };
  } catch {
    return {
      ok: false,
      records: [],
      sheetsConnected: false,
      autoLockHours: 24,
      error: 'Koneksi gagal memuat data absensi.',
    };
  }
}

export async function saveShiftAttendanceApi(
  token: string,
  payload: {
    dateIso: string;
    shiftCode: AttendanceShiftBucket;
    submittedBy: string;
    tkbmCount: number;
    tkbmWhA?: number;
    tkbmWhCe?: number;
    tkbmNote: string;
    manualLocked?: boolean;
    unlockPassword?: string;
    entries: AttendanceEntry[];
  }
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  locked?: boolean;
  record?: ShiftAttendanceRecord;
  sync?: AttendanceSyncResult;
  skippedKvWrite?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch('/api/wh-attendance', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      locked?: boolean;
      record?: ShiftAttendanceRecord;
      sync?: AttendanceSyncResult;
      skippedKvWrite?: boolean;
      error?: string;
    }>(res);
    if (res.status === 423 || data?.locked) {
      return {
        ok: false,
        locked: true,
        error: data?.error || 'Absensi shift ini sudah terkunci. Masukkan password untuk membuka kunci edit.',
      };
    }
    if (!res.ok || !data?.ok || !data.record) {
      return { ok: false, error: data?.error || `Gagal menyimpan absensi (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      record: data.record,
      sync: data.sync,
      skippedKvWrite: Boolean(data.skippedKvWrite),
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menyimpan absensi shift.' };
  }
}

export async function resyncAttendanceSheetsApi(
  token: string,
  recordKey: string
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  record?: ShiftAttendanceRecord;
  sync?: AttendanceSyncResult;
  error?: string;
}> {
  try {
    const res = await fetch('/api/wh-attendance', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'resync-sheets', recordKey }),
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      record?: ShiftAttendanceRecord;
      sync?: AttendanceSyncResult;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.record) {
      return { ok: false, error: data?.error || `Gagal sinkron ke Google Sheets (HTTP ${res.status}).` };
    }
    return { ok: true, record: data.record, sync: data.sync };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat sinkron ke Google Sheets.' };
  }
}

export async function fetchAttendanceConfig(
  token: string
): Promise<{ ok: boolean; unauthorized?: boolean; config?: AttendanceConfigInfo; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<AttendanceConfigInfo & { error?: string }>(res);
    if (!res.ok || !data) {
      return { ok: false, error: data?.error || `Gagal memuat pengaturan (HTTP ${res.status}).` };
    }
    return { ok: true, config: data };
  } catch {
    return { ok: false, error: 'Koneksi gagal memuat pengaturan.' };
  }
}

export async function updateAttendanceSheetsConfig(
  token: string,
  params: { webhookUrl: string; rotateSecret?: boolean }
): Promise<{ ok: boolean; unauthorized?: boolean; config?: AttendanceConfigInfo; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'update-sheets', ...params }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<AttendanceConfigInfo & { ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal menyimpan koneksi Sheets (HTTP ${res.status}).` };
    }
    return { ok: true, config: data };
  } catch {
    return { ok: false, error: 'Koneksi gagal menyimpan URL Google Sheets.' };
  }
}

export async function testAttendanceSheetsConnection(
  token: string
): Promise<{ ok: boolean; unauthorized?: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'test-sheets' }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{ ok?: boolean; message?: string; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Tes koneksi Google Sheets gagal.' };
    }
    return { ok: true, message: data.message || 'Koneksi Google Sheets aktif.' };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mengetes Google Sheets.' };
  }
}

export async function changeAttendancePasswordApi(
  token: string,
  params: { currentPassword: string; newPassword: string; confirmPassword: string; officerName?: string }
): Promise<{ ok: boolean; unauthorized?: boolean; session?: AttendanceSession; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'change-password', ...params }),
    });
    if (res.status === 401 && !res.headers.get('content-type')?.includes('application/json')) {
      return { ok: false, unauthorized: true };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      token?: string;
      expiresAt?: string;
      officerName?: string;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.token || !data.expiresAt) {
      return { ok: false, error: data?.error || `Gagal memperbarui password (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      session: {
        token: data.token,
        expiresAt: data.expiresAt,
        officerName: data.officerName || params.officerName || '',
      },
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat memperbarui password.' };
  }
}

export async function updateAttendancePolicyApi(
  token: string,
  autoLockHours: number
): Promise<{ ok: boolean; unauthorized?: boolean; autoLockHours?: number; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'update-policy', autoLockHours }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{ ok?: boolean; autoLockHours?: number; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal menyimpan kebijakan kunci (HTTP ${res.status}).` };
    }
    return { ok: true, autoLockHours: data.autoLockHours };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menyimpan kebijakan kunci otomatis.' };
  }
}

export async function publishScheduleFromSpvApi(
  token: string,
  dataset: ScheduleDataset,
  officerName?: string
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  dataset?: ScheduleDataset;
  updatedAt?: string;
  skippedKvWrite?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch('/api/public-roster', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dataset, officerName: officerName || '' }),
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      dataset?: ScheduleDataset & { updatedAt?: string };
      skippedKvWrite?: boolean;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.dataset) {
      return { ok: false, error: data?.error || `Gagal menerbitkan jadwal (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      dataset: data.dataset,
      updatedAt: data.dataset.updatedAt || '',
      skippedKvWrite: Boolean(data.skippedKvWrite),
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menerbitkan jadwal ke Portal WH.' };
  }
}

export async function resetScheduleFromSpvApi(
  token: string,
  officerName?: string
): Promise<{ ok: boolean; unauthorized?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/public-roster', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ officerName: officerName || '' }),
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true };
    }
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal mereset jadwal (HTTP ${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mereset jadwal ke bawaan.' };
  }
}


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

export type AttendanceRole = 'spv' | 'master';
export type AttendanceAppStatus = 'testing' | 'live';

export interface ShiftAttendanceRecord {
  recordKey: string;
  monthKey: string;
  dateIso: string;
  shiftCode: AttendanceShiftBucket;
  submittedBy: string;
  tkbmCount: number;
  tkbmWhA?: number;
  tkbmWhCe?: number;
  tkbmNoteWhA?: string;
  tkbmNoteWhCe?: string;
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
  appStatus?: AttendanceAppStatus;
  sheetsUrlPreview?: string;
  updatedAt: string;
}

export interface AttendanceSession {
  token: string;
  expiresAt: string;
  officerName: string;
  role: AttendanceRole;
}

export interface AttendanceConfigInfo {
  role?: AttendanceRole;
  appStatus?: AttendanceAppStatus;
  spvConfigured?: boolean;
  sheetsConnected: boolean;
  sheetsWebhookUrl?: string;
  sheetsUrlPreview?: string;
  sheetsSecret?: string;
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

export function formatCombinedTkbmNote(
  record: Pick<ShiftAttendanceRecord, 'tkbmNoteWhA' | 'tkbmNoteWhCe' | 'tkbmNote'>
): string {
  const parts: string[] = [];
  const noteA = String(record.tkbmNoteWhA || '').trim();
  const noteCe = String(record.tkbmNoteWhCe || '').trim();
  const noteGeneral = String(record.tkbmNote || '').trim();
  if (noteA) parts.push(`WH-A: ${noteA}`);
  if (noteCe) parts.push(`WH-CE: ${noteCe}`);
  if (noteGeneral) parts.push(noteGeneral);
  return parts.join(' | ');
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
  const noteA = String(record.tkbmNoteWhA || '').trim();
  const noteCe = String(record.tkbmNoteWhCe || '').trim();
  const noteGeneral = String(record.tkbmNote || '').trim();
  if (noteA) lines.push(`Catatan TKBM WH-A: ${noteA}`);
  if (noteCe) lines.push(`Catatan TKBM WH-CE: ${noteCe}`);
  if (noteGeneral) lines.push(`Catatan TKBM Umum: ${noteGeneral}`);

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
// Deploy baru: Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
// Update script lama: Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy

const SHARED_SECRET = '${safeSecret}';
const SHEET_EMP = 'Absen_Karyawan';
const SHEET_TKBM = 'Absen_TKBM';
const SHEET_REKAP = 'Rekap Absensi';
const LEGACY_SHEET_TKBM = 'Rekap_TKBM';

const EMP_HEADERS = [
  'ID Shift', 'Tanggal', 'Shift', 'No', 'Nama Karyawan', 'Jabatan',
  'Warehouse', 'Grup', 'Kategori', 'Status', 'Keterangan', 'Petugas Input', 'Update WIB'
];
const TKBM_HEADERS = [
  'ID Shift', 'Tanggal', 'Shift', 'TKBM WH-A', 'TKBM WH-CE',
  'Total TKBM', 'Catatan TKBM', 'Petugas Input', 'Revisi', 'Update WIB'
];
const REKAP_WIDTH = 14;

function padOrTrimRow(row, width, fill) {
  const out = [];
  const src = Array.isArray(row) ? row : [];
  for (let i = 0; i < width; i++) {
    out.push(i < src.length && src[i] !== null && src[i] !== undefined ? src[i] : fill);
  }
  return out;
}

function toIntSafe(val) {
  const n = Number(val);
  return isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function formatDateCell(val) {
  if (val instanceof Date) {
    try {
      return Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
    } catch (err) {
      return String(val);
    }
  }
  return String(val === null || val === undefined ? '' : val).trim();
}

function shiftRank(shiftLabel) {
  const s = String(shiftLabel || '').toLowerCase();
  if (s.indexOf('1') !== -1) return 1;
  if (s.indexOf('2') !== -1) return 2;
  if (s.indexOf('3') !== -1) return 3;
  return 4;
}

function parseSplitFromNote(noteText) {
  const raw = String(noteText || '');
  const m = raw.match(/WH-A\\s*:\\s*(\\d+).*?WH-CE\\s*:\\s*(\\d+)/i);
  if (m) {
    return { whA: toIntSafe(m[1]), whCe: toIntSafe(m[2]) };
  }
  return { whA: 0, whCe: 0 };
}

function mapLegacyTkbmRowToV2(row) {
  if (!Array.isArray(row)) return null;
  const key = String(row[0] || '').trim();
  if (key.indexOf('|') === -1) return null;
  const ts = formatDateCell(row[1]);
  const dateStr = formatDateCell(row[2]) || key.split('|')[0];
  const shiftStr = String(row[3] || '').trim() || ('Shift ' + (key.split('|')[1] || ''));
  const totalRaw = toIntSafe(row[4]);
  const noteStr = String(row[5] || '').trim();
  const officer = String(row[13] || '-').trim() || '-';
  let whA = row.length >= 15 ? toIntSafe(row[14]) : 0;
  let whCe = row.length >= 16 ? toIntSafe(row[15]) : 0;
  if (whA === 0 && whCe === 0 && noteStr) {
    const parsed = parseSplitFromNote(noteStr);
    whA = parsed.whA;
    whCe = parsed.whCe;
  }
  const total = whA + whCe > 0 ? whA + whCe : totalRaw;
  const revNum = row.length >= 17 ? (toIntSafe(row[16]) || 1) : 1;
  return [key, dateStr, shiftStr, whA, whCe, total, noteStr, officer, 'Rev #' + revNum, ts];
}

function readExistingEmpRows(sh) {
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const data = sh.getRange(1, 1, lastRow, Math.max(lastCol, 13)).getValues();
  const headerCol1 = String((data[0] && data[0][1]) || '').trim();
  const isV55 = headerCol1 === 'Timestamp_WIB';
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const key = String((r && r[0]) || '').trim();
    if (!key || key.indexOf('|') === -1) continue;
    if (isV55) {
      const kat = (r[9] === 'Ya' || r[9] === 'Backup') ? 'Backup' : 'Terjadwal';
      rows.push([
        key,
        formatDateCell(r[2]),
        String(r[3] || ''),
        String(r[4] || ''),
        String(r[5] || ''),
        String(r[6] || ''),
        String(r[7] || ''),
        String(r[8] || ''),
        kat,
        String(r[10] || 'Belum Ditandai'),
        String(r[11] || ''),
        String(r[12] || '-'),
        String(r[1] || '')
      ]);
    } else {
      rows.push(padOrTrimRow([
        key,
        formatDateCell(r[1]),
        String(r[2] || ''),
        String(r[3] || ''),
        String(r[4] || ''),
        String(r[5] || ''),
        String(r[6] || ''),
        String(r[7] || ''),
        String(r[8] || 'Terjadwal'),
        String(r[9] || 'Belum Ditandai'),
        String(r[10] || ''),
        String(r[11] || '-'),
        String(r[12] || '')
      ], 13, ''));
    }
  }
  return rows;
}

function readExistingTkbmRows(sh) {
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const data = sh.getRange(1, 1, lastRow, Math.max(lastCol, 10)).getValues();
  const headerCol1 = String((data[0] && data[0][1]) || '').trim();
  const isLegacy = headerCol1 === 'Timestamp_WIB';
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const key = String((r && r[0]) || '').trim();
    if (!key || key.indexOf('|') === -1) continue;
    if (isLegacy) {
      const converted = mapLegacyTkbmRowToV2(r);
      if (converted) rows.push(converted);
    } else {
      const whA = toIntSafe(r[3]);
      const whCe = toIntSafe(r[4]);
      const totRaw = toIntSafe(r[5]);
      rows.push([
        key,
        formatDateCell(r[1]),
        String(r[2] || ''),
        whA,
        whCe,
        whA + whCe > 0 ? whA + whCe : totRaw,
        String(r[6] || ''),
        String(r[7] || '-'),
        String(r[8] || 'Rev #1'),
        String(r[9] || '')
      ]);
    }
  }
  return rows;
}

function writeTableSafely(sh, matrix) {
  const numRows = matrix.length;
  const numCols = numRows > 0 ? matrix[0].length : 1;
  const normalized = [];
  for (let i = 0; i < numRows; i++) {
    normalized.push(padOrTrimRow(matrix[i], numCols, ''));
  }
  const prevLastRow = sh.getLastRow();
  const prevLastCol = sh.getLastColumn();
  // Write first so the sheet is never left blank if an unexpected error occurs.
  if (numRows > 0 && numCols > 0) {
    sh.getRange(1, 1, numRows, numCols).setValues(normalized);
  }
  if (prevLastRow > numRows) {
    sh.getRange(numRows + 1, 1, prevLastRow - numRows, Math.max(prevLastCol, numCols)).clearContent();
  }
  if (prevLastCol > numCols) {
    sh.getRange(1, numCols + 1, Math.max(prevLastRow, numRows), prevLastCol - numCols).clearContent();
  }
}

function getOrCreateSheet(ss, name, tabColor) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (tabColor && typeof sh.setTabColor === 'function') {
    sh.setTabColor(tabColor);
  }
  return sh;
}

function prepareWorkbookSheets(ss) {
  const empSheet = getOrCreateSheet(ss, SHEET_EMP, '#2563EB');
  const tkbmSheet = getOrCreateSheet(ss, SHEET_TKBM, '#0D9488');
  const rekapSheet = getOrCreateSheet(ss, SHEET_REKAP, '#4F46E5');

  const migratedTkbmRows = [];
  const legacySh = ss.getSheetByName(LEGACY_SHEET_TKBM);
  if (legacySh) {
    const lRow = legacySh.getLastRow();
    const lCol = legacySh.getLastColumn();
    if (lRow >= 2 && lCol >= 5) {
      const legacyData = legacySh.getRange(2, 1, lRow - 1, lCol).getValues();
      for (let i = 0; i < legacyData.length; i++) {
        const mapped = mapLegacyTkbmRowToV2(legacyData[i]);
        if (mapped) migratedTkbmRows.push(mapped);
      }
    }
    if (typeof ss.deleteSheet === 'function' && ss.getSheets().length > 3) {
      ss.deleteSheet(legacySh);
    }
  }

  const allSheets = ss.getSheets();
  for (let s = 0; s < allSheets.length; s++) {
    const candidate = allSheets[s];
    const cName = candidate.getName();
    if ((cName === 'Sheet1' || cName === 'Sheet 1') && candidate.getLastRow() === 0 && ss.getSheets().length > 3) {
      if (typeof ss.deleteSheet === 'function') {
        ss.deleteSheet(candidate);
      }
    }
  }

  if (typeof ss.setActiveSheet === 'function' && typeof ss.moveActiveSheet === 'function') {
    ss.setActiveSheet(empSheet);
    ss.moveActiveSheet(1);
    ss.setActiveSheet(tkbmSheet);
    ss.moveActiveSheet(2);
    ss.setActiveSheet(rekapSheet);
    ss.moveActiveSheet(3);
  }

  return { empSheet: empSheet, tkbmSheet: tkbmSheet, rekapSheet: rekapSheet, migratedTkbmRows: migratedTkbmRows };
}

function getStatusColors(statusText) {
  const s = String(statusText || '').toLowerCase();
  if (s === 'hadir') return { bg: '#DCFCE7', fg: '#15803D' };
  if (s === 'telat') return { bg: '#FEF3C7', fg: '#B45309' };
  if (s === 'izin') return { bg: '#DBEAFE', fg: '#1D4ED8' };
  if (s === 'sakit') return { bg: '#E0E7FF', fg: '#4338CA' };
  if (s === 'cuti') return { bg: '#F3E8FF', fg: '#6D28D9' };
  if (s === 'alpha') return { bg: '#FEE2E2', fg: '#B91C1C' };
  return { bg: '#F1F5F9', fg: '#64748B' };
}

function styleEmpSheet(sh, allRows) {
  const numRows = allRows.length;
  const numCols = 13;
  const widths = [115, 102, 96, 54, 210, 122, 96, 98, 92, 118, 210, 160, 150];
  if (typeof sh.setFrozenRows === 'function') sh.setFrozenRows(1);
  if (typeof sh.setColumnWidth === 'function') {
    for (let c = 0; c < widths.length; c++) sh.setColumnWidth(c + 1, widths[c]);
  }
  if (typeof sh.setRowHeight === 'function' && numRows <= 150) {
    sh.setRowHeight(1, 34);
    for (let r = 2; r <= numRows; r++) sh.setRowHeight(r, 26);
  }
  const bgs = [];
  const fgs = [];
  const wts = [];
  const aligns = [];
  for (let r = 0; r < numRows; r++) {
    if (r === 0) {
      bgs.push(padOrTrimRow([], numCols, '#0F172A'));
      fgs.push(padOrTrimRow([], numCols, '#FFFFFF'));
      wts.push(padOrTrimRow([], numCols, 'bold'));
      aligns.push(padOrTrimRow([], numCols, 'center'));
    } else {
      const rowBg = r % 2 === 1 ? '#FFFFFF' : '#F8FAFC';
      const bgRow = padOrTrimRow([], numCols, rowBg);
      const fgRow = padOrTrimRow([], numCols, '#0F172A');
      const wtRow = padOrTrimRow([], numCols, 'normal');
      const alRow = ['center', 'center', 'center', 'center', 'left', 'left', 'center', 'center', 'center', 'center', 'left', 'left', 'center'];

      const wh = String(allRows[r][6] || '');
      if (wh === 'WH-A') {
        bgRow[6] = '#EFF6FF';
        fgRow[6] = '#1D4ED8';
        wtRow[6] = 'bold';
      } else if (wh === 'WH-CE') {
        bgRow[6] = '#ECFDF5';
        fgRow[6] = '#047857';
        wtRow[6] = 'bold';
      }
      if (String(allRows[r][8] || '') === 'Backup') {
        bgRow[8] = '#FEF3C7';
        fgRow[8] = '#B45309';
        wtRow[8] = 'bold';
      }
      const stColor = getStatusColors(allRows[r][9]);
      bgRow[9] = stColor.bg;
      fgRow[9] = stColor.fg;
      wtRow[9] = 'bold';

      bgs.push(bgRow);
      fgs.push(fgRow);
      wts.push(wtRow);
      aligns.push(alRow);
    }
  }
  const fullRange = sh.getRange(1, 1, numRows, numCols);
  if (typeof fullRange.setBackgrounds === 'function') fullRange.setBackgrounds(bgs);
  if (typeof fullRange.setFontColors === 'function') fullRange.setFontColors(fgs);
  if (typeof fullRange.setFontWeights === 'function') fullRange.setFontWeights(wts);
  if (typeof fullRange.setHorizontalAlignments === 'function') fullRange.setHorizontalAlignments(aligns);
  if (typeof fullRange.setVerticalAlignment === 'function') fullRange.setVerticalAlignment('middle');
  if (typeof fullRange.setFontFamily === 'function') fullRange.setFontFamily('Arial');
  if (typeof fullRange.setFontSize === 'function') fullRange.setFontSize(10);
  if (typeof fullRange.setBorder === 'function') {
    fullRange.setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  }
  const dateRange = sh.getRange(1, 2, numRows, 1);
  if (typeof dateRange.setNumberFormat === 'function') dateRange.setNumberFormat('@');
}

function styleTkbmSheet(sh, allRows) {
  const numRows = allRows.length;
  const numCols = 10;
  const widths = [115, 102, 96, 108, 108, 112, 240, 160, 78, 150];
  if (typeof sh.setFrozenRows === 'function') sh.setFrozenRows(1);
  if (typeof sh.setColumnWidth === 'function') {
    for (let c = 0; c < widths.length; c++) sh.setColumnWidth(c + 1, widths[c]);
  }
  if (typeof sh.setRowHeight === 'function' && numRows <= 150) {
    sh.setRowHeight(1, 34);
    for (let r = 2; r <= numRows; r++) sh.setRowHeight(r, 28);
  }
  const bgs = [];
  const fgs = [];
  const wts = [];
  const aligns = [];
  for (let r = 0; r < numRows; r++) {
    if (r === 0) {
      bgs.push(padOrTrimRow([], numCols, '#0F172A'));
      fgs.push(padOrTrimRow([], numCols, '#FFFFFF'));
      wts.push(padOrTrimRow([], numCols, 'bold'));
      aligns.push(padOrTrimRow([], numCols, 'center'));
    } else {
      const rowBg = r % 2 === 1 ? '#FFFFFF' : '#F8FAFC';
      const bgRow = padOrTrimRow([], numCols, rowBg);
      const fgRow = padOrTrimRow([], numCols, '#0F172A');
      const wtRow = padOrTrimRow([], numCols, 'normal');
      const alRow = ['center', 'center', 'center', 'center', 'center', 'center', 'left', 'left', 'center', 'center'];

      if (toIntSafe(allRows[r][3]) > 0) {
        bgRow[3] = '#EFF6FF';
        fgRow[3] = '#1D4ED8';
        wtRow[3] = 'bold';
      }
      if (toIntSafe(allRows[r][4]) > 0) {
        bgRow[4] = '#ECFDF5';
        fgRow[4] = '#047857';
        wtRow[4] = 'bold';
      }
      bgRow[5] = '#EEF2FF';
      fgRow[5] = '#3730A3';
      wtRow[5] = 'bold';

      bgs.push(bgRow);
      fgs.push(fgRow);
      wts.push(wtRow);
      aligns.push(alRow);
    }
  }
  const fullRange = sh.getRange(1, 1, numRows, numCols);
  if (typeof fullRange.setBackgrounds === 'function') fullRange.setBackgrounds(bgs);
  if (typeof fullRange.setFontColors === 'function') fullRange.setFontColors(fgs);
  if (typeof fullRange.setFontWeights === 'function') fullRange.setFontWeights(wts);
  if (typeof fullRange.setHorizontalAlignments === 'function') fullRange.setHorizontalAlignments(aligns);
  if (typeof fullRange.setVerticalAlignment === 'function') fullRange.setVerticalAlignment('middle');
  if (typeof fullRange.setFontFamily === 'function') fullRange.setFontFamily('Arial');
  if (typeof fullRange.setFontSize === 'function') fullRange.setFontSize(10);
  if (typeof fullRange.setBorder === 'function') {
    fullRange.setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  }
  if (numRows > 1) {
    const numFmtRange = sh.getRange(2, 4, numRows - 1, 3);
    if (typeof numFmtRange.setNumberFormat === 'function') numFmtRange.setNumberFormat('#,##0');
  }
  const dateRange = sh.getRange(1, 2, numRows, 1);
  if (typeof dateRange.setNumberFormat === 'function') dateRange.setNumberFormat('@');
}

function pctLabel(present, total) {
  if (total <= 0) return '0.0%';
  return ((present / total) * 100).toFixed(1) + '%';
}

function rebuildRekapSheet(sh, empDataRows, tkbmDataRows, timestampWib) {
  if (typeof sh.setHiddenGridlines === 'function') sh.setHiddenGridlines(true);
  const widths = [110, 180, 118, 86, 86, 80, 80, 72, 76, 88, 92, 96, 94, 150];
  if (typeof sh.setColumnWidth === 'function') {
    for (let c = 0; c < widths.length; c++) sh.setColumnWidth(c + 1, widths[c]);
  }

  let grandTkbmA = 0;
  let grandTkbmCe = 0;
  let grandTkbmTotal = 0;
  const shiftStatsMap = {};
  const tkbmByShift = {};

  for (let i = 0; i < tkbmDataRows.length; i++) {
    const tr = tkbmDataRows[i];
    const key = String(tr[0] || '');
    const whA = toIntSafe(tr[3]);
    const whCe = toIntSafe(tr[4]);
    const tot = toIntSafe(tr[5]);
    grandTkbmA += whA;
    grandTkbmCe += whCe;
    grandTkbmTotal += tot;
    tkbmByShift[key] = {
      dateIso: String(tr[1] || ''),
      shiftLabel: String(tr[2] || ''),
      whA: whA,
      whCe: whCe,
      total: tot,
      officer: String(tr[7] || '-')
    };
  }

  const bucketKeys = ['WH-A', 'WH-CE', 'Group A', 'Group B', 'Group C', 'Group D', 'NON SHIFT'];
  const bucketAcc = {};
  for (let b = 0; b < bucketKeys.length; b++) {
    bucketAcc[bucketKeys[b]] = { total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0, tkbm: 0 };
  }
  bucketAcc['WH-A'].tkbm = grandTkbmA;
  bucketAcc['WH-CE'].tkbm = grandTkbmCe;

  const empAcc = {};
  let sumTotal = 0;
  let sumH = 0;
  let sumT = 0;
  let sumI = 0;
  let sumS = 0;
  let sumC = 0;
  let sumA = 0;

  for (let i = 0; i < empDataRows.length; i++) {
    const er = empDataRows[i];
    const sKey = String(er[0] || '');
    const dIso = String(er[1] || '');
    const sLabel = String(er[2] || '');
    const noStr = String(er[3] || '');
    const name = String(er[4] || '');
    const pos = String(er[5] || '');
    const wh = String(er[6] || '');
    const grp = String(er[7] || 'NON SHIFT');
    const st = String(er[9] || '').toLowerCase();

    if (!shiftStatsMap[sKey]) {
      shiftStatsMap[sKey] = { dateIso: dIso, shiftLabel: sLabel, total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0 };
    }
    const ssObj = shiftStatsMap[sKey];
    ssObj.total += 1;
    sumTotal += 1;

    const eId = name + '|' + wh;
    if (!empAcc[eId]) {
      empAcc[eId] = { no: noStr, name: name, pos: pos, wh: wh, grp: grp, total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0 };
    }
    const eo = empAcc[eId];
    eo.total += 1;

    const targetBuckets = [];
    if (bucketAcc[wh]) targetBuckets.push(bucketAcc[wh]);
    const gKey = bucketAcc[grp] ? grp : 'NON SHIFT';
    targetBuckets.push(bucketAcc[gKey]);

    for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].total += 1;
    if (st === 'hadir') {
      ssObj.H += 1; sumH += 1; eo.H += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].H += 1;
    } else if (st === 'telat') {
      ssObj.T += 1; sumT += 1; eo.T += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].T += 1;
    } else if (st === 'izin') {
      ssObj.I += 1; sumI += 1; eo.I += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].I += 1;
    } else if (st === 'sakit') {
      ssObj.S += 1; sumS += 1; eo.S += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].S += 1;
    } else if (st === 'cuti') {
      ssObj.C += 1; sumC += 1; eo.C += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].C += 1;
    } else if (st === 'alpha') {
      ssObj.A += 1; sumA += 1; eo.A += 1;
      for (let tb = 0; tb < targetBuckets.length; tb++) targetBuckets[tb].A += 1;
    }
  }

  const values = [];
  const bgs = [];
  const fgs = [];
  const wts = [];
  const aligns = [];
  const fontSizes = [];
  const merges = [];
  const borderRanges = [];

  function pushBlank() {
    values.push(padOrTrimRow([], REKAP_WIDTH, ''));
    bgs.push(padOrTrimRow([], REKAP_WIDTH, '#FFFFFF'));
    fgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A'));
    wts.push(padOrTrimRow([], REKAP_WIDTH, 'normal'));
    aligns.push(padOrTrimRow([], REKAP_WIDTH, 'left'));
    fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  }

  function pushSectionBar(title, spanCols) {
    const rowIdx = values.length + 1;
    const row = padOrTrimRow([title], REKAP_WIDTH, '');
    const bgRow = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
    const fgRow = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
    const wtRow = padOrTrimRow([], REKAP_WIDTH, 'bold');
    const alRow = padOrTrimRow([], REKAP_WIDTH, 'left');
    const fsRow = padOrTrimRow([], REKAP_WIDTH, 10);
    for (let c = 0; c < spanCols; c++) bgRow[c] = '#1E3A8A';
    values.push(row); bgs.push(bgRow); fgs.push(fgRow); wts.push(wtRow); aligns.push(alRow); fontSizes.push(fsRow);
    merges.push([rowIdx, 1, 1, spanCols]);
  }

  // Banner rows 1-2
  values.push(padOrTrimRow(['REKAPITULASI ABSENSI KARYAWAN & TKBM WAREHOUSE - LINC GROUP'], REKAP_WIDTH, ''));
  bgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A'));
  fgs.push(padOrTrimRow([], REKAP_WIDTH, '#FFFFFF'));
  wts.push(padOrTrimRow([], REKAP_WIDTH, 'bold'));
  aligns.push(padOrTrimRow([], REKAP_WIDTH, 'center'));
  fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 12));
  merges.push([1, 1, 1, REKAP_WIDTH]);

  const subtitle = 'Pembaruan Otomatis: ' + timestampWib + ' WIB  |  Shift Tercatat: ' + tkbmDataRows.length + '  |  Total TKBM: ' + grandTkbmTotal + ' orang (WH-A: ' + grandTkbmA + ', WH-CE: ' + grandTkbmCe + ')';
  values.push(padOrTrimRow([subtitle], REKAP_WIDTH, ''));
  bgs.push(padOrTrimRow([], REKAP_WIDTH, '#1E293B'));
  fgs.push(padOrTrimRow([], REKAP_WIDTH, '#CBD5E1'));
  wts.push(padOrTrimRow([], REKAP_WIDTH, 'normal'));
  aligns.push(padOrTrimRow([], REKAP_WIDTH, 'center'));
  fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 9));
  merges.push([2, 1, 1, REKAP_WIDTH]);

  pushBlank();

  // Table 1: Gudang & Grup (10 cols)
  pushSectionBar('1. RINGKASAN KEHADIRAN PER GUDANG & GRUP', 10);
  const t1Start = values.length + 1;
  values.push(padOrTrimRow(['Gudang / Grup', 'Total Jadwal', 'Hadir (H)', 'Telat (T)', 'Izin (I)', 'Sakit (S)', 'Cuti (C)', 'Alpha (A)', '% Kehadiran', 'Total TKBM'], REKAP_WIDTH, ''));
  const t1HdrBg = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
  const t1HdrFg = padOrTrimRow([], REKAP_WIDTH, '#0F172A');
  const t1HdrWt = padOrTrimRow([], REKAP_WIDTH, 'bold');
  const t1HdrAl = padOrTrimRow([], REKAP_WIDTH, 'center');
  for (let c = 0; c < 10; c++) t1HdrBg[c] = '#E2E8F0';
  bgs.push(t1HdrBg); fgs.push(t1HdrFg); wts.push(t1HdrWt); aligns.push(t1HdrAl); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));

  for (let b = 0; b < bucketKeys.length; b++) {
    const label = bucketKeys[b];
    const stObj = bucketAcc[label];
    const tkbmCell = (label === 'WH-A' || label === 'WH-CE') ? stObj.tkbm : '-';
    values.push(padOrTrimRow([label, stObj.total, stObj.H, stObj.T, stObj.I, stObj.S, stObj.C, stObj.A, pctLabel(stObj.H + stObj.T, stObj.total), tkbmCell], REKAP_WIDTH, ''));
    const rBg = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
    const rFg = padOrTrimRow([], REKAP_WIDTH, '#0F172A');
    const rWt = padOrTrimRow([], REKAP_WIDTH, 'normal');
    const rAl = padOrTrimRow([], REKAP_WIDTH, 'center');
    rAl[0] = 'left'; rWt[0] = 'bold';
    const zebra = b % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    for (let c = 0; c < 10; c++) rBg[c] = zebra;
    if (stObj.A > 0) { rBg[7] = '#FEE2E2'; rFg[7] = '#B91C1C'; rWt[7] = 'bold'; }
    bgs.push(rBg); fgs.push(rFg); wts.push(rWt); aligns.push(rAl); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  }
  values.push(padOrTrimRow(['TOTAL KESELURUHAN', sumTotal, sumH, sumT, sumI, sumS, sumC, sumA, pctLabel(sumH + sumT, sumTotal), grandTkbmTotal], REKAP_WIDTH, ''));
  const t1FootBg = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
  for (let c = 0; c < 10; c++) t1FootBg[c] = '#E2E8F0';
  const t1FootAl = padOrTrimRow([], REKAP_WIDTH, 'center'); t1FootAl[0] = 'left';
  bgs.push(t1FootBg); fgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A')); wts.push(padOrTrimRow([], REKAP_WIDTH, 'bold')); aligns.push(t1FootAl); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  borderRanges.push([t1Start, 1, values.length - t1Start + 1, 10]);

  pushBlank();

  // Table 2: Rekap Harian per Shift (14 cols)
  pushSectionBar('2. REKAP HARIAN PER SHIFT (KARYAWAN & TKBM)', 14);
  const t2Start = values.length + 1;
  values.push(['Tanggal', 'Shift', 'Terjadwal', 'Hadir', 'Telat', 'Izin', 'Sakit', 'Cuti', 'Alpha', '% Hadir', 'TKBM WH-A', 'TKBM WH-CE', 'Total TKBM', 'Petugas Input']);
  bgs.push(padOrTrimRow([], REKAP_WIDTH, '#E2E8F0'));
  fgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A'));
  wts.push(padOrTrimRow([], REKAP_WIDTH, 'bold'));
  aligns.push(padOrTrimRow([], REKAP_WIDTH, 'center'));
  fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));

  const allShiftKeysObj = {};
  for (const k in shiftStatsMap) allShiftKeysObj[k] = true;
  for (const k in tkbmByShift) allShiftKeysObj[k] = true;
  const sortedShiftKeys = Object.keys(allShiftKeysObj).sort(function (a, b) {
    const da = a.split('|')[0];
    const db = b.split('|')[0];
    if (da !== db) return da < db ? -1 : 1;
    return shiftRank(a.split('|')[1]) - shiftRank(b.split('|')[1]);
  });

  for (let i = 0; i < sortedShiftKeys.length; i++) {
    const k = sortedShiftKeys[i];
    const sObj = shiftStatsMap[k] || { dateIso: k.split('|')[0], shiftLabel: 'Shift ' + k.split('|')[1], total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0 };
    const tObj = tkbmByShift[k] || { dateIso: sObj.dateIso, shiftLabel: sObj.shiftLabel, whA: 0, whCe: 0, total: 0, officer: '-' };
    const pctNum = sObj.total > 0 ? ((sObj.H + sObj.T) / sObj.total) * 100 : 0;
    values.push([
      sObj.dateIso || tObj.dateIso,
      sObj.shiftLabel || tObj.shiftLabel,
      sObj.total, sObj.H, sObj.T, sObj.I, sObj.S, sObj.C, sObj.A,
      pctLabel(sObj.H + sObj.T, sObj.total),
      tObj.whA, tObj.whCe, tObj.total, tObj.officer
    ]);
    const rBg = padOrTrimRow([], REKAP_WIDTH, i % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
    const rFg = padOrTrimRow([], REKAP_WIDTH, '#0F172A');
    const rWt = padOrTrimRow([], REKAP_WIDTH, 'normal');
    const rAl = ['center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'left'];
    if (sObj.total > 0) {
      if (pctNum >= 95) { rBg[9] = '#DCFCE7'; rFg[9] = '#15803D'; rWt[9] = 'bold'; }
      else if (pctNum >= 85) { rBg[9] = '#FEF3C7'; rFg[9] = '#B45309'; rWt[9] = 'bold'; }
      else { rBg[9] = '#FEE2E2'; rFg[9] = '#B91C1C'; rWt[9] = 'bold'; }
    }
    rBg[12] = '#EEF2FF'; rFg[12] = '#3730A3'; rWt[12] = 'bold';
    bgs.push(rBg); fgs.push(rFg); wts.push(rWt); aligns.push(rAl); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  }
  values.push(['TOTAL / RATA-RATA', sortedShiftKeys.length + ' Shift', sumTotal, sumH, sumT, sumI, sumS, sumC, sumA, pctLabel(sumH + sumT, sumTotal), grandTkbmA, grandTkbmCe, grandTkbmTotal, '-']);
  bgs.push(padOrTrimRow([], REKAP_WIDTH, '#E2E8F0'));
  fgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A'));
  wts.push(padOrTrimRow([], REKAP_WIDTH, 'bold'));
  aligns.push(padOrTrimRow([], REKAP_WIDTH, 'center'));
  fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  borderRanges.push([t2Start, 1, values.length - t2Start + 1, 14]);

  pushBlank();

  // Table 3: Akumulasi per Karyawan (13 cols)
  pushSectionBar('3. REKAP AKUMULASI PER KARYAWAN', 13);
  const t3Start = values.length + 1;
  values.push(padOrTrimRow(['No', 'Nama Karyawan', 'Jabatan', 'Warehouse', 'Grup', 'Total Shift', 'Hadir (H)', 'Telat (T)', 'Izin (I)', 'Sakit (S)', 'Cuti (C)', 'Alpha (A)', '% Kehadiran'], REKAP_WIDTH, ''));
  const t3HdrBg = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
  for (let c = 0; c < 13; c++) t3HdrBg[c] = '#E2E8F0';
  bgs.push(t3HdrBg); fgs.push(padOrTrimRow([], REKAP_WIDTH, '#0F172A')); wts.push(padOrTrimRow([], REKAP_WIDTH, 'bold')); aligns.push(padOrTrimRow([], REKAP_WIDTH, 'center')); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));

  const empList = Object.keys(empAcc).map(function (k) { return empAcc[k]; }).sort(function (a, b) {
    if (a.wh !== b.wh) return a.wh < b.wh ? -1 : 1;
    if (a.grp !== b.grp) return a.grp < b.grp ? -1 : 1;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });
  for (let i = 0; i < empList.length; i++) {
    const e = empList[i];
    values.push(padOrTrimRow([e.no, e.name, e.pos, e.wh, e.grp, e.total, e.H, e.T, e.I, e.S, e.C, e.A, pctLabel(e.H + e.T, e.total)], REKAP_WIDTH, ''));
    const rBg = padOrTrimRow([], REKAP_WIDTH, '#FFFFFF');
    const rFg = padOrTrimRow([], REKAP_WIDTH, '#0F172A');
    const rWt = padOrTrimRow([], REKAP_WIDTH, 'normal');
    const rAl = ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'left'];
    const zebra = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    for (let c = 0; c < 13; c++) rBg[c] = zebra;
    if (e.T > 0) { rBg[7] = '#FEF3C7'; rFg[7] = '#B45309'; rWt[7] = 'bold'; }
    if (e.A > 0) { rBg[11] = '#FEE2E2'; rFg[11] = '#B91C1C'; rWt[11] = 'bold'; }
    bgs.push(rBg); fgs.push(rFg); wts.push(rWt); aligns.push(rAl); fontSizes.push(padOrTrimRow([], REKAP_WIDTH, 10));
  }
  borderRanges.push([t3Start, 1, values.length - t3Start + 1, 13]);

  // Clear old merges and write values safely before formatting
  const prevRows = sh.getLastRow();
  const prevCols = sh.getLastColumn();
  if (typeof sh.getRange === 'function' && prevRows > 0 && prevCols > 0) {
    const prevRng = sh.getRange(1, 1, prevRows, prevCols);
    if (typeof prevRng.breakApart === 'function') prevRng.breakApart();
  }
  writeTableSafely(sh, values);

  const fullRange = sh.getRange(1, 1, values.length, REKAP_WIDTH);
  if (typeof fullRange.setBackgrounds === 'function') fullRange.setBackgrounds(bgs);
  if (typeof fullRange.setFontColors === 'function') fullRange.setFontColors(fgs);
  if (typeof fullRange.setFontWeights === 'function') fullRange.setFontWeights(wts);
  if (typeof fullRange.setHorizontalAlignments === 'function') fullRange.setHorizontalAlignments(aligns);
  if (typeof fullRange.setVerticalAlignment === 'function') fullRange.setVerticalAlignment('middle');
  if (typeof fullRange.setFontFamily === 'function') fullRange.setFontFamily('Arial');
  if (typeof fullRange.setFontSizes === 'function') fullRange.setFontSizes(fontSizes);
  if (typeof sh.setRowHeight === 'function') {
    sh.setRowHeight(1, 36);
    sh.setRowHeight(2, 24);
  }
  for (let m = 0; m < merges.length; m++) {
    const mg = merges[m];
    const mRng = sh.getRange(mg[0], mg[1], mg[2], mg[3]);
    if (typeof mRng.merge === 'function') mRng.merge();
  }
  for (let br = 0; br < borderRanges.length; br++) {
    const bSpec = borderRanges[br];
    const bRng = sh.getRange(bSpec[0], bSpec[1], bSpec[2], bSpec[3]);
    if (typeof bRng.setBorder === 'function') {
      bRng.setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    }
  }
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
      return jsonOut({
        ok: true,
        schemaVersion: 2,
        sheets: [SHEET_EMP, SHEET_TKBM, SHEET_REKAP],
        message: 'Koneksi aktif (3 Sheet Rapih: Absen_Karyawan, Absen_TKBM, Rekap Absensi)'
      });
    }
    if (body.type === 'upsert_shift_attendance') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const wb = prepareWorkbookSheets(ss);
      const shiftKey = String(body.shiftKey || '').trim();
      const timestampWib = String(body.timestampWib || '');

      let incomingEmpRows = [];
      if (body.v2 && Array.isArray(body.v2.empRows)) {
        incomingEmpRows = body.v2.empRows.map(function (r) { return padOrTrimRow(r, 13, ''); });
      } else if (Array.isArray(body.employeeRows)) {
        incomingEmpRows = body.employeeRows.map(function (r) {
          const kat = (r[9] === 'Ya' || r[9] === 'Backup') ? 'Backup' : 'Terjadwal';
          return [
            String(r[0] || shiftKey), formatDateCell(r[2]), String(r[3] || ''), String(r[4] || ''),
            String(r[5] || ''), String(r[6] || ''), String(r[7] || ''), String(r[8] || ''),
            kat, String(r[10] || 'Belum Ditandai'), String(r[11] || ''), String(r[12] || '-'), String(r[1] || timestampWib)
          ];
        });
      }

      let incomingTkbmRow = null;
      if (body.v2 && Array.isArray(body.v2.tkbmRow)) {
        incomingTkbmRow = padOrTrimRow(body.v2.tkbmRow, 10, '');
      } else if (Array.isArray(body.tkbmRow)) {
        incomingTkbmRow = mapLegacyTkbmRowToV2(body.tkbmRow);
      }

      // 1. Update Absen_Karyawan
      const existingEmp = readExistingEmpRows(wb.empSheet);
      const nextEmpData = [];
      for (let i = 0; i < existingEmp.length; i++) {
        if (String(existingEmp[i][0] || '') !== shiftKey) nextEmpData.push(existingEmp[i]);
      }
      for (let i = 0; i < incomingEmpRows.length; i++) nextEmpData.push(incomingEmpRows[i]);
      nextEmpData.sort(function (a, b) {
        if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
        const ra = shiftRank(a[2]);
        const rb = shiftRank(b[2]);
        if (ra !== rb) return ra - rb;
        const na = Number(a[3]) || 999;
        const nb = Number(b[3]) || 999;
        if (na !== nb) return na - nb;
        return String(a[4] || '').localeCompare(String(b[4] || ''));
      });
      const empMatrix = [EMP_HEADERS].concat(nextEmpData);
      writeTableSafely(wb.empSheet, empMatrix);
      styleEmpSheet(wb.empSheet, empMatrix);

      // 2. Update Absen_TKBM (including migrated rows from legacy Rekap_TKBM)
      const existingTkbm = readExistingTkbmRows(wb.tkbmSheet);
      const tkbmMap = {};
      for (let i = 0; i < wb.migratedTkbmRows.length; i++) {
        const mr = wb.migratedTkbmRows[i];
        if (mr && mr[0]) tkbmMap[mr[0]] = mr;
      }
      for (let i = 0; i < existingTkbm.length; i++) {
        const er = existingTkbm[i];
        if (er && er[0]) tkbmMap[er[0]] = er;
      }
      if (incomingTkbmRow && incomingTkbmRow[0]) {
        tkbmMap[incomingTkbmRow[0]] = incomingTkbmRow;
      }
      const nextTkbmData = Object.keys(tkbmMap).map(function (k) { return tkbmMap[k]; }).sort(function (a, b) {
        if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
        return shiftRank(a[2]) - shiftRank(b[2]);
      });
      const tkbmMatrix = [TKBM_HEADERS].concat(nextTkbmData);
      writeTableSafely(wb.tkbmSheet, tkbmMatrix);
      styleTkbmSheet(wb.tkbmSheet, tkbmMatrix);

      // 3. Rebuild executive summary tab Rekap Absensi
      rebuildRekapSheet(wb.rekapSheet, nextEmpData, nextTkbmData, timestampWib);

      return jsonOut({
        ok: true,
        schemaVersion: 2,
        sheets: [SHEET_EMP, SHEET_TKBM, SHEET_REKAP],
        shiftKey: shiftKey,
        employeeCount: incomingEmpRows.length
      });
    }
    if (body.type === 'delete_shift_attendance') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const wb = prepareWorkbookSheets(ss);
      const shiftKey = String(body.shiftKey || '').trim();
      const timestampWib = String(body.timestampWib || '');
      const nextEmpData = readExistingEmpRows(wb.empSheet).filter(function (r) {
        return String(r[0] || '') !== shiftKey;
      });
      const nextTkbmData = readExistingTkbmRows(wb.tkbmSheet).filter(function (r) {
        return String(r[0] || '') !== shiftKey;
      });
      const empMatrix = [EMP_HEADERS].concat(nextEmpData);
      writeTableSafely(wb.empSheet, empMatrix);
      styleEmpSheet(wb.empSheet, empMatrix);

      const tkbmMatrix = [TKBM_HEADERS].concat(nextTkbmData);
      writeTableSafely(wb.tkbmSheet, tkbmMatrix);
      styleTkbmSheet(wb.tkbmSheet, tkbmMatrix);

      rebuildRekapSheet(wb.rekapSheet, nextEmpData, nextTkbmData, timestampWib);
      return jsonOut({ ok: true, deletedShiftKey: shiftKey });
    }
    if (body.type === 'clear_all_sheets') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const wb = prepareWorkbookSheets(ss);
      const monthFilter = String(body.monthKey || '').trim();
      const timestampWib = String(body.timestampWib || '');
      const nextEmpData = monthFilter
        ? readExistingEmpRows(wb.empSheet).filter(function (r) {
            return String(r[1] || '').slice(0, 7) !== monthFilter;
          })
        : [];
      const nextTkbmData = monthFilter
        ? readExistingTkbmRows(wb.tkbmSheet).filter(function (r) {
            return String(r[1] || '').slice(0, 7) !== monthFilter;
          })
        : [];
      const empMatrix = [EMP_HEADERS].concat(nextEmpData);
      writeTableSafely(wb.empSheet, empMatrix);
      styleEmpSheet(wb.empSheet, empMatrix);

      const tkbmMatrix = [TKBM_HEADERS].concat(nextTkbmData);
      writeTableSafely(wb.tkbmSheet, tkbmMatrix);
      styleTkbmSheet(wb.tkbmSheet, tkbmMatrix);

      rebuildRekapSheet(wb.rekapSheet, nextEmpData, nextTkbmData, timestampWib);
      return jsonOut({
        ok: true,
        cleared: true,
        message: monthFilter ? ('Data bulan ' + monthFilter + ' dibersihkan dari 3 sheet') : 'Seluruh data testing dibersihkan dari 3 sheet'
      });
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
    'ID Shift',
    'Tanggal',
    'Shift',
    'No',
    'Nama Karyawan',
    'Jabatan',
    'Warehouse',
    'Grup',
    'Kategori',
    'Status',
    'Keterangan',
    'Petugas Input',
    'Update WIB',
  ];
  const tkbmHeaders = [
    'ID Shift',
    'Tanggal',
    'Shift',
    'TKBM WH-A',
    'TKBM WH-CE',
    'Total TKBM',
    'Catatan TKBM',
    'Petugas Input',
    'Revisi',
    'Update WIB',
  ];

  const sorted = [...records].sort((a, b) => a.recordKey.localeCompare(b.recordKey));
  const empRows: Array<Array<string | number>> = [empHeaders];
  const tkbmRows: Array<Array<string | number>> = [tkbmHeaders];

  const bucketKeys = ['WH-A', 'WH-CE', 'Group A', 'Group B', 'Group C', 'Group D', 'NON SHIFT'];
  const bucketAcc = new Map<string, { total: number; H: number; T: number; I: number; S: number; C: number; A: number; tkbm: number }>();
  for (const k of bucketKeys) {
    bucketAcc.set(k, { total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0, tkbm: 0 });
  }
  const empAcc = new Map<string, { no: string; name: string; pos: string; wh: string; grp: string; total: number; H: number; T: number; I: number; S: number; C: number; A: number }>();
  const shiftSummaryRows: Array<Array<string | number>> = [];
  const auditRows: Array<Array<string | number>> = [];

  let grandTotal = 0;
  let grandH = 0;
  let grandT = 0;
  let grandI = 0;
  let grandS = 0;
  let grandC = 0;
  let grandA = 0;
  let grandTkbmA = 0;
  let grandTkbmCe = 0;
  let grandTkbmTotal = 0;

  const pct = (present: number, total: number): string =>
    total > 0 ? `${((present / total) * 100).toFixed(1)}%` : '0.0%';

  for (const rec of sorted) {
    const sum = computeAttendanceSummary(rec.entries);
    const shiftLabel = getAttendanceShiftShortLabel(rec.shiftCode);
    const split = resolveRecordTkbmAreaSplit(rec);
    const revLabel = `Rev #${rec.revision || 1}`;
    const officer = rec.updatedBy || rec.submittedBy || '-';

    tkbmRows.push([
      rec.recordKey,
      rec.dateIso,
      shiftLabel,
      split.tkbmWhA,
      split.tkbmWhCe,
      split.tkbmCount,
      formatCombinedTkbmNote(rec),
      officer,
      revLabel,
      rec.updatedAt,
    ]);

    grandTotal += sum.total;
    grandH += sum.H;
    grandT += sum.T;
    grandI += sum.I;
    grandS += sum.S;
    grandC += sum.C;
    grandA += sum.A;
    grandTkbmA += split.tkbmWhA;
    grandTkbmCe += split.tkbmWhCe;
    grandTkbmTotal += split.tkbmCount;

    bucketAcc.get('WH-A')!.tkbm += split.tkbmWhA;
    bucketAcc.get('WH-CE')!.tkbm += split.tkbmWhCe;

    shiftSummaryRows.push([
      rec.dateIso,
      shiftLabel,
      sum.total,
      sum.H,
      sum.T,
      sum.I,
      sum.S,
      sum.C,
      sum.A,
      pct(sum.H + sum.T, sum.total),
      split.tkbmWhA,
      split.tkbmWhCe,
      split.tkbmCount,
      officer,
    ]);

    for (const entry of rec.entries) {
      const statusLabel = getAttendanceStatusMeta(entry.status)?.label || 'Belum Ditandai';
      empRows.push([
        rec.recordKey,
        rec.dateIso,
        shiftLabel,
        entry.no,
        entry.name,
        entry.position,
        entry.warehouse,
        entry.group,
        entry.isBackup ? 'Backup' : 'Terjadwal',
        statusLabel,
        entry.note,
        officer,
        rec.updatedAt,
      ]);

      const eKey = `${entry.name}|${entry.warehouse}`;
      const existingEmp = empAcc.get(eKey) || {
        no: entry.no,
        name: entry.name,
        pos: entry.position,
        wh: entry.warehouse,
        grp: entry.group,
        total: 0,
        H: 0,
        T: 0,
        I: 0,
        S: 0,
        C: 0,
        A: 0,
      };
      existingEmp.total += 1;

      const targets = [];
      if (bucketAcc.has(entry.warehouse)) targets.push(bucketAcc.get(entry.warehouse)!);
      const grpBucket = bucketAcc.has(entry.group) ? bucketAcc.get(entry.group)! : bucketAcc.get('NON SHIFT')!;
      targets.push(grpBucket);
      for (const tb of targets) tb.total += 1;

      if (entry.status === 'H') { existingEmp.H += 1; for (const tb of targets) tb.H += 1; }
      else if (entry.status === 'T') { existingEmp.T += 1; for (const tb of targets) tb.T += 1; }
      else if (entry.status === 'I') { existingEmp.I += 1; for (const tb of targets) tb.I += 1; }
      else if (entry.status === 'S') { existingEmp.S += 1; for (const tb of targets) tb.S += 1; }
      else if (entry.status === 'C') { existingEmp.C += 1; for (const tb of targets) tb.C += 1; }
      else if (entry.status === 'A') { existingEmp.A += 1; for (const tb of targets) tb.A += 1; }

      empAcc.set(eKey, existingEmp);
    }

    if (Array.isArray(rec.auditLog)) {
      for (const item of rec.auditLog) {
        auditRows.push([
          rec.recordKey,
          rec.dateIso,
          shiftLabel,
          `Rev #${item.revision}`,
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

  const rekapRows: Array<Array<string | number>> = [];
  const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = [];

  rekapRows.push(['REKAPITULASI ABSENSI KARYAWAN & TKBM WAREHOUSE - LINC GROUP']);
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 13 } });
  rekapRows.push([
    `Shift Tercatat: ${sorted.length}  |  Total TKBM: ${grandTkbmTotal} orang (WH-A: ${grandTkbmA}, WH-CE: ${grandTkbmCe})`,
  ]);
  merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 13 } });
  rekapRows.push([]);

  // Table 1: Gudang & Grup
  merges.push({ s: { r: rekapRows.length, c: 0 }, e: { r: rekapRows.length, c: 9 } });
  rekapRows.push(['1. RINGKASAN KEHADIRAN PER GUDANG & GRUP']);
  rekapRows.push([
    'Gudang / Grup', 'Total Jadwal', 'Hadir (H)', 'Telat (T)', 'Izin (I)', 'Sakit (S)', 'Cuti (C)', 'Alpha (A)', '% Kehadiran', 'Total TKBM',
  ]);
  for (const label of bucketKeys) {
    const b = bucketAcc.get(label)!;
    rekapRows.push([
      label, b.total, b.H, b.T, b.I, b.S, b.C, b.A, pct(b.H + b.T, b.total), label === 'WH-A' || label === 'WH-CE' ? b.tkbm : '-',
    ]);
  }
  rekapRows.push(['TOTAL KESELURUHAN', grandTotal, grandH, grandT, grandI, grandS, grandC, grandA, pct(grandH + grandT, grandTotal), grandTkbmTotal]);
  rekapRows.push([]);

  // Table 2: Rekap Harian per Shift
  merges.push({ s: { r: rekapRows.length, c: 0 }, e: { r: rekapRows.length, c: 13 } });
  rekapRows.push(['2. REKAP HARIAN PER SHIFT (KARYAWAN & TKBM)']);
  rekapRows.push([
    'Tanggal', 'Shift', 'Terjadwal', 'Hadir', 'Telat', 'Izin', 'Sakit', 'Cuti', 'Alpha', '% Hadir', 'TKBM WH-A', 'TKBM WH-CE', 'Total TKBM', 'Petugas Input',
  ]);
  for (const sr of shiftSummaryRows) rekapRows.push(sr);
  rekapRows.push([
    'TOTAL / RATA-RATA', `${sorted.length} Shift`, grandTotal, grandH, grandT, grandI, grandS, grandC, grandA, pct(grandH + grandT, grandTotal), grandTkbmA, grandTkbmCe, grandTkbmTotal, '-',
  ]);
  rekapRows.push([]);

  // Table 3: Akumulasi per Karyawan
  merges.push({ s: { r: rekapRows.length, c: 0 }, e: { r: rekapRows.length, c: 12 } });
  rekapRows.push(['3. REKAP AKUMULASI PER KARYAWAN']);
  rekapRows.push([
    'No', 'Nama Karyawan', 'Jabatan', 'Warehouse', 'Grup', 'Total Shift', 'Hadir (H)', 'Telat (T)', 'Izin (I)', 'Sakit (S)', 'Cuti (C)', 'Alpha (A)', '% Kehadiran',
  ]);
  const sortedEmps = Array.from(empAcc.values()).sort((a, b) =>
    a.wh.localeCompare(b.wh) || a.grp.localeCompare(b.grp) || a.name.localeCompare(b.name, 'id')
  );
  for (const e of sortedEmps) {
    rekapRows.push([e.no, e.name, e.pos, e.wh, e.grp, e.total, e.H, e.T, e.I, e.S, e.C, e.A, pct(e.H + e.T, e.total)]);
  }

  if (auditRows.length > 0) {
    rekapRows.push([]);
    merges.push({ s: { r: rekapRows.length, c: 0 }, e: { r: rekapRows.length, c: 7 } });
    rekapRows.push(['4. RIWAYAT LOG AUDIT']);
    rekapRows.push(['ID Shift', 'Tanggal', 'Shift', 'Revisi', 'Aksi', 'Petugas', 'Waktu WIB', 'Ringkasan Perubahan']);
    for (const ar of auditRows) rekapRows.push(ar);
  }

  const wb = XLSX.utils.book_new();
  const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
  wsEmp['!cols'] = [
    { wch: 15 }, { wch: 12 }, { wch: 11 }, { wch: 6 }, { wch: 24 }, { wch: 15 },
    { wch: 11 }, { wch: 12 }, { wch: 11 }, { wch: 14 }, { wch: 26 }, { wch: 20 }, { wch: 20 },
  ];
  wsEmp['!autofilter'] = { ref: `A1:M${empRows.length}` };

  const wsTkbm = XLSX.utils.aoa_to_sheet(tkbmRows);
  wsTkbm['!cols'] = [
    { wch: 15 }, { wch: 12 }, { wch: 11 }, { wch: 12 }, { wch: 12 },
    { wch: 12 }, { wch: 30 }, { wch: 20 }, { wch: 9 }, { wch: 20 },
  ];
  wsTkbm['!autofilter'] = { ref: `A1:J${tkbmRows.length}` };

  const wsRekap = XLSX.utils.aoa_to_sheet(rekapRows);
  wsRekap['!merges'] = merges;
  wsRekap['!cols'] = [
    { wch: 18 }, { wch: 24 }, { wch: 14 }, { wch: 11 }, { wch: 11 }, { wch: 10 }, { wch: 10 },
    { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(wb, wsEmp, 'Absen_Karyawan');
  XLSX.utils.book_append_sheet(wb, wsTkbm, 'Absen_TKBM');
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Absensi');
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
      role: parsed.role === 'master' ? 'master' : 'spv',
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
  username?: string;
  officerName?: string;
}): Promise<{
  ok: boolean;
  session?: AttendanceSession;
  appStatus?: AttendanceAppStatus;
  sheetsConnected?: boolean;
  error?: string;
}> {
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
      role?: AttendanceRole;
      appStatus?: AttendanceAppStatus;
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
        officerName: data.officerName || params.officerName || params.username || '',
        role: data.role === 'master' ? 'master' : 'spv',
      },
      appStatus: data.appStatus === 'live' ? 'live' : 'testing',
      sheetsConnected: Boolean(data.sheetsConnected),
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mengaktifkan password Absen.' };
  }
}

export async function loginAttendanceSession(params: {
  password: string;
  username?: string;
  officerName?: string;
}): Promise<{
  ok: boolean;
  session?: AttendanceSession;
  appStatus?: AttendanceAppStatus;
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
      role?: AttendanceRole;
      appStatus?: AttendanceAppStatus;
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
        officerName: data.officerName || params.officerName || params.username || '',
        role: data.role === 'master' ? 'master' : 'spv',
      },
      appStatus: data.appStatus === 'live' ? 'live' : 'testing',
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
  role?: AttendanceRole;
  appStatus?: AttendanceAppStatus;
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
      role?: AttendanceRole;
      appStatus?: AttendanceAppStatus;
      expiresAt?: string;
      sheetsConnected?: boolean;
      sheetsUrlPreview?: string;
    }>(res);
    return {
      valid: Boolean(data?.valid),
      officerName: data?.officerName,
      role: data?.role === 'master' ? 'master' : 'spv',
      appStatus: data?.appStatus === 'live' ? 'live' : 'testing',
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
  role?: AttendanceRole;
  appStatus: AttendanceAppStatus;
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
      return {
        ok: false,
        unauthorized: true,
        records: [],
        appStatus: 'testing',
        sheetsConnected: false,
        autoLockHours: 24,
      };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      records?: ShiftAttendanceRecord[];
      role?: AttendanceRole;
      appStatus?: AttendanceAppStatus;
      sheetsConnected?: boolean;
      autoLockHours?: number;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        records: [],
        appStatus: 'testing',
        sheetsConnected: false,
        autoLockHours: 24,
        error: data?.error || `Gagal memuat data absensi (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      records: Array.isArray(data.records) ? data.records : [],
      role: data.role === 'master' ? 'master' : 'spv',
      appStatus: data.appStatus === 'live' ? 'live' : 'testing',
      sheetsConnected: Boolean(data.sheetsConnected),
      autoLockHours: typeof data.autoLockHours === 'number' ? data.autoLockHours : 24,
    };
  } catch {
    return {
      ok: false,
      records: [],
      appStatus: 'testing',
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
    tkbmNoteWhA?: string;
    tkbmNoteWhCe?: string;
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

export async function deleteShiftAttendanceApi(
  token: string,
  recordKey: string,
  deleteFromSheets = true
): Promise<{ ok: boolean; unauthorized?: boolean; forbidden?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ recordKey, deleteFromSheets }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (res.status === 403) {
      return { ok: false, forbidden: true, error: data?.error || 'Akses ditolak.' };
    }
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal menghapus shift (HTTP ${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menghapus data shift.' };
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
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  message?: string;
  schemaVersion?: number;
  sheets?: string[];
  error?: string;
}> {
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
    const data = await parseJsonSafe<{
      ok?: boolean;
      message?: string;
      schemaVersion?: number;
      sheets?: string[];
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Tes koneksi Google Sheets gagal.' };
    }
    return {
      ok: true,
      message: data.message || 'Koneksi Google Sheets aktif.',
      schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 1,
      sheets: Array.isArray(data.sheets) ? data.sheets : [],
    };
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
      role?: AttendanceRole;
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
        role: data.role === 'master' ? 'master' : 'spv',
      },
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat memperbarui password.' };
  }
}

export async function setSpvPasswordByMasterApi(
  token: string,
  params: { newPassword: string; confirmPassword: string }
): Promise<{ ok: boolean; unauthorized?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'set-spv-password', ...params }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal mengatur password SPV (HTTP ${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menyimpan password SPV.' };
  }
}

export async function setAttendanceAppStatusApi(
  token: string,
  appStatus: AttendanceAppStatus
): Promise<{ ok: boolean; unauthorized?: boolean; appStatus?: AttendanceAppStatus; error?: string }> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'set-app-status', appStatus }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{ ok?: boolean; appStatus?: AttendanceAppStatus; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal mengubah status aplikasi (HTTP ${res.status}).` };
    }
    return { ok: true, appStatus: data.appStatus === 'live' ? 'live' : 'testing' };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat mengubah status aplikasi.' };
  }
}

export async function clearAttendanceTestingDataApi(
  token: string,
  params: { scope: 'month' | 'all'; monthKey?: string; clearGoogleSheets?: boolean }
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  deletedMonths?: number;
  sheetsClear?: { ok: boolean; status: string; message?: string; error?: string };
  error?: string;
}> {
  try {
    const res = await fetch('/api/wh-attendance-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'clear-testing-data', ...params }),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    const data = await parseJsonSafe<{
      ok?: boolean;
      deletedMonths?: number;
      sheetsClear?: { ok: boolean; status: string; message?: string; error?: string };
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `Gagal menghapus data testing (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      deletedMonths: data.deletedMonths,
      sheetsClear: data.sheetsClear,
    };
  } catch {
    return { ok: false, error: 'Koneksi gagal saat menghapus data testing & Google Sheets.' };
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


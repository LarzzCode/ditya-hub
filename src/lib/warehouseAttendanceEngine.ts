import type { PersonSchedule, ScheduleDataset } from './shiftEngine';

export type AttendanceStatusCode = 'H' | 'T' | 'I' | 'S' | 'C' | 'A' | '';
export type AttendanceShiftBucket = '1' | '2' | '3' | 'NON';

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
  tkbmNote: string;
  entries: AttendanceEntry[];
  summary: AttendanceSummary;
  updatedAt: string;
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
  updatedAt: string;
}

export interface AttendanceSyncResult {
  status: 'unconfigured' | 'synced' | 'failed';
  syncedAt: string;
  error: string;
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

export function buildAttendanceWhatsappReport(record: ShiftAttendanceRecord): string {
  const summary = computeAttendanceSummary(record.entries);
  const lines: string[] = [
    '*LAPORAN ABSENSI SHIFT WH LINC GROUP*',
    `Tanggal: ${record.dateIso}`,
    `Shift: ${getAttendanceShiftLabel(record.shiftCode)}`,
    `Pengisi: ${record.submittedBy || '-'}`,
    '',
    '*Ringkasan Karyawan:*',
    `Total Terjadwal/Backup: ${summary.total} org`,
    `Hadir: ${summary.H} | Telat: ${summary.T} | Izin: ${summary.I} | Sakit: ${summary.S} | Cuti: ${summary.C} | Alpha: ${summary.A}`,
  ];

  if (summary.unmarked > 0) {
    lines.push(`Belum Ditandai: ${summary.unmarked} org`);
  }

  lines.push('');
  lines.push(`*TKBM (Tenaga Kerja Bongkar Muat):* ${record.tkbmCount} orang`);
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
  sh.clearContents();
  if (kept.length > 0) {
    sh.getRange(1, 1, kept.length, kept[0].length).setValues(kept);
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
        'Catatan_TKBM', 'Total_Karyawan', 'Hadir', 'Telat', 'Izin', 'Sakit', 'Cuti', 'Alpha', 'Pengisi'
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
  ];

  const sorted = [...records].sort((a, b) => a.recordKey.localeCompare(b.recordKey));
  const empRows: Array<Array<string | number>> = [empHeaders];
  const tkbmRows: Array<Array<string | number>> = [tkbmHeaders];

  for (const rec of sorted) {
    const sum = computeAttendanceSummary(rec.entries);
    const shiftLabel = getAttendanceShiftShortLabel(rec.shiftCode);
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
  }

  const wb = XLSX.utils.book_new();
  const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
  const wsTkbm = XLSX.utils.aoa_to_sheet(tkbmRows);
  XLSX.utils.book_append_sheet(wb, wsEmp, 'Absen_Karyawan');
  XLSX.utils.book_append_sheet(wb, wsTkbm, 'Rekap_TKBM');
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
  error?: string;
}> {
  try {
    const res = await fetch(`/api/wh-attendance?month=${encodeURIComponent(monthKey)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      return { ok: false, unauthorized: true, records: [], sheetsConnected: false };
    }
    const data = await parseJsonSafe<{
      ok?: boolean;
      records?: ShiftAttendanceRecord[];
      sheetsConnected?: boolean;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        records: [],
        sheetsConnected: false,
        error: data?.error || `Gagal memuat data absensi (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      records: Array.isArray(data.records) ? data.records : [],
      sheetsConnected: Boolean(data.sheetsConnected),
    };
  } catch {
    return { ok: false, records: [], sheetsConnected: false, error: 'Koneksi gagal memuat data absensi.' };
  }
}

export async function saveShiftAttendanceApi(
  token: string,
  payload: {
    dateIso: string;
    shiftCode: AttendanceShiftBucket;
    submittedBy: string;
    tkbmCount: number;
    tkbmNote: string;
    entries: AttendanceEntry[];
  }
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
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
      record?: ShiftAttendanceRecord;
      sync?: AttendanceSyncResult;
      skippedKvWrite?: boolean;
      error?: string;
    }>(res);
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

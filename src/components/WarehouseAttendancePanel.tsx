import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  formatDateIdLong,
  formatDateIdShort,
  getShiftMeta,
  type ScheduleDataset,
  type ShiftCode,
} from '../lib/shiftEngine';
import { parseDelimitedSchedule, parseUploadedScheduleFile } from '../lib/scheduleParser';
import {
  ATTENDANCE_STATUS_LIST,
  applyQuickPatchesToDataset,
  buildAttendanceWhatsappReport,
  buildGoogleAppsScriptCode,
  buildInitialAttendanceDraft,
  buildShiftSwapPatches,
  changeAttendancePasswordApi,
  clearAttendanceTestingDataApi,
  computeAttendanceSummary,
  computeMonthlyAttendanceAnalytics,
  deleteShiftAttendanceApi,
  exportAttendanceToXlsx,
  fetchAttendanceAuthStatus,
  fetchAttendanceConfig,
  fetchAttendanceMonth,
  formatCombinedTkbmNote,
  getAttendanceShiftLabel,
  getAttendanceShiftShortLabel,
  getBackupCandidatePeople,
  getSpvLeaderOptions,
  isShiftRecordLocked,
  loadStoredAttendanceSession,
  loginAttendanceSession,
  publishScheduleFromSpvApi,
  resetScheduleFromSpvApi,
  resolveRecordTkbmAreaSplit,
  resyncAttendanceSheetsApi,
  saveShiftAttendanceApi,
  saveStoredAttendanceSession,
  setAttendanceAppStatusApi,
  setSpvPasswordByMasterApi,
  setupAttendancePassword,
  testAttendanceSheetsConnection,
  updateAttendancePolicyApi,
  updateAttendanceSheetsConfig,
  verifyAttendanceToken,
  type AttendanceAppStatus,
  type AttendanceAuthStatus,
  type AttendanceConfigInfo,
  type AttendanceEntry,
  type AttendanceSession,
  type AttendanceShiftBucket,
  type AttendanceStatusCode,
  type ShiftAttendanceRecord,
  type ShiftQuickPatch,
} from '../lib/warehouseAttendanceEngine';

type AreaViewFilter = 'ALL' | 'WH-A' | 'WH-CE' | 'LEAD';
type AbsenSubView = 'input' | 'rekap' | 'jadwal';
type PatchMode = 'single' | 'swap';

const QUICK_SHIFT_OPTIONS: ShiftCode[] = ['1', '2', '3', 'OFF', 'NON', '5JK', 'MID', 'BACKUP'];

const AUTO_LOCK_POLICY_OPTIONS: Array<{ hours: number; label: string }> = [
  { hours: 12, label: '12 Jam setelah input awal' },
  { hours: 24, label: '24 Jam setelah input awal (Rekomendasi)' },
  { hours: 48, label: '48 Jam (2 Hari) setelah input awal' },
  { hours: 72, label: '72 Jam (3 Hari) setelah input awal' },
  { hours: 0, label: 'Nonaktif (Hanya Kunci Final Manual)' },
];

interface WarehouseAttendancePanelProps {
  dataset: ScheduleDataset;
  defaultDateIso: string;
  defaultShiftBucket: AttendanceShiftBucket;
  isCustomCloudSchedule?: boolean;
  cloudScheduleUpdatedAt?: string;
  onScheduleDatasetChange?: (nextDataset: ScheduleDataset | null, updatedAt: string) => void;
  onUnlockChange: (unlocked: boolean) => void;
  onToast: (message: string) => void;
  onTaptic: (kind: 'tap' | 'toggle' | 'success') => void;
}

function clampCount(val: number): number {
  return Math.max(0, Math.min(999, Math.round(Number(val) || 0)));
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const parts = monthKey.split('-').map(Number);
  const y = parts[0] || 2027;
  const m = parts[1] || 1;
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function normalizeDraftSnapshot(
  dateIso: string,
  shiftCode: AttendanceShiftBucket,
  submittedBy: string,
  tkbmCount: number,
  tkbmWhA: number,
  tkbmWhCe: number,
  tkbmNoteWhA: string,
  tkbmNoteWhCe: string,
  tkbmNote: string,
  manualLocked: boolean,
  entries: AttendanceEntry[]
): string {
  return JSON.stringify({
    dateIso,
    shiftCode,
    submittedBy: submittedBy.trim(),
    tkbmCount: clampCount(tkbmCount),
    tkbmWhA: clampCount(tkbmWhA),
    tkbmWhCe: clampCount(tkbmWhCe),
    tkbmNoteWhA: tkbmNoteWhA.trim(),
    tkbmNoteWhCe: tkbmNoteWhCe.trim(),
    tkbmNote: tkbmNote.trim(),
    manualLocked: Boolean(manualLocked),
    entries: entries.map((e) => ({
      personId: e.personId,
      status: e.status,
      note: e.note.trim(),
      isBackup: e.isBackup,
    })),
  });
}

function statusBtnToneClass(code: Exclude<AttendanceStatusCode, ''>): string {
  if (code === 'H') return 'is-h';
  if (code === 'T') return 'is-t';
  if (code === 'I') return 'is-i';
  if (code === 'S') return 'is-s';
  if (code === 'C') return 'is-c';
  return 'is-a';
}

function formatAuditActionLabel(action: 'created' | 'updated' | 'unlocked_edit'): string {
  if (action === 'created') return 'Input Awal';
  if (action === 'unlocked_edit') return 'Edit Terkunci';
  return 'Pembaruan';
}

function formatAuditActionBadgeClass(action: 'created' | 'updated' | 'unlocked_edit'): string {
  if (action === 'created') return 'badge-cobalt';
  if (action === 'unlocked_edit') return 'badge-amber';
  return 'badge-neutral';
}

function formatUpdatedAtShort(iso: string): string {
  if (!iso) return '-';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(parsed)) + ' WIB';
  } catch {
    return iso;
  }
}

export const WarehouseAttendancePanel: React.FC<WarehouseAttendancePanelProps> = ({
  dataset,
  defaultDateIso,
  defaultShiftBucket,
  isCustomCloudSchedule = false,
  cloudScheduleUpdatedAt = '',
  onScheduleDatasetChange,
  onUnlockChange,
  onToast,
  onTaptic,
}) => {
  const [authStatus, setAuthStatus] = useState<AttendanceAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<AttendanceSession | null>(null);

  // Unlock / Setup form state
  const [authMode, setAuthMode] = useState<'login' | 'setup'>('login');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [officerInput, setOfficerInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Phase 2 sub-view navigation
  const [absenView, setAbsenView] = useState<AbsenSubView>('input');

  // Attendance workspace state
  const [attDate, setAttDate] = useState<string>(defaultDateIso);
  const [attShift, setAttShift] = useState<AttendanceShiftBucket>(defaultShiftBucket);
  const [submittedBy, setSubmittedBy] = useState<string>('');
  const [areaFilter, setAreaFilter] = useState<AreaViewFilter>('ALL');
  const [empSearch, setEmpSearch] = useState('');
  const [showBackupPicker, setShowBackupPicker] = useState(false);
  const [backupQuery, setBackupQuery] = useState('');

  const [monthRecords, setMonthRecords] = useState<ShiftAttendanceRecord[]>([]);
  const [monthLoading, setMonthLoading] = useState(false);
  const [appStatus, setAppStatus] = useState<AttendanceAppStatus>('testing');
  const [sheetsConnected, setSheetsConnected] = useState(false);
  const [autoLockHours, setAutoLockHours] = useState<number>(24);
  const [saving, setSaving] = useState(false);
  const [resyncingKey, setResyncingKey] = useState('');
  const [resyncingAll, setResyncingAll] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('');
  const [deletingKey, setDeletingKey] = useState('');
  const [exporting, setExporting] = useState(false);

  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [tkbmWhA, setTkbmWhA] = useState<number>(0);
  const [tkbmWhCe, setTkbmWhCe] = useState<number>(0);
  const [legacyUnassignedTkbm, setLegacyUnassignedTkbm] = useState<number>(0);
  const [tkbmNoteWhA, setTkbmNoteWhA] = useState<string>('');
  const [tkbmNoteWhCe, setTkbmNoteWhCe] = useState<string>('');
  const [tkbmNote, setTkbmNote] = useState<string>('');
  const [manualLocked, setManualLocked] = useState<boolean>(true);
  const [baselineSnap, setBaselineSnap] = useState<string>('');
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});

  // Lock override state
  const [unlockedForEditKey, setUnlockedForEditKey] = useState<string>('');
  const [showUnlockPrompt, setShowUnlockPrompt] = useState<boolean>(false);
  const [unlockOverridePwd, setUnlockOverridePwd] = useState<string>('');
  const [unlockErr, setUnlockErr] = useState<string>('');

  // Rekap Visual state
  const [selectedTrendDate, setSelectedTrendDate] = useState<string>('');

  // Kelola Jadwal SPV state
  const [patchMode, setPatchMode] = useState<PatchMode>('single');
  const [patchPersonQuery, setPatchPersonQuery] = useState<string>('');
  const [patchPersonId, setPatchPersonId] = useState<string>(() => dataset.people[0]?.id || '');
  const [patchStartDate, setPatchStartDate] = useState<string>(defaultDateIso);
  const [patchEndDate, setPatchEndDate] = useState<string>(defaultDateIso);
  const [patchShiftCode, setPatchShiftCode] = useState<ShiftCode>('1');
  const [swapPersonAId, setSwapPersonAId] = useState<string>(() => dataset.people[0]?.id || '');
  const [swapPersonBId, setSwapPersonBId] = useState<string>(() => dataset.people[1]?.id || dataset.people[0]?.id || '');
  const [swapDateIso, setSwapDateIso] = useState<string>(defaultDateIso);
  const [queuedPatches, setQueuedPatches] = useState<ShiftQuickPatch[]>([]);
  const [publishingPatches, setPublishingPatches] = useState<boolean>(false);

  const [uploadLabelDraft, setUploadLabelDraft] = useState<string>(dataset.label);
  const [pasteTextDraft, setPasteTextDraft] = useState<string>('');
  const [parsedImportDataset, setParsedImportDataset] = useState<ScheduleDataset | null>(null);
  const [importParseErr, setImportParseErr] = useState<string>('');
  const [importBusy, setImportBusy] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);

  // Settings / Master Admin modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [configInfo, setConfigInfo] = useState<AttendanceConfigInfo | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [sheetsUrlDraft, setSheetsUrlDraft] = useState('');
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const [sheetsMsg, setSheetsMsg] = useState('');
  const [sheetsErr, setSheetsErr] = useState('');
  const [showScriptGuide, setShowScriptGuide] = useState(false);

  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusErr, setStatusErr] = useState('');
  const [confirmClearScope, setConfirmClearScope] = useState<'' | 'month' | 'all'>('');
  const [clearBusy, setClearBusy] = useState(false);
  const [clearMsg, setClearMsg] = useState('');
  const [clearErr, setClearErr] = useState('');

  const [policyHoursDraft, setPolicyHoursDraft] = useState<number>(24);
  const [policyBusy, setPolicyBusy] = useState<boolean>(false);
  const [policyMsg, setPolicyMsg] = useState<string>('');
  const [policyErr, setPolicyErr] = useState<string>('');

  const [currPwdDraft, setCurrPwdDraft] = useState('');
  const [newPwdDraft, setNewPwdDraft] = useState('');
  const [confPwdDraft, setConfPwdDraft] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const isMaster = session?.role === 'master';
  const monthKey = attDate.slice(0, 7);
  const activeRecordKey = `${attDate}|${attShift}`;
  const effectiveTkbmTotal = tkbmWhA + tkbmWhCe > 0 ? tkbmWhA + tkbmWhCe : legacyUnassignedTkbm;

  const savedRecord = useMemo(
    () => monthRecords.find((r) => r.recordKey === activeRecordKey) || null,
    [monthRecords, activeRecordKey]
  );

  const lockInfo = useMemo(
    () => isShiftRecordLocked(savedRecord, autoLockHours),
    [savedRecord, autoLockHours]
  );
  const isFormLocked = lockInfo.locked && !isMaster && unlockedForEditKey !== activeRecordKey;

  const spvLeaderOptions = useMemo(
    () => getSpvLeaderOptions(dataset, attDate, attShift),
    [dataset, attDate, attShift]
  );

  const loginLeadOptions = useMemo(
    () => getSpvLeaderOptions(dataset, defaultDateIso, defaultShiftBucket),
    [dataset, defaultDateIso, defaultShiftBucket]
  );

  const analytics = useMemo(
    () => computeMonthlyAttendanceAnalytics(monthRecords, dataset, monthKey),
    [monthRecords, dataset, monthKey]
  );

  const activeTrendPoint = useMemo(() => {
    if (analytics.dailyTkbmSeries.length === 0) return null;
    const found = analytics.dailyTkbmSeries.find((pt) => pt.dateIso === selectedTrendDate);
    if (found) return found;
    if (analytics.peakTkbmDay) {
      const peak = analytics.dailyTkbmSeries.find((pt) => pt.dateIso === analytics.peakTkbmDay?.dateIso);
      if (peak) return peak;
    }
    return analytics.dailyTkbmSeries[analytics.dailyTkbmSeries.length - 1];
  }, [analytics.dailyTkbmSeries, analytics.peakTkbmDay, selectedTrendDate]);

  const maxDailyTkbm = useMemo(() => {
    let maxVal = 1;
    for (const pt of analytics.dailyTkbmSeries) {
      if (pt.totalTkbm > maxVal) maxVal = pt.totalTkbm;
    }
    return maxVal;
  }, [analytics.dailyTkbmSeries]);

  const filteredSchedulePeople = useMemo(() => {
    const q = patchPersonQuery.trim().toLowerCase();
    if (!q) return dataset.people;
    return dataset.people.filter((p) =>
      `${p.name} ${p.position} ${p.group} ${p.warehouse}`.toLowerCase().includes(q)
    );
  }, [dataset.people, patchPersonQuery]);

  // Keep schedule patch selections aligned when dataset changes
  useEffect(() => {
    if (dataset.people.length === 0) return;
    if (!dataset.people.some((p) => p.id === patchPersonId)) {
      setPatchPersonId(dataset.people[0].id);
    }
    if (!dataset.people.some((p) => p.id === swapPersonAId)) {
      setSwapPersonAId(dataset.people[0].id);
    }
    if (!dataset.people.some((p) => p.id === swapPersonBId)) {
      setSwapPersonBId(dataset.people[1]?.id || dataset.people[0].id);
    }
  }, [dataset.people, patchPersonId, swapPersonAId, swapPersonBId]);

  useEffect(() => {
    if (dataset.dates.length === 0) return;
    if (!dataset.dates.includes(patchStartDate)) {
      setPatchStartDate(dataset.dates.includes(attDate) ? attDate : dataset.dates[0]);
    }
    if (!dataset.dates.includes(patchEndDate)) {
      setPatchEndDate(dataset.dates.includes(attDate) ? attDate : dataset.dates[0]);
    }
    if (!dataset.dates.includes(swapDateIso)) {
      setSwapDateIso(dataset.dates.includes(attDate) ? attDate : dataset.dates[0]);
    }
  }, [dataset.dates, attDate, patchStartDate, patchEndDate, swapDateIso]);

  useEffect(() => {
    setUploadLabelDraft(dataset.label);
  }, [dataset.label]);

  // Reset inline unlock prompt when switching shift/date record
  useEffect(() => {
    setShowUnlockPrompt(false);
    setUnlockErr('');
    if (unlockedForEditKey && unlockedForEditKey !== activeRecordKey) {
      setUnlockedForEditKey('');
      setUnlockOverridePwd('');
    }
  }, [activeRecordKey, unlockedForEditKey]);

  const clearSessionAndLock = useCallback(
    (msg?: string) => {
      saveStoredAttendanceSession(null);
      setSession(null);
      setPasswordInput('');
      setAuthError('');
      setSettingsOpen(false);
      setConfirmDeleteKey('');
      setConfirmClearScope('');
      setUnlockedForEditKey('');
      setUnlockOverridePwd('');
      setShowUnlockPrompt(false);
      onUnlockChange(false);
      if (msg) onToast(msg);
    },
    [onToast, onUnlockChange]
  );

  // Initial auth status + session verification
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setAuthLoading(true);
      const status = await fetchAttendanceAuthStatus();
      if (cancelled) return;
      setAuthStatus(status);
      if (status) {
        setAppStatus(status.appStatus === 'live' ? 'live' : 'testing');
        setSheetsConnected(status.sheetsConnected);
      }

      const stored = loadStoredAttendanceSession();
      if (stored && (status?.configured || stored.role === 'master')) {
        const check = await verifyAttendanceToken(stored.token);
        if (cancelled) return;
        if (check.valid) {
          const verifiedRole =
            check.role === 'master' ? 'master' : stored.role === 'master' ? 'master' : 'spv';
          const verified: AttendanceSession = {
            token: stored.token,
            expiresAt: check.expiresAt || stored.expiresAt,
            officerName: check.officerName || stored.officerName,
            role: verifiedRole,
          };
          saveStoredAttendanceSession(verified);
          setSession(verified);
          setSubmittedBy(verified.officerName);
          setAppStatus(check.appStatus || status?.appStatus || 'testing');
          setSheetsConnected(Boolean(check.sheetsConnected));
          onUnlockChange(true);
        } else {
          saveStoredAttendanceSession(null);
          onUnlockChange(false);
        }
      } else {
        onUnlockChange(false);
      }
      setAuthLoading(false);
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, [onUnlockChange]);

  // Load monthly attendance records when session or month changes
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const loadMonth = async () => {
      setMonthLoading(true);
      const res = await fetchAttendanceMonth(session.token, monthKey);
      if (cancelled) return;
      setMonthLoading(false);
      if (res.unauthorized) {
        clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
        return;
      }
      if (res.ok) {
        setMonthRecords(res.records);
        setAppStatus(res.appStatus);
        setSheetsConnected(res.sheetsConnected);
        setAutoLockHours(res.autoLockHours);
        setPolicyHoursDraft(res.autoLockHours);
      } else if (res.error) {
        onToast(res.error);
      }
    };
    void loadMonth();
    return () => {
      cancelled = true;
    };
  }, [session, monthKey, clearSessionAndLock, onToast]);

  // Rebuild shift draft whenever date, shift, dataset, or savedRecord changes
  useEffect(() => {
    if (!session) return;
    const nextEntries = buildInitialAttendanceDraft(dataset, attDate, attShift, savedRecord);
    const split = savedRecord
      ? resolveRecordTkbmAreaSplit(savedRecord)
      : { tkbmWhA: 0, tkbmWhCe: 0, tkbmCount: 0, isLegacyUnassigned: false };
    const nextLegacy = split.isLegacyUnassigned ? split.tkbmCount : 0;
    const nextTkbmNoteWhA = savedRecord ? savedRecord.tkbmNoteWhA || '' : '';
    const nextTkbmNoteWhCe = savedRecord ? savedRecord.tkbmNoteWhCe || '' : '';
    const nextTkbmNote = savedRecord ? savedRecord.tkbmNote : '';
    const nextManualLocked = savedRecord ? Boolean(savedRecord.manualLocked) : true;
    const onDutyLead = spvLeaderOptions.find((o) => o.isOnDuty);
    const nextOfficer =
      savedRecord?.submittedBy || session.officerName || onDutyLead?.name || '';

    setEntries(nextEntries);
    setTkbmWhA(split.tkbmWhA);
    setTkbmWhCe(split.tkbmWhCe);
    setLegacyUnassignedTkbm(nextLegacy);
    setTkbmNoteWhA(nextTkbmNoteWhA);
    setTkbmNoteWhCe(nextTkbmNoteWhCe);
    setTkbmNote(nextTkbmNote);
    setManualLocked(nextManualLocked);
    setSubmittedBy(nextOfficer);
    setOpenNoteIds({});
    setBaselineSnap(
      normalizeDraftSnapshot(
        attDate,
        attShift,
        nextOfficer,
        split.tkbmCount,
        split.tkbmWhA,
        split.tkbmWhCe,
        nextTkbmNoteWhA,
        nextTkbmNoteWhCe,
        nextTkbmNote,
        nextManualLocked,
        nextEntries
      )
    );
  }, [session, dataset, attDate, attShift, savedRecord, spvLeaderOptions]);

  const currentSnap = useMemo(
    () =>
      normalizeDraftSnapshot(
        attDate,
        attShift,
        submittedBy,
        effectiveTkbmTotal,
        tkbmWhA,
        tkbmWhCe,
        tkbmNoteWhA,
        tkbmNoteWhCe,
        tkbmNote,
        manualLocked,
        entries
      ),
    [
      attDate,
      attShift,
      submittedBy,
      effectiveTkbmTotal,
      tkbmWhA,
      tkbmWhCe,
      tkbmNoteWhA,
      tkbmNoteWhCe,
      tkbmNote,
      manualLocked,
      entries,
    ]
  );

  const isDirty = Boolean(baselineSnap) && currentSnap !== baselineSnap;
  const summary = useMemo(() => computeAttendanceSummary(entries), [entries]);

  const filteredEntries = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (areaFilter === 'WH-A' && entry.warehouse !== 'WH-A') return false;
      if (areaFilter === 'WH-CE' && entry.warehouse !== 'WH-CE') return false;
      if (areaFilter === 'LEAD') {
        const p = entry.position.toLowerCase();
        if (!p.includes('supervisor') && !p.includes('leader') && entry.warehouse !== 'All') {
          return false;
        }
      }
      if (q) {
        const hay = `${entry.name} ${entry.position} ${entry.group} ${entry.warehouse}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, areaFilter, empSearch]);

  const backupCandidates = useMemo(() => {
    const all = getBackupCandidatePeople(dataset, entries);
    const q = backupQuery.trim().toLowerCase();
    if (!q) return all.slice(0, 12);
    return all
      .filter((p) => `${p.name} ${p.position} ${p.group} ${p.warehouse}`.toLowerCase().includes(q))
      .slice(0, 15);
  }, [dataset, entries, backupQuery]);

  const sortedMonthRecords = useMemo(
    () => [...monthRecords].sort((a, b) => b.recordKey.localeCompare(a.recordKey)),
    [monthRecords]
  );

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.trim().length < 6) {
      setAuthError('Password minimal 6 karakter.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Konfirmasi password tidak sama.');
      return;
    }
    setAuthBusy(true);
    const res = await setupAttendancePassword({
      password: passwordInput,
      confirmPassword: confirmPasswordInput,
      adminPin: adminPinInput.trim(),
      username: officerInput.trim(),
      officerName: officerInput.trim(),
    });
    setAuthBusy(false);
    if (!res.ok || !res.session) {
      setAuthError(res.error || 'Gagal mengaktifkan password Absen.');
      return;
    }
    onTaptic('success');
    saveStoredAttendanceSession(res.session);
    setSession(res.session);
    setSubmittedBy(res.session.officerName);
    setAppStatus(res.appStatus || 'testing');
    setAuthStatus((prev) => ({
      configured: true,
      hasEnvPassword: false,
      requiresAdminPin: false,
      appStatus: res.appStatus || prev?.appStatus || 'testing',
      sheetsConnected: Boolean(res.sheetsConnected),
      updatedAt: new Date().toISOString(),
    }));
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAdminPinInput('');
    onUnlockChange(true);
    onToast('Password Tab Absen SPV / Leader berhasil diaktifkan.');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput.trim()) {
      setAuthError('Masukkan password terlebih dahulu.');
      return;
    }
    setAuthBusy(true);
    const res = await loginAttendanceSession({
      password: passwordInput,
      username: officerInput.trim(),
      officerName: officerInput.trim(),
    });
    setAuthBusy(false);
    if (!res.ok || !res.session) {
      setAuthError(res.error || 'Username atau password tidak sesuai.');
      return;
    }
    onTaptic('success');
    saveStoredAttendanceSession(res.session);
    setSession(res.session);
    setSubmittedBy(res.session.officerName);
    setAppStatus(res.appStatus || 'testing');
    setSheetsConnected(Boolean(res.sheetsConnected));
    setPasswordInput('');
    onUnlockChange(true);
    onToast(
      res.session.role === 'master'
        ? 'Login Admin Utama berhasil. Akses penuh aktif.'
        : 'Tab Absen berhasil dibuka.'
    );
  };

  const updateTkbmWhA = (val: number) => {
    setLegacyUnassignedTkbm(0);
    setTkbmWhA(clampCount(val));
  };

  const updateTkbmWhCe = (val: number) => {
    setLegacyUnassignedTkbm(0);
    setTkbmWhCe(clampCount(val));
  };

  const handleSetEntryStatus = (personId: string, nextStatus: Exclude<AttendanceStatusCode, ''>) => {
    if (isFormLocked) return;
    onTaptic('tap');
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.personId !== personId) return entry;
        const toggled: AttendanceStatusCode = entry.status === nextStatus ? '' : nextStatus;
        return { ...entry, status: toggled };
      })
    );
  };

  const handleSetEntryNote = (personId: string, note: string) => {
    if (isFormLocked) return;
    setEntries((prev) =>
      prev.map((entry) => (entry.personId === personId ? { ...entry, note } : entry))
    );
  };

  const handleMarkAllPresent = () => {
    if (isFormLocked) return;
    onTaptic('toggle');
    setEntries((prev) =>
      prev.map((entry) => ({
        ...entry,
        status: entry.status === '' ? 'H' : entry.status,
      }))
    );
    onToast('Karyawan yang belum ditandai diubah menjadi Hadir.');
  };

  const handleAddBackup = (personId: string) => {
    if (isFormLocked) return;
    const person = dataset.people.find((p) => p.id === personId);
    if (!person) return;
    onTaptic('tap');
    setEntries((prev) => {
      if (prev.some((e) => e.personId === person.id)) return prev;
      return [
        ...prev,
        {
          personId: person.id,
          no: person.no,
          name: person.name,
          position: person.position,
          warehouse: person.warehouse,
          group: person.group,
          status: 'H',
          note: 'Backup shift',
          isBackup: true,
        },
      ];
    });
    setBackupQuery('');
    setShowBackupPicker(false);
    onToast(`${person.name} ditambahkan sebagai backup.`);
  };

  const handleRemoveBackup = (personId: string) => {
    if (isFormLocked) return;
    onTaptic('tap');
    setEntries((prev) => prev.filter((e) => !(e.personId === personId && e.isBackup)));
  };

  const handleConfirmUnlockOverride = (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockErr('');
    if (!unlockOverridePwd.trim()) {
      setUnlockErr('Masukkan password SPV / Leader untuk membuka kunci edit.');
      return;
    }
    onTaptic('toggle');
    setUnlockedForEditKey(activeRecordKey);
    setShowUnlockPrompt(false);
    onToast('Mode edit sementara dibuka. Password akan diverifikasi saat menyimpan.');
  };

  const handleSaveAttendance = async () => {
    if (!session || isFormLocked) return;
    setSaving(true);
    const hasSplit = tkbmWhA > 0 || tkbmWhCe > 0;
    const sendWhA = hasSplit ? clampCount(tkbmWhA) : 0;
    const sendWhCe = hasSplit ? clampCount(tkbmWhCe) : 0;
    const cleanTotal = hasSplit ? sendWhA + sendWhCe : clampCount(legacyUnassignedTkbm);

    const res = await saveShiftAttendanceApi(session.token, {
      dateIso: attDate,
      shiftCode: attShift,
      submittedBy: submittedBy.trim() || session.officerName || 'SPV / Leader',
      tkbmCount: cleanTotal,
      tkbmWhA: sendWhA,
      tkbmWhCe: sendWhCe,
      tkbmNoteWhA: tkbmNoteWhA.trim(),
      tkbmNoteWhCe: tkbmNoteWhCe.trim(),
      tkbmNote: tkbmNote.trim(),
      manualLocked,
      ...(unlockOverridePwd.trim() ? { unlockPassword: unlockOverridePwd } : {}),
      entries,
    });
    setSaving(false);

    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (res.locked) {
      setUnlockedForEditKey('');
      setShowUnlockPrompt(true);
      setUnlockErr(res.error || 'Password buka kunci tidak sesuai.');
      onToast(res.error || 'Absensi terkunci. Periksa kembali password buka kunci.');
      return;
    }
    if (!res.ok || !res.record) {
      onToast(res.error || 'Gagal menyimpan absensi.');
      return;
    }

    onTaptic('success');
    const saved = res.record;
    const savedSplit = resolveRecordTkbmAreaSplit(saved);
    setMonthRecords((prev) => {
      const idx = prev.findIndex((r) => r.recordKey === saved.recordKey);
      if (idx === -1) return [...prev, saved];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
    setUnlockedForEditKey('');
    setUnlockOverridePwd('');
    setShowUnlockPrompt(false);
    setUnlockErr('');
    setLegacyUnassignedTkbm(savedSplit.isLegacyUnassigned ? savedSplit.tkbmCount : 0);
    setBaselineSnap(
      normalizeDraftSnapshot(
        saved.dateIso,
        saved.shiftCode,
        saved.submittedBy,
        saved.tkbmCount,
        savedSplit.tkbmWhA,
        savedSplit.tkbmWhCe,
        saved.tkbmNoteWhA || '',
        saved.tkbmNoteWhCe || '',
        saved.tkbmNote,
        Boolean(saved.manualLocked),
        saved.entries
      )
    );

    if (res.skippedKvWrite) {
      onToast('Tidak ada perubahan baru. Data absensi sudah terbaru.');
    } else if (isMaster && saved.sheetsSyncStatus === 'synced') {
      onToast(`Absensi Rev #${saved.revision || 1} tersimpan & terkirim ke Google Sheets.`);
    } else if (isMaster && saved.sheetsSyncStatus === 'failed') {
      onToast(`Absensi tersimpan di Cloud. Sinkron Sheets gagal: ${saved.sheetsSyncError || 'cek URL'}`);
    } else {
      onToast(`Absensi shift & TKBM (Rev #${saved.revision || 1}) berhasil disimpan.`);
    }
  };

  const buildCurrentDraftRecord = (): ShiftAttendanceRecord => ({
    recordKey: activeRecordKey,
    monthKey,
    dateIso: attDate,
    shiftCode: attShift,
    submittedBy: submittedBy.trim() || session?.officerName || '-',
    tkbmCount: effectiveTkbmTotal,
    tkbmWhA,
    tkbmWhCe,
    tkbmNoteWhA: tkbmNoteWhA.trim(),
    tkbmNoteWhCe: tkbmNoteWhCe.trim(),
    tkbmNote: tkbmNote.trim(),
    entries,
    summary,
    revision: savedRecord?.revision || 1,
    updatedBy: submittedBy.trim() || session?.officerName || '-',
    manualLocked,
    auditLog: savedRecord?.auditLog || [],
    updatedAt: new Date().toISOString(),
    sheetsSyncStatus: savedRecord?.sheetsSyncStatus || 'unconfigured',
    sheetsSyncedAt: savedRecord?.sheetsSyncedAt || '',
    sheetsSyncError: savedRecord?.sheetsSyncError || '',
  });

  const handleCopyWhatsappReport = async () => {
    const report = buildAttendanceWhatsappReport(buildCurrentDraftRecord());
    onTaptic('success');
    try {
      await navigator.clipboard.writeText(report);
      onToast('Laporan absensi dan TKBM disalin untuk WhatsApp.');
    } catch {
      onToast('Gagal menyalin otomatis. Izin clipboard tidak tersedia.');
    }
  };

  const handleExportCurrentShift = async () => {
    setExporting(true);
    try {
      await exportAttendanceToXlsx(
        [buildCurrentDraftRecord()],
        `absen-wh-${attDate}-s${attShift.toLowerCase()}`
      );
      onTaptic('success');
      onToast('File Excel (.xlsx) shift berhasil diunduh.');
    } catch {
      onToast('Gagal membuat file Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportMonth = async () => {
    if (monthRecords.length === 0) {
      onToast('Belum ada data absensi tersimpan di bulan ini.');
      return;
    }
    setExporting(true);
    try {
      await exportAttendanceToXlsx(monthRecords, `rekap-absen-wh-${monthKey}`);
      onTaptic('success');
      onToast(`Rekap Excel (${monthRecords.length} shift + Log Audit) berhasil diunduh.`);
    } catch {
      onToast('Gagal membuat rekap Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleResyncRecord = async (recordKey: string) => {
    if (!session) return;
    setResyncingKey(recordKey);
    const res = await resyncAttendanceSheetsApi(session.token, recordKey);
    setResyncingKey('');
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.record) {
      onToast(res.error || 'Gagal sinkron ke Google Sheets.');
      return;
    }
    const updated = res.record;
    setMonthRecords((prev) => prev.map((r) => (r.recordKey === updated.recordKey ? updated : r)));
    onTaptic('success');
    if (updated.sheetsSyncStatus === 'synced') {
      onToast('Sinkronisasi ulang ke Google Sheets berhasil.');
    } else {
      onToast(`Sinkron gagal: ${updated.sheetsSyncError || 'cek deployment Apps Script'}`);
    }
  };

  const handleResyncAllMonthRecords = async () => {
    if (!session || sortedMonthRecords.length === 0 || resyncingAll) return;
    setResyncingAll(true);
    let okCount = 0;
    let failCount = 0;
    let lastError = '';
    for (const rec of sortedMonthRecords) {
      setResyncingKey(rec.recordKey);
      const res = await resyncAttendanceSheetsApi(session.token, rec.recordKey);
      if (res.unauthorized) {
        setResyncingKey('');
        setResyncingAll(false);
        clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
        return;
      }
      if (res.ok && res.record) {
        const updated = res.record;
        setMonthRecords((prev) => prev.map((r) => (r.recordKey === updated.recordKey ? updated : r)));
        if (updated.sheetsSyncStatus === 'synced') {
          okCount += 1;
        } else {
          failCount += 1;
          lastError = updated.sheetsSyncError || lastError;
        }
      } else {
        failCount += 1;
        lastError = res.error || lastError;
      }
    }
    setResyncingKey('');
    setResyncingAll(false);
    if (failCount === 0) {
      onTaptic('success');
      onToast(`Semua ${okCount} shift bulan ${monthKey} berhasil disinkron ke 3 sheet Google Sheets.`);
    } else {
      onToast(`Sync selesai: ${okCount} berhasil, ${failCount} gagal.${lastError ? ` ${lastError}` : ''}`);
    }
  };

  const handleDeleteRecord = async (recordKey: string) => {
    if (!session || !isMaster || deletingKey) return;
    setDeletingKey(recordKey);
    const res = await deleteShiftAttendanceApi(session.token, recordKey, true);
    setDeletingKey('');
    setConfirmDeleteKey('');
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Admin berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok) {
      onToast(res.error || 'Gagal menghapus data absensi.');
      return;
    }
    onTaptic('success');
    setMonthRecords((prev) => prev.filter((r) => r.recordKey !== recordKey));
    onToast('Shift dihapus dari Cloud & 3 sheet Google Sheets.');
  };

  // Kelola Jadwal SPV handlers
  const handleQueueSinglePatch = () => {
    const person = dataset.people.find((p) => p.id === patchPersonId);
    if (!person) {
      onToast('Pilih personel terlebih dahulu.');
      return;
    }
    if (!patchStartDate || !patchEndDate) {
      onToast('Pilih tanggal awal dan tanggal akhir.');
      return;
    }
    const minDate = patchStartDate <= patchEndDate ? patchStartDate : patchEndDate;
    const maxDate = patchStartDate <= patchEndDate ? patchEndDate : patchStartDate;
    const currentStartCode = person.shifts[minDate] || '';
    const nextPatch: ShiftQuickPatch = {
      id: `patch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      personId: person.id,
      personName: person.name,
      group: person.group,
      warehouse: person.warehouse,
      startDate: minDate,
      endDate: maxDate,
      newCode: patchShiftCode,
      summary:
        minDate === maxDate
          ? `${currentStartCode || '-'} -> ${patchShiftCode}`
          : `Ubah rentang -> ${patchShiftCode}`,
    };
    onTaptic('tap');
    setQueuedPatches((prev) => [...prev, nextPatch]);
    onToast(`Revisi untuk ${person.name} ditambahkan ke antrean.`);
  };

  const handleQueueSwapPatch = () => {
    if (!swapPersonAId || !swapPersonBId || swapPersonAId === swapPersonBId) {
      onToast('Pilih dua personel yang berbeda untuk tukar shift.');
      return;
    }
    if (!swapDateIso) {
      onToast('Pilih tanggal tukar shift.');
      return;
    }
    const patches = buildShiftSwapPatches(dataset, swapPersonAId, swapPersonBId, swapDateIso);
    if (patches.length === 0) {
      onToast('Gagal membuat pasangan tukar shift.');
      return;
    }
    onTaptic('tap');
    setQueuedPatches((prev) => [...prev, ...patches]);
    onToast('Pasangan tukar shift ditambahkan ke antrean revisi.');
  };

  const handlePublishQueuedPatches = async () => {
    if (!session || queuedPatches.length === 0) return;
    setPublishingPatches(true);
    const officer = submittedBy.trim() || session.officerName || 'SPV / Leader';
    const { dataset: nextDataset, changedCells } = applyQuickPatchesToDataset(
      dataset,
      queuedPatches,
      officer
    );
    if (changedCells === 0) {
      setPublishingPatches(false);
      onToast('Tidak ada sel jadwal yang berubah dari antrean revisi.');
      return;
    }
    const res = await publishScheduleFromSpvApi(session.token, nextDataset, officer);
    setPublishingPatches(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.dataset) {
      onToast(res.error || 'Gagal menerbitkan revisi jadwal.');
      return;
    }
    onTaptic('success');
    setQueuedPatches([]);
    onScheduleDatasetChange?.(res.dataset, res.updatedAt || new Date().toISOString());
    onToast(`Jadwal Portal WH diperbarui (${changedCells} sel berubah).`);
  };

  const handleUploadScheduleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportParseErr('');
    setParsedImportDataset(null);
    try {
      const parsed = await parseUploadedScheduleFile(file);
      setParsedImportDataset(parsed);
      setUploadLabelDraft(parsed.label);
      onTaptic('success');
      onToast(`File terbaca: ${parsed.people.length} personel, ${parsed.dates.length} tanggal.`);
    } catch (err) {
      setImportParseErr(err instanceof Error ? err.message : 'Gagal membaca file jadwal.');
    } finally {
      e.target.value = '';
    }
  };

  const handleParsePastedSchedule = () => {
    setImportParseErr('');
    setParsedImportDataset(null);
    if (!pasteTextDraft.trim()) {
      setImportParseErr('Tempel teks CSV atau TSV jadwal terlebih dahulu.');
      return;
    }
    try {
      const label = uploadLabelDraft.trim() || 'Jadwal WH Baru';
      const parsed = parseDelimitedSchedule(pasteTextDraft, label);
      setParsedImportDataset(parsed);
      onTaptic('success');
      onToast(`Teks terbaca: ${parsed.people.length} personel, ${parsed.dates.length} tanggal.`);
    } catch (err) {
      setImportParseErr(err instanceof Error ? err.message : 'Gagal membaca teks jadwal.');
    }
  };

  const handlePublishImportedDataset = async () => {
    if (!session || !parsedImportDataset) return;
    setImportBusy(true);
    const officer = submittedBy.trim() || session.officerName || 'SPV / Leader';
    const finalPayload: ScheduleDataset = {
      ...parsedImportDataset,
      label: uploadLabelDraft.trim() || parsedImportDataset.label,
    };
    const res = await publishScheduleFromSpvApi(session.token, finalPayload, officer);
    setImportBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.dataset) {
      setImportParseErr(res.error || 'Gagal menerbitkan jadwal baru.');
      return;
    }
    onTaptic('success');
    setParsedImportDataset(null);
    setPasteTextDraft('');
    onScheduleDatasetChange?.(res.dataset, res.updatedAt || new Date().toISOString());
    onToast(
      res.skippedKvWrite
        ? 'Jadwal yang dikirim identik dengan jadwal Cloud aktif.'
        : 'Jadwal baru berhasil diterbitkan ke seluruh Portal WH.'
    );
  };

  const handleResetToDefaultSchedule = async () => {
    if (!session) return;
    setImportBusy(true);
    const officer = submittedBy.trim() || session.officerName || 'SPV / Leader';
    const res = await resetScheduleFromSpvApi(session.token, officer);
    setImportBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok) {
      onToast(res.error || 'Gagal mereset jadwal ke bawaan.');
      return;
    }
    onTaptic('success');
    setConfirmResetOpen(false);
    setQueuedPatches([]);
    setParsedImportDataset(null);
    onScheduleDatasetChange?.(null, '');
    onToast('Portal WH dikembalikan ke jadwal bawaan.');
  };

  // Settings / Master Admin modal handlers
  const openSettingsModal = async () => {
    if (!session) return;
    onTaptic('tap');
    setSettingsOpen(true);
    setSheetsMsg('');
    setSheetsErr('');
    setStatusMsg('');
    setStatusErr('');
    setClearMsg('');
    setClearErr('');
    setConfirmClearScope('');
    setPolicyMsg('');
    setPolicyErr('');
    setPwdMsg('');
    setPwdErr('');
    setConfigLoading(true);
    const res = await fetchAttendanceConfig(session.token);
    setConfigLoading(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (res.ok && res.config) {
      setConfigInfo(res.config);
      if (isMaster) {
        setSheetsUrlDraft(res.config.sheetsWebhookUrl || '');
        setSheetsConnected(res.config.sheetsConnected);
      }
      if (res.config.appStatus === 'live' || res.config.appStatus === 'testing') {
        setAppStatus(res.config.appStatus);
      }
      const nextPolicy = typeof res.config.autoLockHours === 'number' ? res.config.autoLockHours : 24;
      setAutoLockHours(nextPolicy);
      setPolicyHoursDraft(nextPolicy);
    } else if (res.error) {
      if (isMaster) setSheetsErr(res.error);
      else setPwdErr(res.error);
    }
  };

  const handleSetAppStatus = async (nextStatus: AttendanceAppStatus) => {
    if (!session || !isMaster || statusBusy) return;
    setStatusBusy(true);
    setStatusMsg('');
    setStatusErr('');
    setConfirmClearScope('');
    const res = await setAttendanceAppStatusApi(session.token, nextStatus);
    setStatusBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Admin berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.appStatus) {
      setStatusErr(res.error || 'Gagal mengubah status aplikasi.');
      return;
    }
    onTaptic('success');
    setAppStatus(res.appStatus);
    setConfigInfo((prev) => (prev ? { ...prev, appStatus: res.appStatus } : prev));
    setStatusMsg(
      res.appStatus === 'live'
        ? 'Status diubah ke LIVE. Penghapusan massal data & sheets kini dikunci demi keamanan.'
        : 'Status diubah ke TESTING. Fitur hapus data testing & kosongkan 3 sheet kini aktif.'
    );
  };

  const handleClearTestingData = async (scope: 'month' | 'all') => {
    if (!session || !isMaster || clearBusy) return;
    setClearBusy(true);
    setClearMsg('');
    setClearErr('');
    const res = await clearAttendanceTestingDataApi(session.token, {
      scope,
      monthKey: scope === 'month' ? monthKey : undefined,
      clearGoogleSheets: true,
    });
    setClearBusy(false);
    setConfirmClearScope('');
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Admin berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok) {
      setClearErr(res.error || 'Gagal membersihkan data testing.');
      return;
    }
    onTaptic('success');
    setMonthRecords([]);
    setUnlockedForEditKey('');
    setUnlockOverridePwd('');
    const sheetsNote =
      res.sheetsClear?.status === 'synced'
        ? ' 3 sheet Google Sheets ikut dibersihkan.'
        : res.sheetsClear?.status === 'failed'
          ? ` (Catatan: Google Sheets gagal dibersihkan: ${res.sheetsClear.error || 'cek deploy Code.gs terbaru'})`
          : '';
    setClearMsg(
      scope === 'month'
        ? `Data testing bulan ${monthKey} berhasil dihapus.${sheetsNote}`
        : `Seluruh data testing (${res.deletedMonths || 0} arsip bulan) berhasil dihapus.${sheetsNote}`
    );
  };

  const handleSaveSheetsConfig = async (rotateSecret = false) => {
    if (!session) return;
    setSheetsBusy(true);
    setSheetsMsg('');
    setSheetsErr('');
    const res = await updateAttendanceSheetsConfig(session.token, {
      webhookUrl: sheetsUrlDraft.trim(),
      rotateSecret,
    });
    setSheetsBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.config) {
      setSheetsErr(res.error || 'Gagal menyimpan konfigurasi Google Sheets.');
      return;
    }
    onTaptic('success');
    setConfigInfo(res.config);
    setSheetsConnected(res.config.sheetsConnected);
    setSheetsUrlDraft(res.config.sheetsWebhookUrl || '');
    setSheetsMsg(
      rotateSecret
        ? 'Secret baru dibuat. Perbarui SHARED_SECRET di Apps Script lalu simpan ulang.'
        : res.config.sheetsConnected
          ? 'URL Google Sheets disimpan. Tekan Tes Koneksi untuk memastikan aktif.'
          : 'Koneksi Google Sheets dilepas. Data tetap aman di Cloud.'
    );
  };

  const handleTestSheets = async () => {
    if (!session) return;
    setSheetsBusy(true);
    setSheetsMsg('');
    setSheetsErr('');
    const res = await testAttendanceSheetsConnection(session.token);
    setSheetsBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok) {
      setSheetsErr(res.error || 'Tes koneksi gagal.');
      return;
    }
    onTaptic('success');
    if ((res.schemaVersion ?? 1) < 2) {
      setSheetsMsg(
        'Koneksi aktif, tetapi Code.gs di Google Sheets masih versi lama (2 sheet). Salin Script Code.gs terbaru di bawah lalu Deploy -> Kelola deployment -> Edit -> Versi baru agar format 3 Sheet Rapih aktif.'
      );
      return;
    }
    setSheetsMsg(
      res.message || 'Koneksi aktif (3 Sheet Rapih: Absen_Karyawan, Absen_TKBM, Rekap Absensi).'
    );
  };

  const handleSaveAutoLockPolicy = async () => {
    if (!session) return;
    setPolicyBusy(true);
    setPolicyMsg('');
    setPolicyErr('');
    const res = await updateAttendancePolicyApi(session.token, policyHoursDraft);
    setPolicyBusy(false);
    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok) {
      setPolicyErr(res.error || 'Gagal menyimpan kebijakan kunci otomatis.');
      return;
    }
    const savedHours = typeof res.autoLockHours === 'number' ? res.autoLockHours : policyHoursDraft;
    onTaptic('success');
    setAutoLockHours(savedHours);
    setConfigInfo((prev) => (prev ? { ...prev, autoLockHours: savedHours } : prev));
    setPolicyMsg(
      savedHours === 0
        ? 'Kunci otomatis dinonaktifkan. Shift hanya terkunci bila Kunci Final diaktifkan manual.'
        : `Kebijakan diperbarui: absensi otomatis terkunci ${savedHours} jam setelah input awal.`
    );
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setPwdMsg('');
    setPwdErr('');
    if (newPwdDraft.trim().length < 6) {
      setPwdErr('Password baru minimal 6 karakter.');
      return;
    }
    if (newPwdDraft !== confPwdDraft) {
      setPwdErr('Konfirmasi password baru tidak sama.');
      return;
    }
    setPwdBusy(true);
    if (isMaster) {
      const res = await setSpvPasswordByMasterApi(session.token, {
        newPassword: newPwdDraft,
        confirmPassword: confPwdDraft,
      });
      setPwdBusy(false);
      if (res.unauthorized) {
        clearSessionAndLock('Sesi Admin berakhir. Silakan login kembali.');
        return;
      }
      if (!res.ok) {
        setPwdErr(res.error || 'Gagal mengatur password SPV.');
        return;
      }
      onTaptic('success');
      setNewPwdDraft('');
      setConfPwdDraft('');
      setConfigInfo((prev) => (prev ? { ...prev, spvConfigured: true } : prev));
      setAuthStatus((prev) => (prev ? { ...prev, configured: true } : prev));
      setPwdMsg('Password SPV / Leader berhasil diatur ulang. Sesi SPV lama otomatis terkunci.');
      return;
    }

    const res = await changeAttendancePasswordApi(session.token, {
      currentPassword: currPwdDraft,
      newPassword: newPwdDraft,
      confirmPassword: confPwdDraft,
      officerName: submittedBy || session.officerName,
    });
    setPwdBusy(false);
    if (!res.ok || !res.session) {
      setPwdErr(res.error || 'Gagal memperbarui password.');
      return;
    }
    onTaptic('success');
    saveStoredAttendanceSession(res.session);
    setSession(res.session);
    setCurrPwdDraft('');
    setNewPwdDraft('');
    setConfPwdDraft('');
    setPwdMsg('Password berhasil diperbarui. Sesi lama pada perangkat lain otomatis terkunci.');
  };

  const appsScriptCode = useMemo(
    () => buildGoogleAppsScriptCode(configInfo?.sheetsSecret || ''),
    [configInfo?.sheetsSecret]
  );

  const swapPersonA = dataset.people.find((p) => p.id === swapPersonAId) || null;
  const swapPersonB = dataset.people.find((p) => p.id === swapPersonBId) || null;

  if (authLoading) {
    return (
      <div className="jwh-surface-card jwh-absen-lock-card" role="status">
        <span className="jwh-section-sub">Memeriksa status keamanan Tab Absen...</span>
      </div>
    );
  }

  // LOCKED VIEW (Unified Login / Initial SPV Setup)
  if (!session) {
    const canChooseSetup = authStatus !== null && !authStatus.configured;
    const isSetupView = canChooseSetup && authMode === 'setup';
    const onDutyQuickLeads = loginLeadOptions.filter((opt) => opt.isOnDuty).slice(0, 4);

    return (
      <div className="jwh-surface-card jwh-absen-lock-card">
        <div className="jwh-absen-lock-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <rect x="4.5" y="10.5" width="15" height="10" rx="3" stroke="currentColor" strokeWidth="1.9" />
            <path d="M8 10.5V7.5C8 5.015 9.79 3 12 3C14.21 3 16 5.015 16 7.5V10.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
          </svg>
        </div>

        <div className="jwh-absen-lock-copy">
          <span className="jwh-overview-kicker">Khusus SPV, Leader & Admin</span>
          <h2 className="jwh-section-title">
            {isSetupView ? 'Aktivasi Password Tab Absen' : 'Akses Absen Terkunci'}
          </h2>
          <p className="jwh-section-sub">
            {isSetupView
              ? 'Buat password khusus SPV dan Leader untuk membuka input absensi shift, TKBM per area, rekap visual, dan kelola jadwal.'
              : 'Masuk dengan nama petugas dan password Anda untuk mengakses absensi shift, TKBM per area, serta rekap bulanan.'}
          </p>
        </div>

        {authStatus === null ? (
          <p className="jwh-absen-error" role="alert">
            Layanan absensi sedang tidak dapat dihubungi. Pastikan halaman dibuka dari domain utama Portal Jadwal WH.
          </p>
        ) : (
          <form
            className="jwh-absen-auth-form"
            onSubmit={isSetupView ? handleSetupSubmit : handleLoginSubmit}
          >
            {canChooseSetup ? (
              <div className="jwh-auth-mode-seg" role="tablist" aria-label="Pilih mode masuk">
                <button
                  type="button"
                  role="tab"
                  className="jwh-absen-subnav-btn"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    onTaptic('tap');
                    setAuthMode('login');
                    setAuthError('');
                  }}
                >
                  Masuk Akun
                </button>
                <button
                  type="button"
                  role="tab"
                  className="jwh-absen-subnav-btn"
                  aria-selected={authMode === 'setup'}
                  onClick={() => {
                    onTaptic('tap');
                    setAuthMode('setup');
                    setAuthError('');
                  }}
                >
                  Aktivasi Awal SPV
                </button>
              </div>
            ) : null}

            <div className="jwh-absen-field">
              <label htmlFor="jwh-absen-officer" className="jwh-absen-label">
                {isSetupView ? 'Nama Petugas (opsional)' : 'Username / Nama Petugas'}
              </label>
              <input
                id="jwh-absen-officer"
                type="text"
                list="jwh-login-lead-list"
                autoComplete="username"
                className="jwh-absen-input"
                value={officerInput}
                onChange={(e) => setOfficerInput(e.target.value)}
                placeholder={isSetupView ? 'Nama SPV / Leader bertugas...' : 'Pilih nama atau ketik username...'}
              />
              <datalist id="jwh-login-lead-list">
                {loginLeadOptions.map((opt) => (
                  <option key={opt.id} value={opt.name}>
                    {opt.position}{opt.isOnDuty ? ' (Sedang Shift)' : ''}
                  </option>
                ))}
              </datalist>
              {onDutyQuickLeads.length > 0 && !isSetupView ? (
                <div className="jwh-login-chip-row" aria-label="Petugas sedang bertugas">
                  {onDutyQuickLeads.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="jwh-filter-pill jwh-login-lead-chip"
                      aria-pressed={officerInput === opt.name}
                      onClick={() => {
                        onTaptic('tap');
                        setOfficerInput(opt.name);
                      }}
                    >
                      {opt.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-absen-password" className="jwh-absen-label">
                {isSetupView ? 'Password Baru (min. 6 karakter)' : 'Password'}
              </label>
              <div className="jwh-absen-pwd-wrap">
                <input
                  id="jwh-absen-password"
                  type={showPassword ? 'text' : 'password'}
                  className="jwh-absen-input"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={isSetupView ? 'Contoh: LincWH2027!' : 'Masukkan password...'}
                  autoComplete={isSetupView ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="jwh-filter-pill jwh-absen-toggle-pwd"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Sembunyi' : 'Lihat'}
                </button>
              </div>
            </div>

            {isSetupView ? (
              <>
                <div className="jwh-absen-field">
                  <label htmlFor="jwh-absen-confirm" className="jwh-absen-label">
                    Konfirmasi Password Baru
                  </label>
                  <input
                    id="jwh-absen-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="jwh-absen-input"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Ulangi password baru..."
                    autoComplete="new-password"
                    required
                  />
                </div>

                {authStatus.requiresAdminPin ? (
                  <div className="jwh-absen-field">
                    <label htmlFor="jwh-absen-admin-pin" className="jwh-absen-label">
                      PIN Aktivasi Admin (4-6 digit)
                    </label>
                    <input
                      id="jwh-absen-admin-pin"
                      type="password"
                      inputMode="numeric"
                      className="jwh-absen-input"
                      value={adminPinInput}
                      onChange={(e) => setAdminPinInput(e.target.value)}
                      placeholder="PIN otorisasi awal dari pemilik portal"
                      required
                    />
                  </div>
                ) : null}
              </>
            ) : null}

            {authError ? (
              <div className="jwh-absen-error" role="alert">
                {authError}
              </div>
            ) : null}

            <button
              type="submit"
              className="dh-btn dh-btn-primary jwh-absen-submit-btn"
              disabled={authBusy}
            >
              {authBusy
                ? 'Memverifikasi...'
                : isSetupView
                  ? 'Aktifkan & Buka Tab Absen'
                  : 'Buka Tab Absen'}
            </button>
          </form>
        )}
      </div>
    );
  }

  // UNLOCKED ATTENDANCE WORKSPACE
  return (
    <div className="jwh-absen-wrap">
      {/* Toolbar */}
      <div className="jwh-surface-card jwh-absen-toolbar">
        <div className="jwh-absen-toolbar-meta">
          <span className="jwh-overview-kicker">
            {isMaster ? 'Konsol Admin Utama' : 'Ruang Kerja SPV & Leader'}
          </span>
          <div className="jwh-absen-toolbar-badges">
            <span className={`badge ${isMaster ? 'badge-cobalt' : 'badge-emerald'}`}>
              {isMaster
                ? `Admin Utama: ${session.officerName || 'Gilarwdy'}`
                : session.officerName
                  ? `Petugas: ${session.officerName}`
                  : 'Sesi Aktif'}
            </span>
            {isMaster ? (
              <span className={`badge ${appStatus === 'live' ? 'badge-emerald' : 'badge-amber'}`}>
                {appStatus === 'live' ? 'Status: LIVE' : 'Status: TESTING'}
              </span>
            ) : appStatus === 'testing' ? (
              <span className="badge badge-amber">Mode Testing</span>
            ) : null}
            {isMaster ? (
              <span className={`badge ${sheetsConnected ? 'badge-cobalt' : 'badge-neutral'}`}>
                {sheetsConnected ? '3 Sheets Terhubung' : 'Sheets Belum Disambung'}
              </span>
            ) : null}
            {autoLockHours > 0 ? (
              <span className="badge badge-neutral">Kunci Otomatis {autoLockHours}j</span>
            ) : null}
            {isDirty && absenView === 'input' ? (
              <span className="badge badge-amber">Belum Disimpan</span>
            ) : null}
          </div>
        </div>
        <div className="jwh-head-actions">
          {isMaster ? (
            <button type="button" className="dh-btn jwh-compact-btn" onClick={() => void openSettingsModal()}>
              Konsol Admin & Sheets
            </button>
          ) : !authStatus?.hasEnvPassword ? (
            <button type="button" className="dh-btn jwh-compact-btn" onClick={() => void openSettingsModal()}>
              Password
            </button>
          ) : null}
          <button
            type="button"
            className="dh-btn jwh-compact-btn"
            disabled={exporting || monthRecords.length === 0}
            onClick={() => void handleExportMonth()}
          >
            Export Bulan (.xlsx)
          </button>
          <button
            type="button"
            className="dh-btn jwh-compact-btn"
            onClick={() => clearSessionAndLock('Tab Absen dikunci kembali.')}
          >
            Kunci
          </button>
        </div>
      </div>

      {/* Phase 2 Sub-Navigation */}
      <div className="jwh-surface-card jwh-absen-subnav" role="tablist" aria-label="Menu ruang kerja SPV">
        {(
          [
            { id: 'input' as AbsenSubView, label: 'Input Absen' },
            { id: 'rekap' as AbsenSubView, label: 'Rekap Visual' },
            { id: 'jadwal' as AbsenSubView, label: 'Kelola Jadwal' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="jwh-absen-subnav-btn"
            aria-selected={absenView === tab.id}
            aria-pressed={absenView === tab.id}
            onClick={() => {
              onTaptic('tap');
              setAbsenView(tab.id);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-VIEW 1: INPUT ABSEN */}
      {absenView === 'input' ? (
        <>
          {/* Shift & Date Context */}
          <div className="jwh-surface-card jwh-absen-context-card">
            <div className="jwh-absen-context-grid">
              <div className="jwh-absen-field">
                <label htmlFor="jwh-absen-date" className="jwh-absen-label">
                  Tanggal Shift
                </label>
                <div className="jwh-absen-inline-row">
                  <input
                    id="jwh-absen-date"
                    type="date"
                    className="jwh-absen-input"
                    value={attDate}
                    onChange={(e) => {
                      if (e.target.value) setAttDate(e.target.value);
                    }}
                  />
                  {attDate !== defaultDateIso ? (
                    <button
                      type="button"
                      className="dh-btn jwh-compact-btn"
                      onClick={() => {
                        onTaptic('tap');
                        setAttDate(defaultDateIso);
                        setAttShift(defaultShiftBucket);
                      }}
                    >
                      Shift Aktif
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="jwh-absen-field">
                <label htmlFor="jwh-absen-submitted-by" className="jwh-absen-label">
                  Diisi Oleh (SPV / Leader)
                </label>
                <input
                  id="jwh-absen-submitted-by"
                  type="text"
                  list="jwh-spv-leader-list"
                  className="jwh-absen-input"
                  value={submittedBy}
                  disabled={isFormLocked}
                  onChange={(e) => setSubmittedBy(e.target.value)}
                  placeholder="Nama SPV / Leader bertugas..."
                  maxLength={80}
                />
                <datalist id="jwh-spv-leader-list">
                  {spvLeaderOptions.map((opt) => (
                    <option key={opt.id} value={opt.name}>
                      {opt.position}{opt.isOnDuty ? ' (Sedang Shift)' : ''}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            <div className="jwh-filter-row" role="group" aria-label="Pilih shift absensi">
              {(['1', '2', '3', 'NON'] as AttendanceShiftBucket[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className="jwh-filter-pill"
                  aria-pressed={attShift === code}
                  onClick={() => {
                    onTaptic('tap');
                    setAttShift(code);
                  }}
                >
                  {getAttendanceShiftShortLabel(code)}
                </button>
              ))}
            </div>

            <div className="jwh-absen-context-foot">
              <span className="jwh-section-sub">
                {formatDateIdLong(attDate)} · {getAttendanceShiftLabel(attShift)}
              </span>
              <div className="jwh-absen-toolbar-badges">
                {savedRecord ? (
                  <>
                    <span className="badge badge-neutral">Rev #{savedRecord.revision || 1}</span>
                    {lockInfo.locked ? (
                      <span className="badge badge-amber">
                        {lockInfo.reason === 'manual' ? 'Terkunci Final' : 'Terkunci Otomatis'}
                      </span>
                    ) : null}
                    {isMaster ? (
                      <span className={`badge ${savedRecord.sheetsSyncStatus === 'synced' ? 'badge-emerald' : savedRecord.sheetsSyncStatus === 'failed' ? 'badge-danger' : 'badge-cobalt'}`}>
                        {savedRecord.sheetsSyncStatus === 'synced'
                          ? 'Tersimpan & Sync Sheets'
                          : savedRecord.sheetsSyncStatus === 'failed'
                            ? 'Tersimpan (Sheets Gagal)'
                            : 'Tersimpan di Cloud'}
                      </span>
                    ) : (
                      <span className="badge badge-emerald">Tersimpan</span>
                    )}
                  </>
                ) : (
                  <span className="badge badge-neutral">Belum Disimpan</span>
                )}
              </div>
            </div>
          </div>

          {/* Auto-Lock / Final Lock Banner */}
          {lockInfo.locked ? (
            <div className={`jwh-surface-card jwh-absen-lock-banner ${isMaster || !isFormLocked ? 'is-unlocked' : 'is-locked'}`}>
              <div className="jwh-absen-lock-banner-copy">
                <strong>
                  {isMaster
                    ? 'Akses Penuh Admin Utama'
                    : isFormLocked
                      ? lockInfo.reason === 'manual'
                        ? 'Absensi Shift Dikunci Final'
                        : 'Absensi Shift Terkunci Otomatis'
                      : 'Mode Edit Sementara Terbuka'}
                </strong>
                <span className="jwh-section-sub">
                  {isMaster
                    ? `Shift ini berstatus Terkunci bagi SPV / Leader, namun Anda dapat langsung mengedit atau mengubah status Kunci Final. Terakhir diubah oleh ${savedRecord?.updatedBy || savedRecord?.submittedBy || '-'}.`
                    : isFormLocked
                      ? `${
                          lockInfo.reason === 'manual'
                            ? 'Shift ini telah dikunci final oleh petugas.'
                            : `Shift ini terkunci otomatis karena sudah melewati batas ${autoLockHours} jam sejak input awal.`
                        } Terakhir diubah oleh ${savedRecord?.updatedBy || savedRecord?.submittedBy || '-'}.`
                      : 'Perubahan yang Anda simpan pada shift ini akan diverifikasi password dan dicatat sebagai Edit Terkunci pada Log Audit.'}
                </span>
              </div>

              {!isMaster ? (
                <div className="jwh-absen-lock-actions">
                  {isFormLocked ? (
                    <button
                      type="button"
                      className="dh-btn dh-btn-primary jwh-compact-btn"
                      onClick={() => {
                        onTaptic('tap');
                        setShowUnlockPrompt((prev) => !prev);
                        setUnlockErr('');
                      }}
                    >
                      {showUnlockPrompt ? 'Tutup Form Kunci' : 'Buka Kunci Edit'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="dh-btn jwh-compact-btn"
                      onClick={() => {
                        onTaptic('tap');
                        setUnlockedForEditKey('');
                        setUnlockOverridePwd('');
                        setUnlockErr('');
                      }}
                    >
                      Batal Buka Kunci
                    </button>
                  )}
                </div>
              ) : null}

              {!isMaster && isFormLocked && showUnlockPrompt ? (
                <form className="jwh-absen-unlock-form" onSubmit={handleConfirmUnlockOverride}>
                  <input
                    type="password"
                    className="jwh-absen-input"
                    value={unlockOverridePwd}
                    onChange={(e) => setUnlockOverridePwd(e.target.value)}
                    placeholder="Masukkan password SPV / Leader untuk revisi..."
                    autoComplete="current-password"
                    required
                  />
                  <button type="submit" className="dh-btn dh-btn-primary jwh-compact-btn">
                    Konfirmasi Buka Kunci
                  </button>
                  {unlockErr ? <div className="jwh-absen-error">{unlockErr}</div> : null}
                </form>
              ) : null}
            </div>
          ) : null}

          {/* Live KPI Strip */}
          <div className="jwh-absen-kpi-grid" aria-label="Ringkasan absensi shift">
            <div className="jwh-absen-kpi-box">
              <span className="jwh-absen-kpi-label">Jadwal</span>
              <strong className="jwh-absen-kpi-val">{summary.total}</strong>
            </div>
            <div className="jwh-absen-kpi-box is-h">
              <span className="jwh-absen-kpi-label">Hadir</span>
              <strong className="jwh-absen-kpi-val">{summary.H}</strong>
            </div>
            <div className="jwh-absen-kpi-box is-t">
              <span className="jwh-absen-kpi-label">Telat</span>
              <strong className="jwh-absen-kpi-val">{summary.T}</strong>
            </div>
            <div className="jwh-absen-kpi-box is-i">
              <span className="jwh-absen-kpi-label">I / S / C</span>
              <strong className="jwh-absen-kpi-val">{summary.I + summary.S + summary.C}</strong>
            </div>
            <div className="jwh-absen-kpi-box is-a">
              <span className="jwh-absen-kpi-label">Alpha</span>
              <strong className="jwh-absen-kpi-val">{summary.A}</strong>
            </div>
            <div className="jwh-absen-kpi-box is-tkbm">
              <span className="jwh-absen-kpi-label">TKBM</span>
              <strong className="jwh-absen-kpi-val">{effectiveTkbmTotal}</strong>
              {tkbmWhA > 0 || tkbmWhCe > 0 ? (
                <span className="jwh-absen-kpi-sub">A:{tkbmWhA} · CE:{tkbmWhCe}</span>
              ) : null}
            </div>
          </div>

          {/* Split TKBM per Area Card */}
          <div className="jwh-surface-card jwh-absen-tkbm-card">
            <div className="jwh-absen-tkbm-head">
              <div>
                <span className="jwh-overview-kicker">Tenaga Kerja Bongkar Muat</span>
                <h3 className="jwh-absen-card-title">
                  Absen TKBM per Area ({getAttendanceShiftShortLabel(attShift)})
                </h3>
                <p className="jwh-section-sub">
                  Isi jumlah orang dan catatan TKBM untuk masing-masing area gudang. Total dihitung otomatis.
                </p>
              </div>
              <span className="badge badge-cobalt jwh-absen-tkbm-total-badge">
                Total TKBM: {effectiveTkbmTotal} orang
              </span>
            </div>

            {legacyUnassignedTkbm > 0 && tkbmWhA === 0 && tkbmWhCe === 0 ? (
              <div className="jwh-absen-legacy-note">
                Data lama ({legacyUnassignedTkbm} orang belum dipecah per area). Isi angka WH-A / WH-CE di bawah bila ingin memecah per gudang.
              </div>
            ) : null}

            <div className="jwh-absen-tkbm-split">
              <div className="jwh-absen-tkbm-area-box is-wha">
                <div className="jwh-absen-tkbm-area-head">
                  <strong>TKBM WH-A</strong>
                  <span className="jwh-person-meta">Area WH-A</span>
                </div>
                <div className="jwh-absen-stepper" role="group" aria-label="Jumlah TKBM WH-A">
                  <button
                    type="button"
                    className="jwh-absen-step-btn"
                    disabled={isFormLocked}
                    aria-label="Kurangi TKBM WH-A"
                    onClick={() => {
                      onTaptic('tap');
                      updateTkbmWhA(tkbmWhA - 1);
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    inputMode="numeric"
                    disabled={isFormLocked}
                    aria-label="Jumlah TKBM WH-A"
                    className="jwh-absen-step-input"
                    value={tkbmWhA}
                    onChange={(e) => {
                      const parsed = Number.parseInt(e.target.value, 10);
                      updateTkbmWhA(Number.isNaN(parsed) ? 0 : parsed);
                    }}
                  />
                  <button
                    type="button"
                    className="jwh-absen-step-btn"
                    disabled={isFormLocked}
                    aria-label="Tambah TKBM WH-A"
                    onClick={() => {
                      onTaptic('tap');
                      updateTkbmWhA(tkbmWhA + 1);
                    }}
                  >
                    +
                  </button>
                </div>
                <input
                  type="text"
                  className="jwh-absen-input jwh-absen-tkbm-note-input"
                  disabled={isFormLocked}
                  aria-label="Catatan TKBM WH-A"
                  value={tkbmNoteWhA}
                  onChange={(e) => setTkbmNoteWhA(e.target.value)}
                  placeholder="Catatan WH-A (opsional)..."
                  maxLength={140}
                />
              </div>

              <div className="jwh-absen-tkbm-area-box is-whce">
                <div className="jwh-absen-tkbm-area-head">
                  <strong>TKBM WH-CE</strong>
                  <span className="jwh-person-meta">Area WH-CE</span>
                </div>
                <div className="jwh-absen-stepper" role="group" aria-label="Jumlah TKBM WH-CE">
                  <button
                    type="button"
                    className="jwh-absen-step-btn"
                    disabled={isFormLocked}
                    aria-label="Kurangi TKBM WH-CE"
                    onClick={() => {
                      onTaptic('tap');
                      updateTkbmWhCe(tkbmWhCe - 1);
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    inputMode="numeric"
                    disabled={isFormLocked}
                    aria-label="Jumlah TKBM WH-CE"
                    className="jwh-absen-step-input"
                    value={tkbmWhCe}
                    onChange={(e) => {
                      const parsed = Number.parseInt(e.target.value, 10);
                      updateTkbmWhCe(Number.isNaN(parsed) ? 0 : parsed);
                    }}
                  />
                  <button
                    type="button"
                    className="jwh-absen-step-btn"
                    disabled={isFormLocked}
                    aria-label="Tambah TKBM WH-CE"
                    onClick={() => {
                      onTaptic('tap');
                      updateTkbmWhCe(tkbmWhCe + 1);
                    }}
                  >
                    +
                  </button>
                </div>
                <input
                  type="text"
                  className="jwh-absen-input jwh-absen-tkbm-note-input"
                  disabled={isFormLocked}
                  aria-label="Catatan TKBM WH-CE"
                  value={tkbmNoteWhCe}
                  onChange={(e) => setTkbmNoteWhCe(e.target.value)}
                  placeholder="Catatan WH-CE (opsional)..."
                  maxLength={140}
                />
              </div>
            </div>

            <input
              type="text"
              className="jwh-absen-input"
              disabled={isFormLocked}
              aria-label="Catatan TKBM Semua WH"
              value={tkbmNote}
              onChange={(e) => setTkbmNote(e.target.value)}
              placeholder="Catatan Umum / Semua WH (opsional)..."
              maxLength={160}
            />
          </div>

          {/* Employee Roll Call List */}
          <div className="jwh-surface-card">
            <div className="jwh-section-head">
              <div style={{ minWidth: 0 }}>
                <h3 className="jwh-absen-card-title">
                  Daftar Karyawan {getAttendanceShiftShortLabel(attShift)}
                </h3>
                <p className="jwh-section-sub">
                  {entries.length} personel terdaftar · {summary.unmarked} belum ditandai
                </p>
              </div>
              <div className="jwh-head-actions">
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  disabled={entries.length === 0 || isFormLocked}
                  onClick={handleMarkAllPresent}
                >
                  Tandai Semua Hadir
                </button>
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  disabled={isFormLocked}
                  onClick={() => {
                    onTaptic('tap');
                    setShowBackupPicker((prev) => !prev);
                  }}
                >
                  {showBackupPicker ? 'Tutup Backup' : '+ Tambah Backup'}
                </button>
              </div>
            </div>

            {showBackupPicker && !isFormLocked ? (
              <div className="jwh-absen-backup-box">
                <input
                  type="search"
                  className="jwh-absen-input"
                  value={backupQuery}
                  onChange={(e) => setBackupQuery(e.target.value)}
                  placeholder="Cari personel backup dari grup lain..."
                />
                <div className="jwh-candidate-wrap">
                  {backupCandidates.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="jwh-filter-pill"
                      onClick={() => handleAddBackup(p.id)}
                    >
                      + {p.name} ({p.group})
                    </button>
                  ))}
                  {backupCandidates.length === 0 ? (
                    <span className="jwh-section-sub">Tidak ada kandidat backup tersisa.</span>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="jwh-absen-list-controls">
              <div className="jwh-filter-row" role="group" aria-label="Filter tampilan area absen">
                {(
                  [
                    { id: 'ALL' as AreaViewFilter, label: 'Semua' },
                    { id: 'WH-A' as AreaViewFilter, label: 'WH-A' },
                    { id: 'WH-CE' as AreaViewFilter, label: 'WH-CE' },
                    { id: 'LEAD' as AreaViewFilter, label: 'SPV & Leader' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="jwh-filter-pill"
                    aria-pressed={areaFilter === f.id}
                    onClick={() => {
                      onTaptic('tap');
                      setAreaFilter(f.id);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                className="jwh-absen-input"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Cari nama karyawan di shift ini..."
              />
            </div>

            {filteredEntries.length === 0 ? (
              <div className="jwh-absen-empty">
                <strong>Tidak ada karyawan terjadwal pada tampilan ini</strong>
                <p className="jwh-section-sub">
                  Jika tanggal ini libur bersama atau ada lembur, gunakan tombol &quot;+ Tambah Backup&quot; dan tetap simpan jumlah TKBM bila ada.
                </p>
              </div>
            ) : (
              <div className="jwh-absen-emp-list">
                {filteredEntries.map((entry) => {
                  const showNote =
                    Boolean(openNoteIds[entry.personId]) ||
                    Boolean(entry.note.trim()) ||
                    (entry.status !== '' && entry.status !== 'H');
                  return (
                    <div key={entry.personId} className="jwh-absen-emp-row">
                      <div className="jwh-absen-emp-top">
                        <div className="jwh-absen-emp-info">
                          <span className="jwh-absen-emp-name">
                            {entry.name}
                            {entry.isBackup ? (
                              <span className="badge badge-amber jwh-absen-backup-tag">Backup</span>
                            ) : null}
                          </span>
                          <span className="jwh-person-meta">
                            {entry.position} · {entry.warehouse} · {entry.group}
                          </span>
                        </div>
                        <div className="jwh-absen-emp-utils">
                          <button
                            type="button"
                            className="jwh-absen-note-toggle"
                            aria-expanded={showNote}
                            onClick={() =>
                              setOpenNoteIds((prev) => ({
                                ...prev,
                                [entry.personId]: !showNote,
                              }))
                            }
                          >
                            Catatan
                          </button>
                          {entry.isBackup ? (
                            <button
                              type="button"
                              className="jwh-absen-remove-btn"
                              disabled={isFormLocked}
                              aria-label={`Hapus backup ${entry.name}`}
                              onClick={() => handleRemoveBackup(entry.personId)}
                            >
                              Hapus
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="jwh-absen-status-group" role="group" aria-label={`Status absen ${entry.name}`}>
                        {ATTENDANCE_STATUS_LIST.map((st) => {
                          const active = entry.status === st.code;
                          return (
                            <button
                              key={st.code}
                              type="button"
                              disabled={isFormLocked}
                              className={`jwh-absen-status-btn ${statusBtnToneClass(st.code)}`}
                              aria-pressed={active}
                              title={st.label}
                              onClick={() => handleSetEntryStatus(entry.personId, st.code)}
                            >
                              <span>{st.shortLabel}</span>
                              <span className="jwh-absen-status-sub">{st.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {showNote ? (
                        <input
                          type="text"
                          disabled={isFormLocked}
                          className="jwh-absen-input jwh-absen-note-input"
                          value={entry.note}
                          onChange={(e) => handleSetEntryNote(entry.personId, e.target.value)}
                          placeholder="Keterangan singkat (misal: telat 15 mnt, surat dokter)..."
                          maxLength={140}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Final Lock Toggle (iOS Switch, default checked on new drafts) */}
            <label className="jwh-ios-switch-row">
              <div className="jwh-ios-switch-copy">
                <strong className="jwh-ios-switch-title">Otomatis Kunci Final Shift & Data</strong>
                <span className="jwh-section-sub">
                  Aktif otomatis saat disimpan. Hilangkan centang bila absensi masih sementara.
                </span>
              </div>
              <span className="jwh-ios-switch">
                <input
                  type="checkbox"
                  className="jwh-ios-switch-input"
                  checked={manualLocked}
                  disabled={isFormLocked}
                  onChange={(e) => {
                    onTaptic('toggle');
                    setManualLocked(e.target.checked);
                  }}
                />
                <span className="jwh-ios-switch-track" aria-hidden="true">
                  <span className="jwh-ios-switch-thumb" />
                </span>
              </span>
            </label>

            {/* Action Bar */}
            <div className="jwh-absen-action-bar">
              <button
                type="button"
                className="dh-btn dh-btn-primary jwh-absen-save-btn"
                disabled={saving || isFormLocked}
                onClick={() => void handleSaveAttendance()}
              >
                {saving ? 'Menyimpan...' : 'Simpan Absensi Shift'}
              </button>
              <button
                type="button"
                className="dh-btn"
                onClick={() => void handleCopyWhatsappReport()}
              >
                Salin Laporan WA
              </button>
              <button
                type="button"
                className="dh-btn"
                disabled={exporting}
                onClick={() => void handleExportCurrentShift()}
              >
                Export Shift (.xlsx)
              </button>
            </div>
          </div>

          {/* Audit Log Card */}
          {savedRecord?.auditLog && savedRecord.auditLog.length > 0 ? (
            <div className="jwh-surface-card">
              <div className="jwh-section-head">
                <div>
                  <h3 className="jwh-absen-card-title">Log Audit Perubahan Shift</h3>
                  <p className="jwh-section-sub">
                    Riwayat petugas dan waktu revisi untuk {formatDateIdShort(savedRecord.dateIso)} · {getAttendanceShiftShortLabel(savedRecord.shiftCode)}.
                  </p>
                </div>
                <span className="badge badge-neutral">{savedRecord.auditLog.length} aktivitas</span>
              </div>

              <div className="jwh-absen-audit-list">
                {savedRecord.auditLog.map((item) => (
                  <div key={`${item.revision}-${item.at}`} className="jwh-absen-audit-row">
                    <div className="jwh-absen-audit-head">
                      <div className="jwh-absen-toolbar-badges">
                        <span className="badge badge-neutral">#{item.revision}</span>
                        <span className={`badge ${formatAuditActionBadgeClass(item.action)}`}>
                          {formatAuditActionLabel(item.action)}
                        </span>
                        <strong className="jwh-absen-audit-actor">{item.actor}</strong>
                      </div>
                      <span className="jwh-person-meta">{item.atWib || formatUpdatedAtShort(item.at)}</span>
                    </div>
                    <div className="jwh-absen-audit-summary">{item.summaryText}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Monthly History */}
          <div className="jwh-surface-card">
            <div className="jwh-section-head">
              <div>
                <h3 className="jwh-absen-card-title">Riwayat Tersimpan ({monthKey})</h3>
                <p className="jwh-section-sub">
                  {monthLoading
                    ? 'Memuat riwayat bulan ini...'
                    : `${sortedMonthRecords.length} shift tersimpan`}
                </p>
              </div>
              {sortedMonthRecords.length > 0 ? (
                <div className="jwh-head-actions">
                  {isMaster && sheetsConnected ? (
                    <button
                      type="button"
                      className="dh-btn jwh-compact-btn"
                      disabled={resyncingAll}
                      onClick={() => void handleResyncAllMonthRecords()}
                    >
                      {resyncingAll ? 'Menyinkronkan...' : 'Sync Semua Shift Bulan Ini'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    onClick={() => {
                      onTaptic('tap');
                      setAbsenView('rekap');
                    }}
                  >
                    Lihat Rekap Visual
                  </button>
                </div>
              ) : null}
            </div>

            {sortedMonthRecords.length === 0 ? (
              <p className="jwh-section-sub">
                Belum ada absensi tersimpan pada bulan {monthKey}.
              </p>
            ) : (
              <div className="jwh-absen-history-list">
                {sortedMonthRecords.map((rec) => {
                  const recSplit = resolveRecordTkbmAreaSplit(rec);
                  const recLock = isShiftRecordLocked(rec, autoLockHours);
                  const splitText =
                    recSplit.tkbmWhA > 0 || recSplit.tkbmWhCe > 0
                      ? ` (A:${recSplit.tkbmWhA} CE:${recSplit.tkbmWhCe})`
                      : '';
                  const combinedNote = formatCombinedTkbmNote(rec);
                  const isConfirmingDel = confirmDeleteKey === rec.recordKey;
                  const isDeletingRow = deletingKey === rec.recordKey;
                  return (
                    <div key={rec.recordKey} className="jwh-absen-history-row">
                      <div className="jwh-absen-history-meta">
                        <div className="jwh-absen-history-title">
                          <strong>
                            {formatDateIdShort(rec.dateIso)} · {getAttendanceShiftShortLabel(rec.shiftCode)}
                          </strong>
                          <span className="badge badge-neutral">Rev #{rec.revision || 1}</span>
                          {recLock.locked ? (
                            <span className="badge badge-amber">
                              {recLock.reason === 'manual' ? 'Final' : 'Terkunci'}
                            </span>
                          ) : null}
                        </div>
                        <span className="jwh-person-meta">
                          Hadir {rec.summary.H}/{rec.summary.total} · TKBM {rec.tkbmCount} org{splitText} · {rec.updatedBy || rec.submittedBy || '-'}
                        </span>
                        {combinedNote ? (
                          <span className="jwh-person-meta jwh-absen-history-note">
                            Catatan TKBM: {combinedNote}
                          </span>
                        ) : null}
                      </div>
                      <div className="jwh-head-actions">
                        {isMaster ? (
                          <>
                            <span
                              className={`badge ${
                                rec.sheetsSyncStatus === 'synced'
                                  ? 'badge-emerald'
                                  : rec.sheetsSyncStatus === 'failed'
                                    ? 'badge-danger'
                                    : 'badge-neutral'
                              }`}
                            >
                              {rec.sheetsSyncStatus === 'synced'
                                ? 'Synced'
                                : rec.sheetsSyncStatus === 'failed'
                                  ? 'Gagal Sync'
                                  : 'Cloud'}
                            </span>
                            {sheetsConnected && rec.sheetsSyncStatus !== 'synced' ? (
                              <button
                                type="button"
                                className="dh-btn jwh-compact-btn"
                                disabled={resyncingKey === rec.recordKey}
                                onClick={() => void handleResyncRecord(rec.recordKey)}
                              >
                                {resyncingKey === rec.recordKey ? 'Sync...' : 'Sync Sheets'}
                              </button>
                            ) : null}
                            {isConfirmingDel ? (
                              <>
                                <button
                                  type="button"
                                  className="dh-btn jwh-compact-btn jwh-danger-btn"
                                  disabled={isDeletingRow}
                                  onClick={() => void handleDeleteRecord(rec.recordKey)}
                                >
                                  {isDeletingRow ? 'Menghapus...' : 'Yakin Hapus?'}
                                </button>
                                <button
                                  type="button"
                                  className="dh-btn jwh-compact-btn"
                                  disabled={isDeletingRow}
                                  onClick={() => setConfirmDeleteKey('')}
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="dh-btn jwh-compact-btn jwh-danger-btn"
                                disabled={isDeletingRow}
                                onClick={() => {
                                  onTaptic('tap');
                                  setConfirmDeleteKey(rec.recordKey);
                                }}
                              >
                                Hapus
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="badge badge-emerald">Tersimpan</span>
                        )}
                        <button
                          type="button"
                          className="dh-btn jwh-compact-btn"
                          onClick={() => {
                            onTaptic('tap');
                            setAttDate(rec.dateIso);
                            setAttShift(rec.shiftCode);
                          }}
                        >
                          Buka
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}

      {/* SUB-VIEW 2: REKAP BULANAN VISUAL */}
      {absenView === 'rekap' ? (
        <>
          <div className="jwh-surface-card jwh-absen-context-card">
            <div className="jwh-section-head">
              <div>
                <span className="jwh-overview-kicker">Analitik Kehadiran & TKBM</span>
                <h3 className="jwh-absen-card-title">Dashboard Rekap Bulanan Visual ({monthKey})</h3>
                <p className="jwh-section-sub">
                  {monthLoading
                    ? 'Memuat data bulan ini...'
                    : `${analytics.recordedShiftsCount} shift tersimpan · ${analytics.markedEntriesTotal} status karyawan tercatat`}
                </p>
              </div>
              <button
                type="button"
                className="dh-btn jwh-compact-btn"
                disabled={exporting || monthRecords.length === 0}
                onClick={() => void handleExportMonth()}
              >
                Export Excel
              </button>
            </div>

            <div className="jwh-rekap-month-bar">
              <button
                type="button"
                className="dh-btn jwh-compact-btn"
                onClick={() => {
                  onTaptic('tap');
                  setAttDate(`${shiftMonthKey(monthKey, -1)}-01`);
                  setSelectedTrendDate('');
                }}
              >
                &lt; Bulan Sebelumnya
              </button>
              <input
                type="month"
                aria-label="Pilih bulan rekap absensi"
                className="jwh-absen-input jwh-rekap-month-input"
                value={monthKey}
                onChange={(e) => {
                  if (e.target.value && /^\d{4}-\d{2}$/.test(e.target.value)) {
                    setAttDate(`${e.target.value}-01`);
                    setSelectedTrendDate('');
                  }
                }}
              />
              <button
                type="button"
                className="dh-btn jwh-compact-btn"
                onClick={() => {
                  onTaptic('tap');
                  setAttDate(`${shiftMonthKey(monthKey, 1)}-01`);
                  setSelectedTrendDate('');
                }}
              >
                Bulan Berikutnya &gt;
              </button>
            </div>

            <div className="jwh-rekap-kpi-grid">
              <div className="jwh-rekap-kpi-card is-h">
                <span className="jwh-absen-kpi-label">Kehadiran Efektif</span>
                <strong className="jwh-rekap-kpi-val">{analytics.overallAttendancePct}%</strong>
                <span className="jwh-person-meta">
                  {analytics.presentTotal}/{analytics.markedEntriesTotal} hadir + telat
                </span>
              </div>
              <div className="jwh-rekap-kpi-card is-t">
                <span className="jwh-absen-kpi-label">Tepat Waktu</span>
                <strong className="jwh-rekap-kpi-val">{analytics.punctualPct}%</strong>
                <span className="jwh-person-meta">
                  Telat {analytics.lateTotal} · Alpha {analytics.alphaTotal}
                </span>
              </div>
              <div className="jwh-rekap-kpi-card is-i">
                <span className="jwh-absen-kpi-label">Shift Tersimpan</span>
                <strong className="jwh-rekap-kpi-val">{analytics.recordedShiftsCount}</strong>
                <span className="jwh-person-meta">
                  Izin/Sakit/Cuti {analytics.leaveTotal}
                </span>
              </div>
              <div className="jwh-rekap-kpi-card is-tkbm">
                <span className="jwh-absen-kpi-label">Total TKBM Bulan Ini</span>
                <strong className="jwh-rekap-kpi-val">{analytics.tkbmTotal} org</strong>
                <span className="jwh-person-meta">
                  WH-A {analytics.tkbmWhATotal} · WH-CE {analytics.tkbmWhCeTotal}
                  {analytics.tkbmUnassignedTotal > 0 ? ` · Umum ${analytics.tkbmUnassignedTotal}` : ''}
                  {` · Rata-rata ${analytics.avgTkbmPerShift}/shift`}
                </span>
              </div>
            </div>
          </div>

          {analytics.recordedShiftsCount === 0 ? (
            <div className="jwh-surface-card jwh-absen-empty">
              <strong>Belum ada data absensi pada bulan {monthKey}</strong>
              <p className="jwh-section-sub">
                Simpan minimal satu shift di tab Input Absen agar grafik kehadiran per grup dan tren TKBM harian tampil otomatis.
              </p>
              <div>
                <button
                  type="button"
                  className="dh-btn dh-btn-primary jwh-compact-btn"
                  onClick={() => setAbsenView('input')}
                >
                  Ke Input Absen
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Attendance per Group & Warehouse */}
              <div className="jwh-surface-card jwh-absen-context-card">
                <div>
                  <h3 className="jwh-absen-card-title">Persentase Kehadiran per Gudang & Grup</h3>
                  <p className="jwh-section-sub">
                    Perbandingan kedisiplinan WH-A, WH-CE, serta setiap grup kerja sepanjang {monthKey}.
                  </p>
                </div>

                <div className="jwh-rekap-wh-grid">
                  {analytics.warehouseMetrics.map((wh) => (
                    <div key={wh.warehouse} className="jwh-rekap-wh-card">
                      <div className="jwh-rekap-wh-head">
                        <strong>{wh.warehouse}</strong>
                        <span className="jwh-rekap-wh-pct">{wh.attendancePct}%</span>
                      </div>
                      <div className="jwh-group-bar-track" aria-hidden="true">
                        {wh.markedTotal > 0 ? (
                          <>
                            <span
                              className="jwh-group-bar-seg is-h"
                              style={{ width: `${(wh.H / wh.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-t"
                              style={{ width: `${(wh.T / wh.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-i"
                              style={{ width: `${(wh.ISC / wh.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-a"
                              style={{ width: `${(wh.A / wh.markedTotal) * 100}%` }}
                            />
                          </>
                        ) : null}
                      </div>
                      <div className="jwh-person-meta">
                        Hadir {wh.H} · Telat {wh.T} · I/S/C {wh.ISC} · Alpha {wh.A}
                      </div>
                      <div className="jwh-person-meta">
                        <strong>Total TKBM Area: {wh.tkbmTotal} org</strong>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="jwh-group-bar-list">
                  {analytics.groupMetrics.map((g) => (
                    <div key={g.group} className="jwh-group-bar-row">
                      <div className="jwh-group-bar-head">
                        <strong>{g.group}</strong>
                        <span className="jwh-person-meta">
                          <strong>{g.attendancePct}%</strong> hadir · H:{g.H} T:{g.T} I/S/C:{g.ISC} A:{g.A}
                        </span>
                      </div>
                      <div className="jwh-group-bar-track" aria-label={`Persentase kehadiran ${g.group} ${g.attendancePct}%`}>
                        {g.markedTotal > 0 ? (
                          <>
                            <span
                              className="jwh-group-bar-seg is-h"
                              style={{ width: `${(g.H / g.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-t"
                              style={{ width: `${(g.T / g.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-i"
                              style={{ width: `${(g.ISC / g.markedTotal) * 100}%` }}
                            />
                            <span
                              className="jwh-group-bar-seg is-a"
                              style={{ width: `${(g.A / g.markedTotal) * 100}%` }}
                            />
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="jwh-rekap-legend">
                  <span className="jwh-rekap-legend-item"><i className="is-h" /> Hadir</span>
                  <span className="jwh-rekap-legend-item"><i className="is-t" /> Telat</span>
                  <span className="jwh-rekap-legend-item"><i className="is-i" /> Izin / Sakit / Cuti</span>
                  <span className="jwh-rekap-legend-item"><i className="is-a" /> Alpha</span>
                </div>
              </div>

              {/* Daily TKBM Trend Stacked Bar Chart */}
              <div className="jwh-surface-card jwh-absen-context-card">
                <div className="jwh-section-head">
                  <div>
                    <h3 className="jwh-absen-card-title">Tren TKBM Harian</h3>
                    <p className="jwh-section-sub">
                      Ketuk batang tanggal untuk melihat rincian TKBM WH-A dan WH-CE pada hari tersebut.
                    </p>
                  </div>
                  {analytics.peakTkbmDay ? (
                    <span className="badge badge-cobalt">
                      Puncak: {formatDateIdShort(analytics.peakTkbmDay.dateIso)} ({analytics.peakTkbmDay.total} org)
                    </span>
                  ) : null}
                </div>

                <div className="jwh-rekap-legend">
                  <span className="jwh-rekap-legend-item"><i className="is-wha" /> WH-A</span>
                  <span className="jwh-rekap-legend-item"><i className="is-whce" /> WH-CE</span>
                  {analytics.tkbmUnassignedTotal > 0 ? (
                    <span className="jwh-rekap-legend-item"><i className="is-unassigned" /> Belum Dipecah</span>
                  ) : null}
                </div>

                <div className="jwh-tkbm-chart-scroll">
                  <div className="jwh-tkbm-chart" role="group" aria-label="Grafik batang tren TKBM harian">
                    {analytics.dailyTkbmSeries.map((pt) => {
                      const isActive = activeTrendPoint?.dateIso === pt.dateIso;
                      const heightPct = pt.totalTkbm > 0 ? Math.max(10, (pt.totalTkbm / maxDailyTkbm) * 100) : 0;
                      const whAPct = pt.totalTkbm > 0 ? (pt.whATkbm / pt.totalTkbm) * 100 : 0;
                      const whCePct = pt.totalTkbm > 0 ? (pt.whCeTkbm / pt.totalTkbm) * 100 : 0;
                      const unassignedPct = pt.totalTkbm > 0 ? (pt.unassignedTkbm / pt.totalTkbm) * 100 : 0;
                      return (
                        <button
                          key={pt.dateIso}
                          type="button"
                          className={`jwh-tkbm-bar-col ${isActive ? 'is-active' : ''}`}
                          aria-pressed={isActive}
                          onClick={() => {
                            onTaptic('tap');
                            setSelectedTrendDate(pt.dateIso);
                          }}
                        >
                          <span className="jwh-tkbm-bar-val">{pt.totalTkbm}</span>
                          <div className="jwh-tkbm-bar-area">
                            <div className="jwh-tkbm-bar-stack" style={{ height: `${heightPct}%` }}>
                              {pt.unassignedTkbm > 0 ? (
                                <span className="jwh-tkbm-bar-seg is-unassigned" style={{ height: `${unassignedPct}%` }} />
                              ) : null}
                              {pt.whCeTkbm > 0 ? (
                                <span className="jwh-tkbm-bar-seg is-whce" style={{ height: `${whCePct}%` }} />
                              ) : null}
                              {pt.whATkbm > 0 ? (
                                <span className="jwh-tkbm-bar-seg is-wha" style={{ height: `${whAPct}%` }} />
                              ) : null}
                            </div>
                          </div>
                          <span className="jwh-tkbm-bar-day">{pt.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeTrendPoint ? (
                  <div className="jwh-tkbm-day-detail">
                    <div className="jwh-absen-history-meta">
                      <strong>{formatDateIdLong(activeTrendPoint.dateIso)}</strong>
                      <span className="jwh-person-meta">
                        Total TKBM {activeTrendPoint.totalTkbm} org (WH-A {activeTrendPoint.whATkbm} · WH-CE {activeTrendPoint.whCeTkbm}
                        {activeTrendPoint.unassignedTkbm > 0 ? ` · Belum Dipecah ${activeTrendPoint.unassignedTkbm}` : ''})
                      </span>
                      <span className="jwh-person-meta">
                        {activeTrendPoint.shiftsRecorded} shift tercatat · {activeTrendPoint.presentEmployees} karyawan masuk
                      </span>
                    </div>
                    <button
                      type="button"
                      className="dh-btn dh-btn-primary jwh-compact-btn"
                      onClick={() => {
                        onTaptic('tap');
                        setAttDate(activeTrendPoint.dateIso);
                        setAbsenView('input');
                      }}
                    >
                      Buka Tanggal Ini di Input Absen
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Attention Employees */}
              <div className="jwh-surface-card jwh-absen-context-card">
                <div>
                  <h3 className="jwh-absen-card-title">Daftar Perhatian Kehadiran</h3>
                  <p className="jwh-section-sub">
                    Personel dengan catatan Alpha, Telat 2+ kali, atau Izin/Sakit 2+ kali di bulan {monthKey}.
                  </p>
                </div>

                {analytics.attentionEmployees.length === 0 ? (
                  <div className="jwh-absen-ok">
                    Seluruh personel tercatat disiplin tanpa Alpha atau ketidakhadiran berulang pada bulan ini.
                  </div>
                ) : (
                  <div className="jwh-rekap-attention-list">
                    {analytics.attentionEmployees.map((emp) => (
                      <div key={emp.personId} className="jwh-rekap-attention-row">
                        <div className="jwh-absen-history-meta">
                          <strong>{emp.name}</strong>
                          <span className="jwh-person-meta">
                            {emp.warehouse} · {emp.group}
                          </span>
                        </div>
                        <div className="jwh-absen-toolbar-badges">
                          {emp.A > 0 ? <span className="badge badge-danger">Alpha {emp.A}</span> : null}
                          {emp.T > 0 ? <span className="badge badge-amber">Telat {emp.T}</span> : null}
                          {emp.I + emp.S > 0 ? (
                            <span className="badge badge-cobalt">Izin/Sakit {emp.I + emp.S}</span>
                          ) : null}
                          <span className="badge badge-emerald">Hadir {emp.H}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      ) : null}

      {/* SUB-VIEW 3: KELOLA JADWAL SPV */}
      {absenView === 'jadwal' ? (
        <>
          {/* Active Schedule Status Card */}
          <div className="jwh-surface-card jwh-absen-context-card">
            <div className="jwh-section-head">
              <div>
                <span className="jwh-overview-kicker">Manajemen Jadwal Langsung</span>
                <h3 className="jwh-absen-card-title">{dataset.label}</h3>
                <p className="jwh-section-sub">
                  {dataset.people.length} personel · {dataset.dates.length} hari ({dataset.dates[0] || '-'} s/d {dataset.dates[dataset.dates.length - 1] || '-'})
                </p>
                {cloudScheduleUpdatedAt ? (
                  <p className="jwh-person-meta">
                    Pembaruan Cloud terakhir: {formatUpdatedAtShort(cloudScheduleUpdatedAt)}
                  </p>
                ) : null}
              </div>
              <span className={`badge ${isCustomCloudSchedule ? 'badge-cobalt' : 'badge-neutral'}`}>
                {isCustomCloudSchedule ? 'Jadwal Cloud Aktif' : 'Jadwal Bawaan Portal'}
              </span>
            </div>

            {isCustomCloudSchedule ? (
              <div className="jwh-absen-lock-actions">
                {!confirmResetOpen ? (
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    disabled={importBusy}
                    onClick={() => {
                      onTaptic('tap');
                      setConfirmResetOpen(true);
                    }}
                  >
                    Kembalikan ke Jadwal Bawaan
                  </button>
                ) : (
                  <div className="jwh-sched-reset-confirm">
                    <span className="jwh-section-sub">
                      Yakin menghapus jadwal Cloud kustom dan kembali ke jadwal bawaan portal?
                    </span>
                    <div className="jwh-head-actions">
                      <button
                        type="button"
                        className="dh-btn jwh-compact-btn"
                        disabled={importBusy}
                        onClick={() => setConfirmResetOpen(false)}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="dh-btn dh-btn-primary jwh-compact-btn"
                        disabled={importBusy}
                        onClick={() => void handleResetToDefaultSchedule()}
                      >
                        {importBusy ? 'Mereset...' : 'Ya, Reset ke Bawaan'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Card 1: Quick Correction & Swap */}
          <div className="jwh-surface-card jwh-absen-context-card">
            <div>
              <h3 className="jwh-absen-card-title">Koreksi Cepat & Tukar Shift Mendadak</h3>
              <p className="jwh-section-sub">
                Perubahan diterbitkan langsung ke seluruh tampilan Portal Jadwal WH tanpa perlu membuka Ditya Hub pribadi.
              </p>
            </div>

            <div className="jwh-filter-row" role="group" aria-label="Mode koreksi jadwal">
              <button
                type="button"
                className="jwh-filter-pill"
                aria-pressed={patchMode === 'single'}
                onClick={() => {
                  onTaptic('tap');
                  setPatchMode('single');
                }}
              >
                Ubah Shift Personel
              </button>
              <button
                type="button"
                className="jwh-filter-pill"
                aria-pressed={patchMode === 'swap'}
                onClick={() => {
                  onTaptic('tap');
                  setPatchMode('swap');
                }}
              >
                Tukar Shift 2 Personel
              </button>
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-sched-search" className="jwh-absen-label">
                Filter Nama Personel (opsional)
              </label>
              <input
                id="jwh-sched-search"
                type="search"
                className="jwh-absen-input"
                value={patchPersonQuery}
                onChange={(e) => setPatchPersonQuery(e.target.value)}
                placeholder="Ketik nama, grup, atau warehouse..."
              />
            </div>

            {patchMode === 'single' ? (
              <div className="jwh-sched-grid">
                <div className="jwh-absen-field jwh-sched-span-2">
                  <label htmlFor="jwh-sched-person" className="jwh-absen-label">
                    Personel
                  </label>
                  <select
                    id="jwh-sched-person"
                    className="jwh-absen-input"
                    value={patchPersonId}
                    onChange={(e) => setPatchPersonId(e.target.value)}
                  >
                    {filteredSchedulePeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.warehouse} · {p.group})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="jwh-absen-field">
                  <label htmlFor="jwh-sched-start" className="jwh-absen-label">
                    Dari Tanggal
                  </label>
                  <select
                    id="jwh-sched-start"
                    className="jwh-absen-input"
                    value={patchStartDate}
                    onChange={(e) => {
                      setPatchStartDate(e.target.value);
                      if (e.target.value > patchEndDate) setPatchEndDate(e.target.value);
                    }}
                  >
                    {dataset.dates.map((iso) => (
                      <option key={iso} value={iso}>
                        {formatDateIdShort(iso)} ({iso})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="jwh-absen-field">
                  <label htmlFor="jwh-sched-end" className="jwh-absen-label">
                    Sampai Tanggal
                  </label>
                  <select
                    id="jwh-sched-end"
                    className="jwh-absen-input"
                    value={patchEndDate}
                    onChange={(e) => setPatchEndDate(e.target.value)}
                  >
                    {dataset.dates.map((iso) => (
                      <option key={iso} value={iso}>
                        {formatDateIdShort(iso)} ({iso})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="jwh-absen-field jwh-sched-span-2">
                  <label htmlFor="jwh-sched-code" className="jwh-absen-label">
                    Kode Shift Baru
                  </label>
                  <select
                    id="jwh-sched-code"
                    className="jwh-absen-input"
                    value={patchShiftCode}
                    onChange={(e) => setPatchShiftCode(e.target.value as ShiftCode)}
                  >
                    {QUICK_SHIFT_OPTIONS.map((code) => {
                      const meta = getShiftMeta(code);
                      return (
                        <option key={code} value={code}>
                          {meta.shortLabel} - {meta.title} ({meta.hours})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="jwh-sched-span-2">
                  <button
                    type="button"
                    className="dh-btn"
                    onClick={handleQueueSinglePatch}
                  >
                    + Tambah ke Antrean Revisi
                  </button>
                </div>
              </div>
            ) : (
              <div className="jwh-sched-grid">
                <div className="jwh-absen-field">
                  <label htmlFor="jwh-swap-a" className="jwh-absen-label">
                    Personel Pertama
                  </label>
                  <select
                    id="jwh-swap-a"
                    className="jwh-absen-input"
                    value={swapPersonAId}
                    onChange={(e) => setSwapPersonAId(e.target.value)}
                  >
                    {filteredSchedulePeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.shifts[swapDateIso] || '-'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="jwh-absen-field">
                  <label htmlFor="jwh-swap-b" className="jwh-absen-label">
                    Personel Kedua
                  </label>
                  <select
                    id="jwh-swap-b"
                    className="jwh-absen-input"
                    value={swapPersonBId}
                    onChange={(e) => setSwapPersonBId(e.target.value)}
                  >
                    {filteredSchedulePeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.shifts[swapDateIso] || '-'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="jwh-absen-field jwh-sched-span-2">
                  <label htmlFor="jwh-swap-date" className="jwh-absen-label">
                    Tanggal Tukar Shift
                  </label>
                  <select
                    id="jwh-swap-date"
                    className="jwh-absen-input"
                    value={swapDateIso}
                    onChange={(e) => setSwapDateIso(e.target.value)}
                  >
                    {dataset.dates.map((iso) => (
                      <option key={iso} value={iso}>
                        {formatDateIdShort(iso)} ({iso})
                      </option>
                    ))}
                  </select>
                </div>

                {swapPersonA && swapPersonB ? (
                  <div className="jwh-sched-preview-box jwh-sched-span-2">
                    <span className="jwh-person-meta">
                      <strong>{swapPersonA.name}:</strong> {swapPersonA.shifts[swapDateIso] || '-'} -&gt; {swapPersonB.shifts[swapDateIso] || '-'}
                      {' · '}
                      <strong>{swapPersonB.name}:</strong> {swapPersonB.shifts[swapDateIso] || '-'} -&gt; {swapPersonA.shifts[swapDateIso] || '-'}
                    </span>
                  </div>
                ) : null}

                <div className="jwh-sched-span-2">
                  <button
                    type="button"
                    className="dh-btn"
                    onClick={handleQueueSwapPatch}
                  >
                    + Tambah Tukar Shift ke Antrean
                  </button>
                </div>
              </div>
            )}

            {queuedPatches.length > 0 ? (
              <div className="jwh-sched-queue-box">
                <div className="jwh-section-head">
                  <strong>Antrean Revisi ({queuedPatches.length})</strong>
                  <button
                    type="button"
                    className="jwh-absen-remove-btn"
                    onClick={() => setQueuedPatches([])}
                  >
                    Bersihkan
                  </button>
                </div>

                <div className="jwh-sched-patch-list">
                  {queuedPatches.map((patch) => (
                    <div key={patch.id} className="jwh-sched-patch-row">
                      <div className="jwh-absen-history-meta">
                        <strong>{patch.personName}</strong>
                        <span className="jwh-person-meta">
                          {patch.startDate === patch.endDate
                            ? formatDateIdShort(patch.startDate)
                            : `${formatDateIdShort(patch.startDate)} s/d ${formatDateIdShort(patch.endDate)}`}
                          {' · '}
                          {patch.summary}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="jwh-absen-remove-btn"
                        onClick={() =>
                          setQueuedPatches((prev) => prev.filter((item) => item.id !== patch.id))
                        }
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="dh-btn dh-btn-primary jwh-absen-submit-btn"
                  disabled={publishingPatches}
                  onClick={() => void handlePublishQueuedPatches()}
                >
                  {publishingPatches ? 'Menerbitkan...' : 'Terbitkan Perubahan ke Portal WH'}
                </button>
              </div>
            ) : null}
          </div>

          {/* Card 2: Full Excel/CSV Upload or Paste */}
          <div className="jwh-surface-card jwh-absen-context-card">
            <div>
              <h3 className="jwh-absen-card-title">Upload File Excel / CSV atau Tempel Jadwal Baru</h3>
              <p className="jwh-section-sub">
                Unggah file jadwal (.xlsx, .xls, .csv, .tsv, .txt) atau tempel data tabel dari Spreadsheet untuk mengganti periode jadwal Portal WH.
              </p>
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-import-label" className="jwh-absen-label">
                Nama / Label Periode Jadwal
              </label>
              <input
                id="jwh-import-label"
                type="text"
                className="jwh-absen-input"
                value={uploadLabelDraft}
                onChange={(e) => setUploadLabelDraft(e.target.value)}
                placeholder="Contoh: Jadwal WH Februari 2027"
                maxLength={100}
              />
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-import-file" className="jwh-absen-label">
                Pilih File Excel / CSV
              </label>
              <input
                id="jwh-import-file"
                type="file"
                accept=".xlsx,.xls,.csv,.tsv,.txt"
                className="jwh-absen-input jwh-absen-file-input"
                onChange={(e) => void handleUploadScheduleFile(e)}
              />
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-import-paste" className="jwh-absen-label">
                Atau Tempel CSV / TSV dari Spreadsheet
              </label>
              <textarea
                id="jwh-import-paste"
                className="jwh-absen-input jwh-absen-textarea"
                rows={4}
                value={pasteTextDraft}
                onChange={(e) => setPasteTextDraft(e.target.value)}
                placeholder="Tempel baris header (berisi minimal 5 kolom tanggal YYYY-MM-DD / DD/MM/YYYY) beserta baris personel..."
              />
              <div>
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  onClick={handleParsePastedSchedule}
                >
                  Proses Teks Jadwal
                </button>
              </div>
            </div>

            {importParseErr ? <div className="jwh-absen-error">{importParseErr}</div> : null}

            {parsedImportDataset ? (
              <div className="jwh-sched-preview-box">
                <strong>Pratinjau Jadwal Siap Diterbitkan</strong>
                <span className="jwh-person-meta">
                  Label: <strong>{uploadLabelDraft.trim() || parsedImportDataset.label}</strong>
                </span>
                <span className="jwh-person-meta">
                  {parsedImportDataset.people.length} personel · {parsedImportDataset.dates.length} kolom tanggal (
                  {parsedImportDataset.dates[0]} s/d {parsedImportDataset.dates[parsedImportDataset.dates.length - 1]})
                </span>
                <span className="jwh-person-meta">
                  Contoh personel: {parsedImportDataset.people.slice(0, 5).map((p) => p.name).join(', ')}
                  {parsedImportDataset.people.length > 5 ? '...' : ''}
                </span>
                <div className="jwh-head-actions">
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    disabled={importBusy}
                    onClick={() => setParsedImportDataset(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary jwh-compact-btn"
                    disabled={importBusy}
                    onClick={() => void handlePublishImportedDataset()}
                  >
                    {importBusy ? 'Menerbitkan...' : 'Terbitkan Jadwal Baru ke Portal WH'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      {/* Settings / Master Admin Console Dialog */}
      <NativeDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={isMaster ? 'Konsol Admin Utama & Google Sheets' : 'Password SPV & Leader'}
        subtitle={
          isMaster
            ? 'Kelola status Testing / Live, pembersihan 3 sheet Google Sheets, webhook Apps Script, dan akses SPV.'
            : 'Perbarui password akses ruang kerja SPV dan Leader.'
        }
      >
        <div className="jwh-absen-settings-stack">
          {configLoading ? (
            <p className="jwh-section-sub">Memuat konfigurasi...</p>
          ) : !isMaster ? (
            <div className="jwh-absen-settings-box">
              <strong className="jwh-absen-card-title">Ganti Password SPV & Leader</strong>
              {configInfo?.hasEnvPassword ? (
                <p className="jwh-section-sub">
                  Password saat ini dikelola lewat konfigurasi server. Hubungi Admin Utama bila membutuhkan perubahan.
                </p>
              ) : (
                <form className="jwh-absen-auth-form" onSubmit={handleChangePassword}>
                  <input
                    type="password"
                    className="jwh-absen-input"
                    value={currPwdDraft}
                    onChange={(e) => setCurrPwdDraft(e.target.value)}
                    placeholder="Password saat ini..."
                    required
                  />
                  <input
                    type="password"
                    className="jwh-absen-input"
                    value={newPwdDraft}
                    onChange={(e) => setNewPwdDraft(e.target.value)}
                    placeholder="Password baru (min. 6 karakter)..."
                    required
                  />
                  <input
                    type="password"
                    className="jwh-absen-input"
                    value={confPwdDraft}
                    onChange={(e) => setConfPwdDraft(e.target.value)}
                    placeholder="Ulangi password baru..."
                    required
                  />
                  {pwdErr ? <div className="jwh-absen-error">{pwdErr}</div> : null}
                  {pwdMsg ? <div className="jwh-absen-ok">{pwdMsg}</div> : null}
                  <button
                    type="submit"
                    className="dh-btn dh-btn-primary jwh-compact-btn"
                    disabled={pwdBusy}
                  >
                    {pwdBusy ? 'Memperbarui...' : 'Perbarui Password'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <>
              {/* 1. Status Aplikasi (Testing vs Live) & Reset Sheets Testing */}
              <div className="jwh-absen-settings-box">
                <div className="jwh-section-head">
                  <strong className="jwh-absen-card-title">Status Aplikasi (Testing vs Live)</strong>
                  <span className={`badge ${appStatus === 'live' ? 'badge-emerald' : 'badge-amber'}`}>
                    {appStatus === 'live' ? 'LIVE' : 'TESTING'}
                  </span>
                </div>
                <p className="jwh-section-sub">
                  Selama mode <strong>TESTING</strong>, Anda dapat menghapus data uji coba sekaligus mengosongkan 3 tab Google Sheets. Ubah ke <strong>LIVE</strong> saat siap dipakai resmi agar penghapusan massal otomatis terkunci.
                </p>

                <div className="jwh-master-status-grid" role="group" aria-label="Pilih status aplikasi">
                  <button
                    type="button"
                    className={`jwh-filter-pill jwh-master-status-btn ${appStatus === 'testing' ? 'is-testing' : ''}`}
                    aria-pressed={appStatus === 'testing'}
                    disabled={statusBusy || appStatus === 'testing'}
                    onClick={() => void handleSetAppStatus('testing')}
                  >
                    Mode Testing
                  </button>
                  <button
                    type="button"
                    className={`jwh-filter-pill jwh-master-status-btn ${appStatus === 'live' ? 'is-live' : ''}`}
                    aria-pressed={appStatus === 'live'}
                    disabled={statusBusy || appStatus === 'live'}
                    onClick={() => void handleSetAppStatus('live')}
                  >
                    Mode Live
                  </button>
                </div>

                {statusErr ? <div className="jwh-absen-error">{statusErr}</div> : null}
                {statusMsg ? <div className="jwh-absen-ok">{statusMsg}</div> : null}

                {appStatus === 'testing' ? (
                  <div className="jwh-master-wipe-box">
                    <span className="jwh-absen-label">Pembersihan Data Testing & Google Sheets</span>
                    {confirmClearScope ? (
                      <div className="jwh-sched-reset-confirm">
                        <span className="jwh-section-sub">
                          {confirmClearScope === 'month'
                            ? `Yakin hapus seluruh absensi bulan ${monthKey} dari Cloud dan 3 sheet Google Sheets?`
                            : 'Yakin hapus SEMUA data testing di seluruh bulan dan kosongkan 3 tab Google Sheets (header & layout tetap rapi)?'}
                        </span>
                        <div className="jwh-head-actions">
                          <button
                            type="button"
                            className="dh-btn jwh-compact-btn jwh-danger-btn"
                            disabled={clearBusy}
                            onClick={() => void handleClearTestingData(confirmClearScope)}
                          >
                            {clearBusy ? 'Membersihkan...' : 'Ya, Hapus Sekarang'}
                          </button>
                          <button
                            type="button"
                            className="dh-btn jwh-compact-btn"
                            disabled={clearBusy}
                            onClick={() => setConfirmClearScope('')}
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="jwh-head-actions">
                        <button
                          type="button"
                          className="dh-btn jwh-compact-btn jwh-danger-btn"
                          disabled={clearBusy}
                          onClick={() => {
                            onTaptic('tap');
                            setConfirmClearScope('month');
                            setClearErr('');
                            setClearMsg('');
                          }}
                        >
                          Bersihkan Bulan Ini ({monthKey}) & Sheets
                        </button>
                        <button
                          type="button"
                          className="dh-btn jwh-compact-btn jwh-danger-btn"
                          disabled={clearBusy}
                          onClick={() => {
                            onTaptic('tap');
                            setConfirmClearScope('all');
                            setClearErr('');
                            setClearMsg('');
                          }}
                        >
                          Hapus Semua Data Testing & Kosongkan 3 Sheet
                        </button>
                      </div>
                    )}
                    {clearErr ? <div className="jwh-absen-error">{clearErr}</div> : null}
                    {clearMsg ? <div className="jwh-absen-ok">{clearMsg}</div> : null}
                  </div>
                ) : (
                  <div className="jwh-absen-ok">
                    Proteksi aktif: aplikasi berstatus LIVE sehingga penghapusan massal data & Google Sheets dikunci. Anda tetap dapat menghapus shift tertentu per baris bila perlu.
                  </div>
                )}
              </div>

              {/* 2. Koneksi Google Spreadsheets (3 Sheet Rapih) */}
              <div className="jwh-absen-settings-box">
                <div className="jwh-section-head">
                  <strong className="jwh-absen-card-title">Koneksi Google Spreadsheets (3 Sheet Rapih)</strong>
                  <span className={`badge ${configInfo?.sheetsConnected ? 'badge-emerald' : 'badge-neutral'}`}>
                    {configInfo?.sheetsConnected ? 'Terhubung' : 'Belum Terhubung'}
                  </span>
                </div>

                <div className="jwh-absen-field">
                  <label htmlFor="jwh-sheets-url" className="jwh-absen-label">
                    URL Web App Google Apps Script
                  </label>
                  <input
                    id="jwh-sheets-url"
                    type="url"
                    className="jwh-absen-input"
                    value={sheetsUrlDraft}
                    onChange={(e) => setSheetsUrlDraft(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    disabled={Boolean(configInfo?.hasEnvSheets)}
                  />
                </div>

                <div className="jwh-absen-field">
                  <label htmlFor="jwh-sheets-secret" className="jwh-absen-label">
                    Shared Secret (untuk Code.gs)
                  </label>
                  <div className="jwh-absen-inline-row">
                    <input
                      id="jwh-sheets-secret"
                      type="text"
                      readOnly
                      className="jwh-absen-input"
                      value={configInfo?.sheetsSecret || ''}
                    />
                    <button
                      type="button"
                      className="dh-btn jwh-compact-btn"
                      onClick={async () => {
                        if (!configInfo?.sheetsSecret) return;
                        try {
                          await navigator.clipboard.writeText(configInfo.sheetsSecret);
                          onToast('Shared Secret disalin.');
                        } catch {
                          onToast('Gagal menyalin secret.');
                        }
                      }}
                    >
                      Salin
                    </button>
                    {!configInfo?.hasEnvSheets ? (
                      <button
                        type="button"
                        className="dh-btn jwh-compact-btn"
                        disabled={sheetsBusy}
                        onClick={() => void handleSaveSheetsConfig(true)}
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>

                {sheetsErr ? <div className="jwh-absen-error">{sheetsErr}</div> : null}
                {sheetsMsg ? <div className="jwh-absen-ok">{sheetsMsg}</div> : null}

                <div className="jwh-head-actions">
                  {!configInfo?.hasEnvSheets ? (
                    <button
                      type="button"
                      className="dh-btn dh-btn-primary jwh-compact-btn"
                      disabled={sheetsBusy}
                      onClick={() => void handleSaveSheetsConfig(false)}
                    >
                      {sheetsBusy ? 'Menyimpan...' : 'Simpan Koneksi Sheets'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    disabled={sheetsBusy || !configInfo?.sheetsConnected}
                    onClick={() => void handleTestSheets()}
                  >
                    Tes Koneksi
                  </button>
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    onClick={() => setShowScriptGuide((prev) => !prev)}
                  >
                    {showScriptGuide ? 'Sembunyikan Panduan' : 'Panduan & Script Code.gs'}
                  </button>
                </div>

                {showScriptGuide ? (
                  <div className="jwh-absen-guide-box">
                    <ol className="jwh-absen-guide-steps">
                      <li>Script ini otomatis merapikan 3 tab: <strong>Absen_Karyawan</strong>, <strong>Absen_TKBM</strong>, dan <strong>Rekap Absensi</strong>, serta mendukung perintah <strong>Hapus Shift</strong> dan <strong>Bersihkan Data Testing</strong> langsung dari Konsol Admin Utama.</li>
                      <li>Buka Google Sheets -&gt; Ekstensi -&gt; Apps Script, hapus kode lama, lalu tempel Script Code.gs terbaru di bawah dan klik Simpan.</li>
                      <li><strong>Jika deploy baru:</strong> Deploy -&gt; New deployment -&gt; Web app -&gt; Execute as: Me -&gt; Who has access: Anyone. <strong>Jika update script lama:</strong> Deploy -&gt; Manage deployments (Kelola deployment) -&gt; ikon pensil (Edit) -&gt; Version: New version (Versi baru) -&gt; Deploy.</li>
                      <li>Salin URL Web App (.../exec) lalu klik Simpan &amp; Tes Koneksi. Setelah itu klik <strong>Sync Semua Shift Bulan Ini</strong> di tab Input Absen bila ada riwayat sebelumnya.</li>
                    </ol>
                    <pre className="jwh-absen-code-box">{appsScriptCode}</pre>
                    <button
                      type="button"
                      className="dh-btn dh-btn-primary jwh-compact-btn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(appsScriptCode);
                          onToast('Script Code.gs berhasil disalin.');
                        } catch {
                          onToast('Gagal menyalin script.');
                        }
                      }}
                    >
                      Salin Script Code.gs
                    </button>
                  </div>
                ) : null}
              </div>

              {/* 3. Kebijakan Kunci Otomatis */}
              <div className="jwh-absen-settings-box">
                <div className="jwh-section-head">
                  <strong className="jwh-absen-card-title">Kebijakan Kunci Otomatis Absensi</strong>
                  <span className="badge badge-neutral">
                    {autoLockHours === 0 ? 'Nonaktif' : `${autoLockHours} Jam`}
                  </span>
                </div>
                <p className="jwh-section-sub">
                  Absensi yang melewati batas waktu otomatis terkunci bagi SPV / Leader. Admin Utama tetap dapat langsung mengedit kapan saja.
                </p>
                <div className="jwh-absen-field">
                  <label htmlFor="jwh-policy-hours" className="jwh-absen-label">
                    Batas Waktu Kunci Otomatis
                  </label>
                  <select
                    id="jwh-policy-hours"
                    className="jwh-absen-input"
                    value={policyHoursDraft}
                    onChange={(e) => setPolicyHoursDraft(Number(e.target.value))}
                  >
                    {AUTO_LOCK_POLICY_OPTIONS.map((opt) => (
                      <option key={opt.hours} value={opt.hours}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                {policyErr ? <div className="jwh-absen-error">{policyErr}</div> : null}
                {policyMsg ? <div className="jwh-absen-ok">{policyMsg}</div> : null}
                <div>
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary jwh-compact-btn"
                    disabled={policyBusy}
                    onClick={() => void handleSaveAutoLockPolicy()}
                  >
                    {policyBusy ? 'Menyimpan...' : 'Simpan Kebijakan Kunci'}
                  </button>
                </div>
              </div>

              {/* 4. Atur / Reset Password SPV & Leader (Tanpa password lama) */}
              <div className="jwh-absen-settings-box">
                <div className="jwh-section-head">
                  <strong className="jwh-absen-card-title">Atur / Reset Password SPV & Leader</strong>
                  <span className={`badge ${configInfo?.spvConfigured ? 'badge-emerald' : 'badge-amber'}`}>
                    {configInfo?.spvConfigured ? 'Aktif' : 'Belum Diatur'}
                  </span>
                </div>
                {configInfo?.hasEnvPassword ? (
                  <p className="jwh-section-sub">
                    Password SPV saat ini dikelola lewat environment variable WH_ABSEN_PASSWORD di Cloudflare Worker.
                  </p>
                ) : (
                  <form className="jwh-absen-auth-form" onSubmit={handleChangePassword}>
                    <input
                      type="password"
                      className="jwh-absen-input"
                      value={newPwdDraft}
                      onChange={(e) => setNewPwdDraft(e.target.value)}
                      placeholder="Password SPV baru (min. 6 karakter)..."
                      required
                    />
                    <input
                      type="password"
                      className="jwh-absen-input"
                      value={confPwdDraft}
                      onChange={(e) => setConfPwdDraft(e.target.value)}
                      placeholder="Ulangi password SPV baru..."
                      required
                    />
                    {pwdErr ? <div className="jwh-absen-error">{pwdErr}</div> : null}
                    {pwdMsg ? <div className="jwh-absen-ok">{pwdMsg}</div> : null}
                    <button
                      type="submit"
                      className="dh-btn dh-btn-primary jwh-compact-btn"
                      disabled={pwdBusy}
                    >
                      {pwdBusy ? 'Menyimpan...' : 'Simpan Password SPV'}
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </NativeDialog>
    </div>
  );
};

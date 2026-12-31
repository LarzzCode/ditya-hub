import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import { formatDateIdLong, formatDateIdShort, type ScheduleDataset } from '../lib/shiftEngine';
import {
  ATTENDANCE_STATUS_LIST,
  buildAttendanceWhatsappReport,
  buildGoogleAppsScriptCode,
  buildInitialAttendanceDraft,
  changeAttendancePasswordApi,
  computeAttendanceSummary,
  exportAttendanceToXlsx,
  fetchAttendanceAuthStatus,
  fetchAttendanceConfig,
  fetchAttendanceMonth,
  getAttendanceShiftLabel,
  getAttendanceShiftShortLabel,
  getBackupCandidatePeople,
  getSpvLeaderOptions,
  loadStoredAttendanceSession,
  loginAttendanceSession,
  resyncAttendanceSheetsApi,
  saveShiftAttendanceApi,
  saveStoredAttendanceSession,
  setupAttendancePassword,
  testAttendanceSheetsConnection,
  updateAttendanceSheetsConfig,
  verifyAttendanceToken,
  type AttendanceAuthStatus,
  type AttendanceConfigInfo,
  type AttendanceEntry,
  type AttendanceSession,
  type AttendanceShiftBucket,
  type AttendanceStatusCode,
  type ShiftAttendanceRecord,
} from '../lib/warehouseAttendanceEngine';

type AreaViewFilter = 'ALL' | 'WH-A' | 'WH-CE' | 'LEAD';

interface WarehouseAttendancePanelProps {
  dataset: ScheduleDataset;
  defaultDateIso: string;
  defaultShiftBucket: AttendanceShiftBucket;
  onUnlockChange: (unlocked: boolean) => void;
  onToast: (message: string) => void;
  onTaptic: (kind: 'tap' | 'toggle' | 'success') => void;
}

function normalizeDraftSnapshot(
  dateIso: string,
  shiftCode: AttendanceShiftBucket,
  submittedBy: string,
  tkbmCount: number,
  tkbmNote: string,
  entries: AttendanceEntry[]
): string {
  return JSON.stringify({
    dateIso,
    shiftCode,
    submittedBy: submittedBy.trim(),
    tkbmCount: Math.max(0, Math.min(999, Math.round(tkbmCount || 0))),
    tkbmNote: tkbmNote.trim(),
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

export const WarehouseAttendancePanel: React.FC<WarehouseAttendancePanelProps> = ({
  dataset,
  defaultDateIso,
  defaultShiftBucket,
  onUnlockChange,
  onToast,
  onTaptic,
}) => {
  const [authStatus, setAuthStatus] = useState<AttendanceAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<AttendanceSession | null>(null);

  // Unlock / Setup form state
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [officerInput, setOfficerInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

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
  const [sheetsConnected, setSheetsConnected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resyncingKey, setResyncingKey] = useState('');
  const [exporting, setExporting] = useState(false);

  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [tkbmCount, setTkbmCount] = useState<number>(0);
  const [tkbmNote, setTkbmNote] = useState<string>('');
  const [baselineSnap, setBaselineSnap] = useState<string>('');
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});

  // Settings modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [configInfo, setConfigInfo] = useState<AttendanceConfigInfo | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [sheetsUrlDraft, setSheetsUrlDraft] = useState('');
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const [sheetsMsg, setSheetsMsg] = useState('');
  const [sheetsErr, setSheetsErr] = useState('');
  const [showScriptGuide, setShowScriptGuide] = useState(false);

  const [currPwdDraft, setCurrPwdDraft] = useState('');
  const [newPwdDraft, setNewPwdDraft] = useState('');
  const [confPwdDraft, setConfPwdDraft] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const monthKey = attDate.slice(0, 7);
  const activeRecordKey = `${attDate}|${attShift}`;

  const savedRecord = useMemo(
    () => monthRecords.find((r) => r.recordKey === activeRecordKey) || null,
    [monthRecords, activeRecordKey]
  );

  const spvLeaderOptions = useMemo(
    () => getSpvLeaderOptions(dataset, attDate, attShift),
    [dataset, attDate, attShift]
  );

  const loginLeadOptions = useMemo(
    () => getSpvLeaderOptions(dataset, defaultDateIso, defaultShiftBucket),
    [dataset, defaultDateIso, defaultShiftBucket]
  );

  const clearSessionAndLock = useCallback(
    (msg?: string) => {
      saveStoredAttendanceSession(null);
      setSession(null);
      setPasswordInput('');
      setAuthError('');
      setSettingsOpen(false);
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
        setSheetsConnected(status.sheetsConnected);
      }

      const stored = loadStoredAttendanceSession();
      if (stored && status?.configured) {
        const check = await verifyAttendanceToken(stored.token);
        if (cancelled) return;
        if (check.valid) {
          const verified: AttendanceSession = {
            token: stored.token,
            expiresAt: check.expiresAt || stored.expiresAt,
            officerName: check.officerName || stored.officerName,
          };
          saveStoredAttendanceSession(verified);
          setSession(verified);
          setSubmittedBy(verified.officerName);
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
        setSheetsConnected(res.sheetsConnected);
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
    const nextTkbm = savedRecord ? savedRecord.tkbmCount : 0;
    const nextTkbmNote = savedRecord ? savedRecord.tkbmNote : '';
    const onDutyLead = spvLeaderOptions.find((o) => o.isOnDuty);
    const nextOfficer =
      savedRecord?.submittedBy || session.officerName || onDutyLead?.name || '';

    setEntries(nextEntries);
    setTkbmCount(nextTkbm);
    setTkbmNote(nextTkbmNote);
    setSubmittedBy(nextOfficer);
    setOpenNoteIds({});
    setBaselineSnap(
      normalizeDraftSnapshot(attDate, attShift, nextOfficer, nextTkbm, nextTkbmNote, nextEntries)
    );
  }, [session, dataset, attDate, attShift, savedRecord, spvLeaderOptions]);

  const currentSnap = useMemo(
    () => normalizeDraftSnapshot(attDate, attShift, submittedBy, tkbmCount, tkbmNote, entries),
    [attDate, attShift, submittedBy, tkbmCount, tkbmNote, entries]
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
    setAuthStatus((prev) => ({
      configured: true,
      hasEnvPassword: false,
      requiresAdminPin: false,
      sheetsConnected: Boolean(res.sheetsConnected),
      sheetsUrlPreview: prev?.sheetsUrlPreview || '',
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
      setAuthError('Masukkan password SPV / Leader.');
      return;
    }
    setAuthBusy(true);
    const res = await loginAttendanceSession({
      password: passwordInput,
      officerName: officerInput.trim(),
    });
    setAuthBusy(false);
    if (!res.ok || !res.session) {
      setAuthError(res.error || 'Password tidak sesuai.');
      return;
    }
    onTaptic('success');
    saveStoredAttendanceSession(res.session);
    setSession(res.session);
    setSubmittedBy(res.session.officerName);
    setSheetsConnected(Boolean(res.sheetsConnected));
    setPasswordInput('');
    onUnlockChange(true);
    onToast('Tab Absen berhasil dibuka.');
  };

  const handleSetEntryStatus = (personId: string, nextStatus: Exclude<AttendanceStatusCode, ''>) => {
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
    setEntries((prev) =>
      prev.map((entry) => (entry.personId === personId ? { ...entry, note } : entry))
    );
  };

  const handleMarkAllPresent = () => {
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
    onTaptic('tap');
    setEntries((prev) => prev.filter((e) => !(e.personId === personId && e.isBackup)));
  };

  const handleSaveAttendance = async () => {
    if (!session) return;
    setSaving(true);
    const cleanCount = Math.max(0, Math.min(999, Math.round(tkbmCount || 0)));
    const res = await saveShiftAttendanceApi(session.token, {
      dateIso: attDate,
      shiftCode: attShift,
      submittedBy: submittedBy.trim() || session.officerName || 'SPV / Leader',
      tkbmCount: cleanCount,
      tkbmNote: tkbmNote.trim(),
      entries,
    });
    setSaving(false);

    if (res.unauthorized) {
      clearSessionAndLock('Sesi Absen berakhir. Silakan login kembali.');
      return;
    }
    if (!res.ok || !res.record) {
      onToast(res.error || 'Gagal menyimpan absensi.');
      return;
    }

    onTaptic('success');
    const saved = res.record;
    setMonthRecords((prev) => {
      const idx = prev.findIndex((r) => r.recordKey === saved.recordKey);
      if (idx === -1) return [...prev, saved];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
    setBaselineSnap(
      normalizeDraftSnapshot(
        saved.dateIso,
        saved.shiftCode,
        saved.submittedBy,
        saved.tkbmCount,
        saved.tkbmNote,
        saved.entries
      )
    );

    if (res.skippedKvWrite) {
      onToast('Tidak ada perubahan baru. Data absensi sudah terbaru.');
    } else if (saved.sheetsSyncStatus === 'synced') {
      onToast('Absensi tersimpan dan terkirim ke Google Sheets.');
    } else if (saved.sheetsSyncStatus === 'failed') {
      onToast(`Absensi tersimpan di Cloud. Sinkron Sheets gagal: ${saved.sheetsSyncError || 'cek URL'}`);
    } else {
      onToast('Absensi shift dan TKBM berhasil disimpan.');
    }
  };

  const handleCopyWhatsappReport = async () => {
    const draftRecord: ShiftAttendanceRecord = {
      recordKey: activeRecordKey,
      monthKey,
      dateIso: attDate,
      shiftCode: attShift,
      submittedBy: submittedBy.trim() || session?.officerName || '-',
      tkbmCount: Math.max(0, Math.min(999, Math.round(tkbmCount || 0))),
      tkbmNote: tkbmNote.trim(),
      entries,
      summary,
      updatedAt: new Date().toISOString(),
      sheetsSyncStatus: savedRecord?.sheetsSyncStatus || 'unconfigured',
      sheetsSyncedAt: savedRecord?.sheetsSyncedAt || '',
      sheetsSyncError: savedRecord?.sheetsSyncError || '',
    };
    const report = buildAttendanceWhatsappReport(draftRecord);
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
      const draftRecord: ShiftAttendanceRecord = {
        recordKey: activeRecordKey,
        monthKey,
        dateIso: attDate,
        shiftCode: attShift,
        submittedBy: submittedBy.trim() || session?.officerName || '-',
        tkbmCount: Math.max(0, Math.min(999, Math.round(tkbmCount || 0))),
        tkbmNote: tkbmNote.trim(),
        entries,
        summary,
        updatedAt: new Date().toISOString(),
        sheetsSyncStatus: savedRecord?.sheetsSyncStatus || 'unconfigured',
        sheetsSyncedAt: savedRecord?.sheetsSyncedAt || '',
        sheetsSyncError: savedRecord?.sheetsSyncError || '',
      };
      await exportAttendanceToXlsx([draftRecord], `absen-wh-${attDate}-s${attShift.toLowerCase()}`);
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
      onToast(`Rekap Excel (${monthRecords.length} shift) berhasil diunduh.`);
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

  const openSettingsModal = async () => {
    if (!session) return;
    onTaptic('tap');
    setSettingsOpen(true);
    setSheetsMsg('');
    setSheetsErr('');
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
      setSheetsUrlDraft(res.config.sheetsWebhookUrl || '');
      setSheetsConnected(res.config.sheetsConnected);
    } else if (res.error) {
      setSheetsErr(res.error);
    }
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
    setSheetsMsg(res.message || 'Koneksi Google Sheets aktif.');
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

  if (authLoading) {
    return (
      <div className="jwh-surface-card jwh-absen-lock-card" role="status">
        <span className="jwh-section-sub">Memeriksa status keamanan Tab Absen...</span>
      </div>
    );
  }

  // LOCKED VIEW (Setup or Login)
  if (!session) {
    const needsSetup = authStatus !== null && !authStatus.configured;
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
          <span className="jwh-overview-kicker">Khusus SPV & Leader</span>
          <h2 className="jwh-section-title">
            {needsSetup ? 'Aktivasi Password Tab Absen' : 'Akses Absen Terkunci'}
          </h2>
          <p className="jwh-section-sub">
            {needsSetup
              ? 'Buat password khusus untuk membuka absensi karyawan per shift, input jumlah TKBM, dan koneksi Google Sheets.'
              : 'Masukkan password SPV atau Leader untuk mengisi absensi karyawan shift dan jumlah TKBM.'}
          </p>
        </div>

        {authStatus === null ? (
          <p className="jwh-absen-error" role="alert">
            Layanan absensi sedang tidak dapat dihubungi. Pastikan halaman dibuka dari domain utama Portal Jadwal WH.
          </p>
        ) : (
          <form
            className="jwh-absen-auth-form"
            onSubmit={needsSetup ? handleSetupSubmit : handleLoginSubmit}
          >
            <div className="jwh-absen-field">
              <label htmlFor="jwh-absen-officer" className="jwh-absen-label">
                Nama Petugas (opsional)
              </label>
              <select
                id="jwh-absen-officer"
                className="jwh-absen-input"
                value={officerInput}
                onChange={(e) => setOfficerInput(e.target.value)}
              >
                <option value="">Pilih SPV / Leader bertugas...</option>
                {loginLeadOptions.map((opt) => (
                  <option key={opt.id} value={opt.name}>
                    {opt.name} ({opt.position}{opt.isOnDuty ? ' · Sedang Shift' : ''})
                  </option>
                ))}
              </select>
            </div>

            <div className="jwh-absen-field">
              <label htmlFor="jwh-absen-password" className="jwh-absen-label">
                {needsSetup ? 'Password Baru (min. 6 karakter)' : 'Password SPV / Leader'}
              </label>
              <div className="jwh-absen-pwd-wrap">
                <input
                  id="jwh-absen-password"
                  type={showPassword ? 'text' : 'password'}
                  className="jwh-absen-input"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={needsSetup ? 'Contoh: LincWH2027!' : 'Masukkan password...'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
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

            {needsSetup ? (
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
                : needsSetup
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
          <span className="jwh-overview-kicker">Mode SPV & Leader</span>
          <div className="jwh-absen-toolbar-badges">
            <span className="badge badge-emerald">
              {session.officerName ? `Petugas: ${session.officerName}` : 'Sesi Terbuka'}
            </span>
            <span className={`badge ${sheetsConnected ? 'badge-cobalt' : 'badge-neutral'}`}>
              {sheetsConnected ? 'Google Sheets Terhubung' : 'Cloud KV (Sheets Siap Disambung)'}
            </span>
            {isDirty ? <span className="badge badge-amber">Belum Disimpan</span> : null}
          </div>
        </div>
        <div className="jwh-head-actions">
          <button type="button" className="dh-btn jwh-compact-btn" onClick={() => void openSettingsModal()}>
            Pengaturan & Sheets
          </button>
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
          {savedRecord ? (
            <span className={`badge ${savedRecord.sheetsSyncStatus === 'synced' ? 'badge-emerald' : savedRecord.sheetsSyncStatus === 'failed' ? 'badge-danger' : 'badge-cobalt'}`}>
              {savedRecord.sheetsSyncStatus === 'synced'
                ? 'Tersimpan & Sync Sheets'
                : savedRecord.sheetsSyncStatus === 'failed'
                  ? 'Tersimpan (Sheets Gagal)'
                  : 'Tersimpan di Cloud'}
            </span>
          ) : (
            <span className="badge badge-neutral">Belum Disimpan</span>
          )}
        </div>
      </div>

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
          <strong className="jwh-absen-kpi-val">{tkbmCount}</strong>
        </div>
      </div>

      {/* TKBM Headcount Card */}
      <div className="jwh-surface-card jwh-absen-tkbm-card">
        <div className="jwh-absen-tkbm-head">
          <div>
            <span className="jwh-overview-kicker">Tenaga Kerja Bongkar Muat</span>
            <h3 className="jwh-absen-card-title">Absen TKBM ({getAttendanceShiftShortLabel(attShift)})</h3>
            <p className="jwh-section-sub">Cukup isi jumlah orang TKBM yang bekerja pada shift ini.</p>
          </div>
          <div className="jwh-absen-stepper" role="group" aria-label="Jumlah orang TKBM">
            <button
              type="button"
              className="jwh-absen-step-btn"
              aria-label="Kurangi jumlah TKBM"
              onClick={() => {
                onTaptic('tap');
                setTkbmCount((prev) => Math.max(0, prev - 1));
              }}
            >
              -
            </button>
            <input
              type="number"
              min={0}
              max={999}
              inputMode="numeric"
              aria-label="Jumlah orang TKBM"
              className="jwh-absen-step-input"
              value={tkbmCount}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                if (Number.isNaN(parsed)) setTkbmCount(0);
                else setTkbmCount(Math.max(0, Math.min(999, parsed)));
              }}
            />
            <button
              type="button"
              className="jwh-absen-step-btn"
              aria-label="Tambah jumlah TKBM"
              onClick={() => {
                onTaptic('tap');
                setTkbmCount((prev) => Math.min(999, prev + 1));
              }}
            >
              +
            </button>
          </div>
        </div>

        <input
          type="text"
          className="jwh-absen-input"
          value={tkbmNote}
          onChange={(e) => setTkbmNote(e.target.value)}
          placeholder="Catatan TKBM (opsional, misal: WH-A 5 org, WH-CE 3 org)..."
          maxLength={160}
        />
      </div>

      {/* Employee Roll Call List */}
      <div className="jwh-surface-card">
        <div className="jwh-section-head">
          <div style={{ minInlineSize: 0 }}>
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
              disabled={entries.length === 0}
              onClick={handleMarkAllPresent}
            >
              Tandai Semua Hadir
            </button>
            <button
              type="button"
              className="dh-btn jwh-compact-btn"
              onClick={() => {
                onTaptic('tap');
                setShowBackupPicker((prev) => !prev);
              }}
            >
              {showBackupPicker ? 'Tutup Backup' : '+ Tambah Backup'}
            </button>
          </div>
        </div>

        {showBackupPicker ? (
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
              Jika tanggal ini libur bersama atau ada lembur, gunakan tombol "+ Tambah Backup" dan tetap simpan jumlah TKBM bila ada.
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

        {/* Action Bar */}
        <div className="jwh-absen-action-bar">
          <button
            type="button"
            className="dh-btn dh-btn-primary jwh-absen-save-btn"
            disabled={saving}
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
        </div>

        {sortedMonthRecords.length === 0 ? (
          <p className="jwh-section-sub">
            Belum ada absensi tersimpan pada bulan {monthKey}.
          </p>
        ) : (
          <div className="jwh-absen-history-list">
            {sortedMonthRecords.map((rec) => (
              <div key={rec.recordKey} className="jwh-absen-history-row">
                <div className="jwh-absen-history-meta">
                  <strong>
                    {formatDateIdShort(rec.dateIso)} · {getAttendanceShiftShortLabel(rec.shiftCode)}
                  </strong>
                  <span className="jwh-person-meta">
                    Hadir {rec.summary.H}/{rec.summary.total} · TKBM {rec.tkbmCount} org · {rec.submittedBy || '-'}
                  </span>
                </div>
                <div className="jwh-head-actions">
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
            ))}
          </div>
        )}
      </div>

      {/* Settings & Google Sheets Bridge Dialog */}
      <NativeDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Pengaturan Absen & Google Sheets"
        subtitle="Hubungkan spreadsheet otomatis dan kelola password SPV / Leader."
      >
        <div className="jwh-absen-settings-stack">
          {configLoading ? (
            <p className="jwh-section-sub">Memuat konfigurasi...</p>
          ) : (
            <>
              <div className="jwh-absen-settings-box">
                <div className="jwh-section-head">
                  <strong className="jwh-absen-card-title">Koneksi Google Spreadsheets</strong>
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
                      <li>Buat file Google Sheets baru di Drive.</li>
                      <li>Buka menu Ekstensi lalu pilih Apps Script, hapus kode lama, tempel script di bawah.</li>
                      <li>Pilih Deploy lalu New deployment, tipe Web app, Execute as: Me, Who has access: Anyone.</li>
                      <li>Salin URL Web App (.../exec) lalu tempel ke kolom di atas dan klik Simpan & Tes Koneksi.</li>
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

              <div className="jwh-absen-settings-box">
                <strong className="jwh-absen-card-title">Ganti Password SPV & Leader</strong>
                {configInfo?.hasEnvPassword ? (
                  <p className="jwh-section-sub">
                    Password saat ini dikelola lewat environment variable WH_ABSEN_PASSWORD di Cloudflare Worker.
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
            </>
          )}
        </div>
      </NativeDialog>
    </div>
  );
};

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL } from './data/defaultScheduleCsv';
import { parseDelimitedSchedule } from './lib/scheduleParser';
import {
  OWNER_GROUP,
  ROLE_ORDER,
  addDaysIso,
  buildDailyRhythm,
  buildOwnerHeadline,
  computeOwnerStreakAndNextOff,
  formatDateChip,
  formatDateIdLong,
  formatDateIdShort,
  getInitials,
  getJakartaNow,
  getShiftMeta,
  isBlockActiveAtMinute,
  resolveOwnerShiftForDate,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from './lib/shiftEngine';
import {
  DITYA_TOOLS_WEB_URL,
  DITYA_TOOL_SHORTCUTS,
  FINANCE_CONFIG_STORAGE_KEY,
  LAR_FINANCE_WEB_URL,
  QURAN_CHECK_STORAGE_KEY,
  QURAN_ROUTINES,
  QURAN_URL_STORAGE_KEY,
  STEALTH_STORAGE_KEY,
  fetchFinanceMonthlySummary,
  formatRupiah,
  getFinanceSupabaseClient,
  getRoutineTimingForShift,
  type FinanceConnectionConfig,
  type FinanceLiveSummary,
  type QuranRoutineItem,
} from './lib/ecosystemData';
import { ScheduleImportDialog } from './components/ScheduleImportDialog';
import { FinanceConnectDialog } from './components/FinanceConnectDialog';
import { PersonDetailDialog } from './components/PersonDetailDialog';
import { QuranQuickReaderDialog } from './components/QuranQuickReaderDialog';

const CUSTOM_SCHEDULE_STORAGE_KEY = 'ditya-hub-custom-schedule-v1';
const RHYTHM_CHECK_STORAGE_KEY = 'ditya-hub-rhythm-checks-v1';
const COLOR_SCHEME_STORAGE_KEY = 'ditya-hub-color-scheme';

type ColorSchemePref = 'system' | 'dark' | 'light';
type RosterTabFilter = '1' | '2' | '3' | 'MID_BACKUP' | 'OFF' | 'ALL';

function activeWarehouseShiftAtMinute(minuteOfDay: number): '1' | '2' | '3' {
  if (minuteOfDay >= 360 && minuteOfDay < 840) return '1';
  if (minuteOfDay >= 840 && minuteOfDay < 1320) return '2';
  return '3';
}

function shiftBadgeClass(code: ShiftCode): string {
  if (code === '1' || code === '2') return 'badge-cobalt';
  if (code === '3') return 'badge-violet';
  if (code === 'OFF') return 'badge-emerald';
  if (code === 'MID' || code === 'BACKUP') return 'badge-amber';
  return 'badge-neutral';
}

export const App: React.FC = () => {
  const dateInputId = useId();
  const whSelectId = useId();
  const groupSelectId = useId();
  const searchInputId = useId();
  const quranUrlInputId = useId();

  const [jakartaNow, setJakartaNow] = useState(() => getJakartaNow());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJakartaNow(getJakartaNow());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Color scheme override synced with <meta name="color-scheme">
  const [schemePref, setSchemePref] = useState<ColorSchemePref>(() => {
    try {
      const saved = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore blocked storage
    }
    return 'system';
  });

  const applySchemePref = useCallback((next: ColorSchemePref) => {
    setSchemePref(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', next === 'system' ? 'light dark' : next);
    }
    try {
      if (next === 'system') {
        localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
      } else {
        localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, next);
      }
    } catch {
      // Ignore blocked storage
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_STORAGE_KEY) {
        const next: ColorSchemePref =
          e.newValue === 'dark' || e.newValue === 'light' ? e.newValue : 'system';
        setSchemePref(next);
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) meta.setAttribute('content', next === 'system' ? 'light dark' : next);
      }
      if (e.key === STEALTH_STORAGE_KEY) {
        setIsStealth(e.newValue === '1');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Stealth mode synced with Lar Finance key + keyboard shortcut B
  const [isStealth, setIsStealth] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STEALTH_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleStealth = useCallback(() => {
    setIsStealth((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STEALTH_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'b' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleStealth();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleStealth]);

  // Schedule dataset (default Dec 2026 CSV or user-imported schedule)
  const defaultDataset = useMemo(
    () => parseDelimitedSchedule(DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL),
    []
  );

  const [customDataset, setCustomDataset] = useState<ScheduleDataset | null>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_SCHEDULE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ScheduleDataset;
      if (parsed && Array.isArray(parsed.dates) && Array.isArray(parsed.people)) {
        return parsed;
      }
    } catch {
      // Fall back to default dataset
    }
    return null;
  });

  const dataset = customDataset || defaultDataset;

  const [selectedDate, setSelectedDate] = useState<string>(() => getJakartaNow().isoDate);

  const ownerShiftInfo = useMemo(
    () => resolveOwnerShiftForDate(dataset, selectedDate),
    [dataset, selectedDate]
  );

  const streakInfo = useMemo(
    () => computeOwnerStreakAndNextOff(dataset, selectedDate),
    [dataset, selectedDate]
  );

  const shiftMeta = useMemo(() => getShiftMeta(ownerShiftInfo.code), [ownerShiftInfo.code]);
  const tomorrowMeta = useMemo(
    () => getShiftMeta(streakInfo.tomorrowShift),
    [streakInfo.tomorrowShift]
  );

  // Roster tab defaults to Gilar's shift on workdays, or current warehouse shift on OFF days
  const recommendedRosterTab = useCallback(
    (iso: string, code: ShiftCode): RosterTabFilter => {
      if (code === '1' || code === '2' || code === '3') return code;
      if (iso === jakartaNow.isoDate) {
        return activeWarehouseShiftAtMinute(jakartaNow.minuteOfDay);
      }
      return '2';
    },
    [jakartaNow.isoDate, jakartaNow.minuteOfDay]
  );

  const [rosterTab, setRosterTab] = useState<RosterTabFilter>(() =>
    recommendedRosterTab(selectedDate, ownerShiftInfo.code)
  );

  const handleSelectDate = useCallback(
    (iso: string) => {
      setSelectedDate(iso);
      const nextOwnerCode = resolveOwnerShiftForDate(dataset, iso).code;
      setRosterTab(recommendedRosterTab(iso, nextOwnerCode));
    },
    [dataset, recommendedRosterTab]
  );

  // Supervisors & Leaders on duty on selectedDate for Gilar's shift (or active shift if OFF)
  const targetDutyShift: '1' | '2' | '3' =
    ownerShiftInfo.code === '1' || ownerShiftInfo.code === '2' || ownerShiftInfo.code === '3'
      ? ownerShiftInfo.code
      : rosterTab === '1' || rosterTab === '2' || rosterTab === '3'
      ? rosterTab
      : activeWarehouseShiftAtMinute(jakartaNow.minuteOfDay);

  const dutyLeads = useMemo(() => {
    const spv: string[] = [];
    const leaders: string[] = [];
    for (const p of dataset.people) {
      if (p.shifts[selectedDate] === targetDutyShift) {
        if (p.roleGroup === 'Supervisor') spv.push(p.name);
        else if (p.roleGroup === 'Leader') leaders.push(p.name);
      }
    }
    return { spv, leaders };
  }, [dataset.people, selectedDate, targetDutyShift]);

  // Daily rhythm blocks + check-off persistence
  const rhythmBlocks = useMemo(
    () => buildDailyRhythm(ownerShiftInfo.code),
    [ownerShiftInfo.code]
  );

  const [rhythmChecks, setRhythmChecks] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(RHYTHM_CHECK_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleRhythmBlock = (blockId: string) => {
    const key = `${selectedDate}::${blockId}`;
    setRhythmChecks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(RHYTHM_CHECK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // AlQuranPWA checks & streak
  const [quranChecks, setQuranChecks] = useState<Record<string, Record<string, boolean>>>(() => {
    try {
      const saved = localStorage.getItem(QURAN_CHECK_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, Record<string, boolean>>) : {};
    } catch {
      return {};
    }
  });

  const toggleQuranRoutine = (routineId: QuranRoutineItem['id']) => {
    setQuranChecks((prev) => {
      const dayRecord = prev[selectedDate] || {};
      const next = {
        ...prev,
        [selectedDate]: {
          ...dayRecord,
          [routineId]: !dayRecord[routineId],
        },
      };
      try {
        localStorage.setItem(QURAN_CHECK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const quranStreakDays = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 365; i += 1) {
      const probe = addDaysIso(jakartaNow.isoDate, -i);
      const dayRec = quranChecks[probe];
      const allThreeDone =
        Boolean(dayRec?.waqiah) && Boolean(dayRec?.mulk) && Boolean(dayRec?.baqarah_last3);
      if (allThreeDone) {
        count += 1;
      } else if (i > 0) {
        break;
      }
    }
    return count;
  }, [jakartaNow.isoDate, quranChecks]);

  const [externalQuranUrl, setExternalQuranUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(QURAN_URL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [editingQuranUrl, setEditingQuranUrl] = useState(false);
  const [activeReaderRoutine, setActiveReaderRoutine] = useState<QuranRoutineItem | null>(null);

  // Lar Finance live connection state (Empty / Loading / Error / Connected per R-27)
  const [financeConfig, setFinanceConfig] = useState<FinanceConnectionConfig | null>(() => {
    try {
      const envUrl = import.meta.env.VITE_LAR_FINANCE_SUPABASE_URL as string | undefined;
      const envKey = import.meta.env.VITE_LAR_FINANCE_SUPABASE_KEY as string | undefined;
      if (envUrl && envKey) {
        return { supabaseUrl: envUrl, supabaseAnonKey: envKey };
      }
      const saved = localStorage.getItem(FINANCE_CONFIG_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as FinanceConnectionConfig) : null;
    } catch {
      return null;
    }
  });

  const [financeSummary, setFinanceSummary] = useState<FinanceLiveSummary | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [financeDialogOpen, setFinanceDialogOpen] = useState(false);

  const refreshFinanceSummary = useCallback(
    async (cfg: FinanceConnectionConfig | null) => {
      if (!cfg) {
        setFinanceSummary(null);
        setFinanceError(null);
        return;
      }
      setFinanceLoading(true);
      setFinanceError(null);
      try {
        const client = getFinanceSupabaseClient(cfg);
        const summary = await fetchFinanceMonthlySummary(client, jakartaNow.isoDate);
        if (!summary) {
          setFinanceError('Sesi akun Lar Finance belum login. Klik Hubungkan Ulang untuk masuk.');
          setFinanceSummary(null);
        } else {
          setFinanceSummary(summary);
        }
      } catch (err) {
        setFinanceError(
          err instanceof Error ? err.message : 'Gagal memuat data kas dari Supabase Lar Finance.'
        );
      } finally {
        setFinanceLoading(false);
      }
    },
    [jakartaNow.isoDate]
  );

  useEffect(() => {
    if (financeConfig) {
      refreshFinanceSummary(financeConfig);
    }
  }, [financeConfig, refreshFinanceSummary]);

  // Roster filters
  const [warehouseFilter, setWarehouseFilter] = useState<string>('ALL_WH');
  const [groupFilter, setGroupFilter] = useState<string>('ALL_GROUPS');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPerson, setSelectedPerson] = useState<PersonSchedule | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [activeNavSection, setActiveNavSection] = useState<'beranda' | 'ritme' | 'jadwal' | 'tools'>(
    'beranda'
  );

  const isDateInDataset = dataset.dates.includes(selectedDate);

  const shiftCountsOnDate = useMemo(() => {
    const counts = { '1': 0, '2': 0, '3': 0, MID_BACKUP: 0, OFF: 0, ALL: dataset.people.length };
    if (!isDateInDataset) return counts;
    for (const p of dataset.people) {
      const c = p.shifts[selectedDate];
      if (c === '1') counts['1'] += 1;
      else if (c === '2') counts['2'] += 1;
      else if (c === '3') counts['3'] += 1;
      else if (c === 'MID' || c === 'BACKUP') counts.MID_BACKUP += 1;
      else if (c === 'OFF') counts.OFF += 1;
    }
    return counts;
  }, [dataset.people, isDateInDataset, selectedDate]);

  const warehouseOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of dataset.people) if (p.warehouse) set.add(p.warehouse);
    return Array.from(set).sort();
  }, [dataset.people]);

  const groupOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of dataset.people) if (p.group) set.add(p.group);
    return Array.from(set).sort();
  }, [dataset.people]);

  const filteredGroupedPeople = useMemo(() => {
    if (!isDateInDataset) return [];
    const q = searchQuery.trim().toLowerCase();

    const matched = dataset.people.filter((p) => {
      const code = p.shifts[selectedDate] || '';
      if (rosterTab === '1' && code !== '1') return false;
      if (rosterTab === '2' && code !== '2') return false;
      if (rosterTab === '3' && code !== '3') return false;
      if (rosterTab === 'MID_BACKUP' && code !== 'MID' && code !== 'BACKUP') return false;
      if (rosterTab === 'OFF' && code !== 'OFF') return false;

      if (warehouseFilter !== 'ALL_WH' && p.warehouse !== warehouseFilter) return false;
      if (groupFilter !== 'ALL_GROUPS' && p.group !== groupFilter) return false;

      if (q) {
        const hay = `${p.name} ${p.position} ${p.group} ${p.warehouse} ${p.company}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const buckets = new Map<string, PersonSchedule[]>();
    for (const role of ROLE_ORDER) buckets.set(role, []);

    for (const person of matched) {
      const list = buckets.get(person.roleGroup) || [];
      list.push(person);
      buckets.set(person.roleGroup, list);
    }

    return Array.from(buckets.entries()).filter(([, arr]) => arr.length > 0);
  }, [
    dataset.people,
    groupFilter,
    isDateInDataset,
    rosterTab,
    searchQuery,
    selectedDate,
    warehouseFilter,
  ]);

  const totalFilteredCount = useMemo(
    () => filteredGroupedPeople.reduce((acc, [, arr]) => acc + arr.length, 0),
    [filteredGroupedPeople]
  );

  const cycleSchemeLabel =
    schemePref === 'system'
      ? 'Tema: Sistem'
      : schemePref === 'dark'
      ? 'Tema: Gelap'
      : 'Tema: Terang';

  const handleCycleScheme = () => {
    const next: ColorSchemePref =
      schemePref === 'system' ? 'dark' : schemePref === 'dark' ? 'light' : 'system';
    applySchemePref(next);
  };

  const isViewingToday = selectedDate === jakartaNow.isoDate;
  const dayQuranChecks = quranChecks[selectedDate] || {};
  const completedQuranCount = QURAN_ROUTINES.filter((r) => Boolean(dayQuranChecks[r.id])).length;

  return (
    <>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <div className="dh-shell">
        <header className="dh-header">
          <div className="dh-brand">
            <span className="dh-monogram" aria-hidden="true">
              DH
            </span>
            <div>
              <div className="dh-brand-title">Ditya Hub</div>
              <p className="dh-brand-clock tabular">
                {formatDateIdShort(jakartaNow.isoDate)} • {jakartaNow.timeLabel}
              </p>
            </div>
          </div>

          <nav className="dh-desktop-nav" aria-label="Navigasi utama">
            <a
              href="#beranda"
              className="dh-nav-link"
              aria-current={activeNavSection === 'beranda' ? 'true' : undefined}
              onClick={() => setActiveNavSection('beranda')}
            >
              Shift
            </a>
            <a
              href="#ritme"
              className="dh-nav-link"
              aria-current={activeNavSection === 'ritme' ? 'true' : undefined}
              onClick={() => setActiveNavSection('ritme')}
            >
              Ritme &amp; Kas
            </a>
            <a
              href="#jadwal"
              className="dh-nav-link"
              aria-current={activeNavSection === 'jadwal' ? 'true' : undefined}
              onClick={() => setActiveNavSection('jadwal')}
            >
              Personel WH
            </a>
            <a
              href="#tools"
              className="dh-nav-link"
              aria-current={activeNavSection === 'tools' ? 'true' : undefined}
              onClick={() => setActiveNavSection('tools')}
            >
              Tools
            </a>
          </nav>

          <div className="dh-header-actions">
            <button
              type="button"
              onClick={toggleStealth}
              aria-pressed={isStealth}
              title="Sembunyikan angka Rupiah (tombol B)"
              className={`dh-btn ${isStealth ? 'dh-btn-active' : ''}`}
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                {isStealth ? (
                  <path
                    d="M3 3L17 17M8.5 8.6A2 2 0 0011.4 11.5M4.2 6.4C2.9 7.5 2 9 2 10c1.6 3.5 4.8 5.5 8 5.5 1.4 0 2.8-.4 4-1.1M10 4.5c3.2 0 6.4 2 8 5.5-.5 1.1-1.3 2.2-2.3 3.1"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <path
                      d="M2 10c1.6-3.5 4.8-5.5 8-5.5s6.4 2 8 5.5c-1.6 3.5-4.8 5.5-8 5.5S3.6 13.5 2 10z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </>
                )}
              </svg>
              <span>{isStealth ? 'Saldo Disensor' : 'Sensor Saldo'}</span>
            </button>

            <button
              type="button"
              onClick={handleCycleScheme}
              className="dh-btn"
              aria-label={`Ubah tema tampilan, saat ini ${cycleSchemeLabel}`}
            >
              <span>{cycleSchemeLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setImportDialogOpen(true)}
              className="dh-btn dh-btn-primary"
            >
              <span>Unggah Excel</span>
            </button>
          </div>
        </header>

        <main id="main-content">
          {/* Section 1: Hero Shift Stage + Date Scroller */}
          <section id="beranda" aria-labelledby="stage-heading">
            <div className="dh-stage">
              <div className="dh-stage-top">
                <span className="dh-status-tag tabular">
                  WH-A • {OWNER_GROUP} • {formatDateIdLong(selectedDate)}
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                  {!isViewingToday ? (
                    <button
                      type="button"
                      onClick={() => handleSelectDate(jakartaNow.isoDate)}
                      className="dh-btn"
                    >
                      Kembali ke Hari Ini
                    </button>
                  ) : null}
                  <label
                    htmlFor={dateInputId}
                    className="dh-status-tag"
                    style={{ minHeight: '44px', paddingBlock: '0.2rem' }}
                  >
                    <span>Pilih Tanggal:</span>
                    <input
                      id={dateInputId}
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) handleSelectDate(e.target.value);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'inherit',
                        fontFamily: 'inherit',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        minHeight: '40px',
                      }}
                    />
                  </label>
                </div>
              </div>

              <h1 id="stage-heading" className="dh-stage-h1">
                {isViewingToday
                  ? buildOwnerHeadline(ownerShiftInfo.code, streakInfo.tomorrowShift)
                  : `${shiftMeta.title} pada ${formatDateIdShort(selectedDate)}`}
              </h1>

              <p className="dh-stage-desc">
                {ownerShiftInfo.isProjected
                  ? `Tanggal ini berada di luar file Excel aktif dan dihitung otomatis dari pola baku 6-2 Group C. Besoknya: ${tomorrowMeta.title}.`
                  : ownerShiftInfo.code === 'OFF'
                  ? `Manfaatkan hari libur untuk pemulihan tidur, cicil kuliah Sistem Informasi UT, dan persiapan sebelum besok (${tomorrowMeta.title}).`
                  : `Berangkat dari Pilangsari pukul ${shiftMeta.departTime}, jam operasional ${shiftMeta.hours}, dan tiba kembali di rumah sekitar ${shiftMeta.arriveHomeTime}.`}
              </p>

              <div className="dh-stage-metrics">
                <div className="dh-metric-box">
                  <div className="dh-metric-label">Status &amp; Jam Kerja</div>
                  <div className="dh-metric-value tabular">
                    {shiftMeta.shortLabel} • {shiftMeta.hours}
                  </div>
                </div>

                <div className="dh-metric-box">
                  <div className="dh-metric-label">Urutan Siklus 6-2</div>
                  <div className="dh-metric-value tabular">
                    {ownerShiftInfo.code === 'OFF'
                      ? `Libur ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`
                      : `Hari kerja ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`}
                  </div>
                </div>

                <div className="dh-metric-box">
                  <div className="dh-metric-label">Jadwal OFF Berikutnya</div>
                  <div className="dh-metric-value tabular">
                    {ownerShiftInfo.code === 'OFF' && streakInfo.tomorrowShift === 'OFF'
                      ? `Besok masih OFF (${formatDateIdShort(addDaysIso(selectedDate, 1))})`
                      : `${streakInfo.daysUntilNextOff} hari lagi (${formatDateIdShort(streakInfo.nextOffIso)})`}
                  </div>
                </div>

                <div className="dh-metric-box">
                  <div className="dh-metric-label">
                    Pengawas Shift {targetDutyShift} ({formatDateIdShort(selectedDate)})
                  </div>
                  <div className="dh-metric-value">
                    {isDateInDataset
                      ? [
                          dutyLeads.spv.length ? `Spv: ${dutyLeads.spv.join(', ')}` : 'Spv: -',
                          dutyLeads.leaders.length ? `Ldr: ${dutyLeads.leaders.join(', ')}` : 'Ldr: -',
                        ].join(' | ')
                      : 'Unggah Excel bulan ini'}
                  </div>
                </div>
              </div>
            </div>

            <div className="dh-date-ribbon-wrap">
              <div className="dh-ribbon-header">
                <span className="dh-section-label">
                  Pita Jadwal Aktif ({dataset.dates[0]} s/d {dataset.dates[dataset.dates.length - 1]})
                </span>
                <span className="dh-section-label tabular">{dataset.people.length} personel terdaftar</span>
              </div>

              <div className="dh-date-scroller" role="region" aria-label="Pilih tanggal jadwal" tabIndex={0}>
                {dataset.dates.map((iso) => {
                  const chip = formatDateChip(iso);
                  const code = resolveOwnerShiftForDate(dataset, iso).code;
                  const meta = getShiftMeta(code);
                  const selected = iso === selectedDate;
                  const isTodayChip = iso === jakartaNow.isoDate;

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => handleSelectDate(iso)}
                      aria-pressed={selected}
                      aria-label={`${formatDateIdLong(iso)}, status ${meta.title}`}
                      className="dh-date-chip tabular"
                    >
                      <span className="dh-date-dow">{isTodayChip ? 'HARI INI' : chip.dow}</span>
                      <span className="dh-date-num">
                        {chip.dayNum} {chip.monthShort}
                      </span>
                      <span
                        className={`dh-shift-mini ${selected ? '' : shiftBadgeClass(code)}`}
                      >
                        {meta.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Section 2: Asymmetric Daily Rhythm + Ecosystem Cards */}
          <section id="ritme" className="dh-asymmetric-grid" aria-label="Ritme harian dan ekosistem pribadi">
            <div className="dh-card">
              <div className="dh-card-head">
                <div>
                  <h2 className="dh-card-title">
                    Timeline Harian ({shiftMeta.title})
                  </h2>
                  <p className="dh-card-sub">
                    Otomatis menyesuaikan 8 jam kerja, 2 jam perjalanan PP Pilangsari, 2 jam kuliah UT, dan 6 jam tidur.
                  </p>
                </div>
                <span className={`dh-shift-mini ${shiftBadgeClass(ownerShiftInfo.code)}`}>
                  Mode {shiftMeta.shortLabel}
                </span>
              </div>

              <ul className="dh-timeline">
                {rhythmBlocks.map((block) => {
                  const isDone = Boolean(rhythmChecks[`${selectedDate}::${block.id}`]);
                  const isLiveNow =
                    isViewingToday && isBlockActiveAtMinute(block, jakartaNow.minuteOfDay);

                  return (
                    <li
                      key={block.id}
                      className="dh-timeline-item"
                      data-active={isLiveNow ? 'true' : 'false'}
                    >
                      <label className="dh-timeline-label">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleRhythmBlock(block.id)}
                          className="dh-checkbox"
                        />
                        <span className="dh-timeline-content">
                          <span className="dh-timeline-meta">
                            <span className="dh-timeline-time tabular">{block.timeRange} WIB</span>
                            {isLiveNow ? <span className="dh-live-pill">Jam Sekarang</span> : null}
                          </span>
                          <div className="dh-timeline-title" data-done={isDone ? 'true' : 'false'}>
                            {block.title}
                          </div>
                          <p className="dh-timeline-detail">{block.detail}</p>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="dh-side-stack">
              {/* AlQuranPWA Daily Routine Card */}
              <div className="dh-card">
                <div className="dh-card-head">
                  <div>
                    <h2 className="dh-card-title">Rutinitas Al-Quran</h2>
                    <p className="dh-card-sub tabular">
                      Tuntas {completedQuranCount}/3 bacaan ({formatDateIdShort(selectedDate)}) • Konsisten{' '}
                      {quranStreakDays} hari penuh
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuranUrl((v) => !v)}
                    className="dh-btn"
                  >
                    {editingQuranUrl ? 'Tutup Tautan' : 'Atur URL App'}
                  </button>
                </div>

                {editingQuranUrl ? (
                  <div className="dh-field" style={{ marginBottom: '0.85rem' }}>
                    <label htmlFor={quranUrlInputId} className="dh-label">
                      URL Web AlQuranPWA (opsional untuk tombol buka aplikasi penuh)
                    </label>
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <input
                        id={quranUrlInputId}
                        type="url"
                        value={externalQuranUrl}
                        onChange={(e) => {
                          setExternalQuranUrl(e.target.value);
                          try {
                            localStorage.setItem(QURAN_URL_STORAGE_KEY, e.target.value.trim());
                          } catch {
                            // Ignore storage error
                          }
                        }}
                        placeholder="https://alquran-lar.vercel.app"
                        className="dh-input"
                      />
                    </div>
                  </div>
                ) : null}

                <div className="dh-routine-list">
                  {QURAN_ROUTINES.map((routine) => {
                    const checked = Boolean(dayQuranChecks[routine.id]);
                    return (
                      <div key={routine.id} className="dh-routine-row">
                        <label className="dh-routine-check">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleQuranRoutine(routine.id)}
                            className="dh-checkbox"
                          />
                          <span>
                            <div
                              style={{
                                fontWeight: 650,
                                fontSize: '0.92rem',
                                textDecoration: checked ? 'line-through' : 'none',
                              }}
                            >
                              {routine.title}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                              {routine.surahLabel} • {getRoutineTimingForShift(routine, ownerShiftInfo.code)}
                            </div>
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setActiveReaderRoutine(routine)}
                          className="dh-btn"
                        >
                          Baca Surat
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Lar Finance Live Card (with Empty, Loading, Error, and Connected states) */}
              <div className="dh-card">
                <div className="dh-card-head">
                  <div>
                    <h2 className="dh-card-title">Ringkasan Kas Lar Finance</h2>
                    <p className="dh-card-sub">
                      {financeSummary
                        ? `Periode ${financeSummary.monthLabel} • Diperbarui ${financeSummary.fetchedAt} WIB`
                        : 'Pantau arus kas & tabungan modal usaha tanpa mengubah data asli'}
                    </p>
                  </div>
                  <a
                    href={LAR_FINANCE_WEB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-btn"
                  >
                    Buka App
                  </a>
                </div>

                {!financeConfig ? (
                  <div className="dh-state-box">
                    <p style={{ fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                      Belum terhubung ke Supabase Lar Finance. Hubungkan URL project &amp; Anon Key
                      supaya saldo bersih, pengeluaran hari ini, dan tabungan modal usaha tampil langsung di sini.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFinanceDialogOpen(true)}
                      className="dh-btn dh-btn-primary"
                    >
                      Hubungkan Supabase Lar Finance
                    </button>
                  </div>
                ) : financeLoading ? (
                  <div className="dh-state-box" role="status" aria-live="polite">
                    Memuat transaksi dan anggaran bulan berjalan dari Supabase Lar Finance...
                  </div>
                ) : financeError ? (
                  <div className="dh-state-box dh-state-error" role="alert">
                    <p style={{ fontSize: '0.86rem', marginBottom: '0.7rem' }}>{financeError}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => refreshFinanceSummary(financeConfig)}
                        className="dh-btn"
                      >
                        Muat Ulang
                      </button>
                      <button
                        type="button"
                        onClick={() => setFinanceDialogOpen(true)}
                        className="dh-btn dh-btn-primary"
                      >
                        Hubungkan Ulang
                      </button>
                    </div>
                  </div>
                ) : financeSummary ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                    <div className="dh-finance-grid">
                      <div className="dh-stat-cell">
                        <div className="dh-stat-label">Selisih Kas Bulan Ini</div>
                        <div className="dh-stat-val tabular">
                          {formatRupiah(financeSummary.monthlyNet, isStealth)}
                        </div>
                      </div>
                      <div className="dh-stat-cell">
                        <div className="dh-stat-label">Keluar Hari Ini</div>
                        <div className="dh-stat-val tabular">
                          {formatRupiah(financeSummary.todayExpense, isStealth)}
                        </div>
                      </div>
                      <div className="dh-stat-cell">
                        <div className="dh-stat-label">Pemasukan Bulan Ini</div>
                        <div className="dh-stat-val tabular">
                          {formatRupiah(financeSummary.monthlyIncome, isStealth)}
                        </div>
                      </div>
                      <div className="dh-stat-cell">
                        <div className="dh-stat-label">Tabungan / Goals</div>
                        <div className="dh-stat-val tabular">
                          {formatRupiah(financeSummary.goalsTotal, isStealth)}
                        </div>
                      </div>
                    </div>

                    {financeSummary.topBudgetAlert ? (
                      <div className="dh-state-box badge-amber tabular" style={{ fontSize: '0.83rem' }}>
                        Pos anggaran tertinggi: <strong>{financeSummary.topBudgetAlert.categoryName}</strong>{' '}
                        terpakai {financeSummary.topBudgetAlert.percent}% (
                        {formatRupiah(financeSummary.topBudgetAlert.spent, isStealth)} dari{' '}
                        {formatRupiah(financeSummary.topBudgetAlert.limit, isStealth)}).
                      </div>
                    ) : null}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => refreshFinanceSummary(financeConfig)}
                        className="dh-btn"
                      >
                        Segarkan Kas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFinanceDialogOpen(true)}
                        className="dh-btn"
                      >
                        Pengaturan Koneksi
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {/* Section 3: Full Warehouse Shift Roster */}
          <section id="jadwal" className="dh-roster-section dh-card" aria-labelledby="roster-heading">
            <div className="dh-card-head">
              <div>
                <h2 id="roster-heading" className="dh-card-title">
                  Daftar Penuh Personel Shift ({formatDateIdLong(selectedDate)})
                </h2>
                <p className="dh-card-sub">
                  Menampilkan seluruh tim yang bertugas di jam shift pilihan, lengkap dari Supervisor sampai Operator MHE. Ketuk nama siapa saja untuk membandingkan jadwal sebulan penuh.
                </p>
              </div>
              <span className="dh-shift-mini badge-cobalt tabular">
                {totalFilteredCount} orang ditampilkan
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Filter shift pada tanggal terpilih"
              className="dh-tablist"
            >
              {(
                [
                  { id: '1', label: `Shift 1 (06:00-14:00)`, count: shiftCountsOnDate['1'] },
                  { id: '2', label: `Shift 2 (14:00-22:00)`, count: shiftCountsOnDate['2'] },
                  { id: '3', label: `Shift 3 (22:00-06:00)`, count: shiftCountsOnDate['3'] },
                  { id: 'MID_BACKUP', label: `MID & Backup`, count: shiftCountsOnDate.MID_BACKUP },
                  { id: 'OFF', label: `Sedang OFF`, count: shiftCountsOnDate.OFF },
                  { id: 'ALL', label: `Semua`, count: shiftCountsOnDate.ALL },
                ] as Array<{ id: RosterTabFilter; label: string; count: number }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={rosterTab === tab.id}
                  onClick={() => setRosterTab(tab.id)}
                  className="dh-tab tabular"
                >
                  <span>{tab.label}</span>
                  <span>({tab.count})</span>
                </button>
              ))}
            </div>

            <div className="dh-filter-bar">
              <div className="dh-field">
                <label htmlFor={searchInputId} className="dh-label">
                  Cari nama, posisi, atau vendor
                </label>
                <input
                  id={searchInputId}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Contoh: Ajeng, Burhan, Checker, RR..."
                  className="dh-input"
                />
              </div>

              <div className="dh-field">
                <label htmlFor={whSelectId} className="dh-label">
                  Filter area gudang
                </label>
                <select
                  id={whSelectId}
                  value={warehouseFilter}
                  onChange={(e) => setWarehouseFilter(e.target.value)}
                  className="dh-select"
                >
                  <option value="ALL_WH">Semua Gudang (WH-A, WH-CE, All)</option>
                  {warehouseOptions.map((wh) => (
                    <option key={wh} value={wh}>
                      {wh === 'WH-A' ? 'WH-A (Gudang Utama Lu)' : wh}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dh-field">
                <label htmlFor={groupSelectId} className="dh-label">
                  Filter grup kerja
                </label>
                <select
                  id={groupSelectId}
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  className="dh-select"
                >
                  <option value="ALL_GROUPS">Semua Grup (A s/d H &amp; Non)</option>
                  {groupOptions.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp === OWNER_GROUP ? `${grp} (Tim Group C Lu)` : grp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!isDateInDataset ? (
              <div className="dh-state-box" style={{ marginTop: '1.1rem' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                  Tanggal <strong>{formatDateIdLong(selectedDate)}</strong> belum ada di file jadwal
                  Excel yang dimuat ({dataset.dates[0]} s/d {dataset.dates[dataset.dates.length - 1]}).
                  Unggah file jadwal bulan terbaru untuk melihat daftar penuh seluruh personel gudang.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setImportDialogOpen(true)}
                    className="dh-btn dh-btn-primary"
                  >
                    Unggah File Excel Baru
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDate(dataset.dates[dataset.dates.length - 1])}
                    className="dh-btn"
                  >
                    Lihat Tanggal Terakhir di File
                  </button>
                </div>
              </div>
            ) : filteredGroupedPeople.length === 0 ? (
              <div className="dh-state-box" style={{ marginTop: '1.1rem' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                  Tidak ada personel yang cocok dengan kombinasi shift dan filter pencarian di atas.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setWarehouseFilter('ALL_WH');
                    setGroupFilter('ALL_GROUPS');
                    setRosterTab('ALL');
                  }}
                  className="dh-btn dh-btn-primary"
                >
                  Reset Semua Filter
                </button>
              </div>
            ) : (
              <div className="dh-role-groups">
                {filteredGroupedPeople.map(([roleName, people]) => (
                  <div key={roleName} className="dh-role-block">
                    <div className="dh-role-heading">
                      <h3 className="dh-role-title">{roleName}</h3>
                      <span className="dh-section-label tabular">{people.length} orang</span>
                    </div>

                    <div className="dh-people-grid">
                      {people.map((person) => {
                        const pShift = person.shifts[selectedDate] || '';
                        const pMeta = getShiftMeta(pShift);
                        const isOwner = person.name.toLowerCase().includes('gilar wahiditya');
                        const isSameGroup = person.group === OWNER_GROUP;

                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => setSelectedPerson(person)}
                            data-owner={isOwner ? 'true' : 'false'}
                            className="dh-person-btn"
                          >
                            <span className="dh-person-left">
                              <span className="dh-avatar-init" aria-hidden="true">
                                {getInitials(person.name)}
                              </span>
                              <span>
                                <div className="dh-person-name">
                                  {person.name}
                                  {isOwner ? ' (Lu)' : ''}
                                </div>
                                <div className="dh-person-sub">
                                  {person.position} • {person.warehouse} •{' '}
                                  {isSameGroup ? `${person.group} (Tim Lu)` : person.group}
                                </div>
                              </span>
                            </span>
                            <span className={`dh-shift-mini tabular ${shiftBadgeClass(pShift)}`}>
                              {pMeta.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 4: Ditya Tools Quick Launchpad */}
          <section id="tools" className="dh-tools-section" aria-labelledby="tools-heading">
            <div className="dh-card">
              <div className="dh-card-head">
                <div>
                  <h2 id="tools-heading" className="dh-card-title">
                    Pintasan Cepat Ditya Tools
                  </h2>
                  <p className="dh-card-sub">
                    Utilitas harian bebas iklan yang berjalan lokal di browser untuk kebutuhan admin WH maupun tugas kuliah UT.
                  </p>
                </div>
                <a
                  href={DITYA_TOOLS_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dh-btn dh-btn-primary"
                >
                  Buka Semua Ditya Tools
                </a>
              </div>

              <div className="dh-tools-grid">
                {DITYA_TOOL_SHORTCUTS.map((tool) => (
                  <a
                    key={tool.id}
                    href={tool.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-tool-link"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span className="dh-tool-name">{tool.name}</span>
                      <span className="dh-shift-mini badge-cobalt">{tool.category}</span>
                    </div>
                    <p className="dh-tool-desc">{tool.purpose}</p>
                  </a>
                ))}
              </div>
            </div>
          </section>
        </main>

        <footer className="dh-footer">
          <span>Ditya Hub • Ruang kendali pribadi Gilar Wahiditya Eka Putra (WH-A Group C)</span>
          <span className="tabular">Sumber jadwal: {dataset.label}</span>
        </footer>
      </div>

      {/* Floating iOS 27 Bottom Dock for Mobile & Tablet */}
      <nav className="dh-dock" aria-label="Navigasi layar bawah">
        <a
          href="#beranda"
          className="dh-dock-item"
          aria-current={activeNavSection === 'beranda' ? 'true' : undefined}
          onClick={() => setActiveNavSection('beranda')}
        >
          <span>Shift</span>
        </a>
        <a
          href="#ritme"
          className="dh-dock-item"
          aria-current={activeNavSection === 'ritme' ? 'true' : undefined}
          onClick={() => setActiveNavSection('ritme')}
        >
          <span>Ritme &amp; Kas</span>
        </a>
        <a
          href="#jadwal"
          className="dh-dock-item"
          aria-current={activeNavSection === 'jadwal' ? 'true' : undefined}
          onClick={() => setActiveNavSection('jadwal')}
        >
          <span>Personel</span>
        </a>
        <a
          href="#tools"
          className="dh-dock-item"
          aria-current={activeNavSection === 'tools' ? 'true' : undefined}
          onClick={() => setActiveNavSection('tools')}
        >
          <span>Tools</span>
        </a>
      </nav>

      {/* Modals */}
      <ScheduleImportDialog
        open={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        currentLabel={dataset.label}
        isCustomSchedule={Boolean(customDataset)}
        onImportSuccess={(nextDataset) => {
          setCustomDataset(nextDataset);
          try {
            localStorage.setItem(CUSTOM_SCHEDULE_STORAGE_KEY, JSON.stringify(nextDataset));
          } catch {
            // Ignore quota errors
          }
          if (!nextDataset.dates.includes(selectedDate) && nextDataset.dates.length > 0) {
            handleSelectDate(nextDataset.dates[0]);
          }
        }}
        onResetDefault={() => {
          setCustomDataset(null);
          try {
            localStorage.removeItem(CUSTOM_SCHEDULE_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
        }}
      />

      <FinanceConnectDialog
        open={financeDialogOpen}
        onClose={() => setFinanceDialogOpen(false)}
        initialConfig={financeConfig}
        connectedEmail={financeSummary?.userEmail || null}
        onConnected={(cfg) => {
          setFinanceConfig(cfg);
          try {
            localStorage.setItem(FINANCE_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
          } catch {
            // Ignore storage errors
          }
        }}
        onDisconnect={() => {
          setFinanceConfig(null);
          setFinanceSummary(null);
          setFinanceError(null);
          try {
            localStorage.removeItem(FINANCE_CONFIG_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
        }}
      />

      <PersonDetailDialog
        person={selectedPerson}
        dataset={dataset}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onClose={() => setSelectedPerson(null)}
      />

      <QuranQuickReaderDialog
        routine={activeReaderRoutine}
        externalQuranUrl={externalQuranUrl}
        isCheckedToday={
          activeReaderRoutine ? Boolean(dayQuranChecks[activeReaderRoutine.id]) : false
        }
        onToggleCheckedToday={() => {
          if (activeReaderRoutine) toggleQuranRoutine(activeReaderRoutine.id);
        }}
        onClose={() => setActiveReaderRoutine(null)}
      />
    </>
  );
};

export default App;

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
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

type ColorSchemePref = 'light' | 'dark' | 'system';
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
  const topSearchId = useId();
  const dateInputId = useId();
  const whSelectId = useId();
  const groupSelectId = useId();
  const quranUrlInputId = useId();
  const rosterSectionRef = useRef<HTMLElement | null>(null);
  const chipScrollerRef = useRef<HTMLDivElement | null>(null);

  const [jakartaNow, setJakartaNow] = useState(() => getJakartaNow());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJakartaNow(getJakartaNow());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Light airy cloud mode default per Gilar's visual reference, with full Dark & System support
  const [schemePref, setSchemePref] = useState<ColorSchemePref>(() => {
    try {
      const saved = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    } catch {
      // Ignore blocked storage
    }
    return 'light';
  });

  const applySchemePref = useCallback((next: ColorSchemePref) => {
    setSchemePref(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', next === 'system' ? 'light dark' : next);
    }
    try {
      localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, next);
    } catch {
      // Ignore blocked storage
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_STORAGE_KEY) {
        const val = e.newValue;
        const next: ColorSchemePref =
          val === 'dark' || val === 'light' || val === 'system' ? val : 'light';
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

  // Schedule dataset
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

  // Daily rhythm blocks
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

  // Lar Finance live connection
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
    schemePref === 'light'
      ? 'Tema: Terang'
      : schemePref === 'dark'
      ? 'Tema: Gelap'
      : 'Tema: Sistem';

  const handleCycleScheme = () => {
    const next: ColorSchemePref =
      schemePref === 'light' ? 'dark' : schemePref === 'dark' ? 'system' : 'light';
    applySchemePref(next);
  };

  const isViewingToday = selectedDate === jakartaNow.isoDate;
  const dayQuranChecks = quranChecks[selectedDate] || {};
  const completedQuranCount = QURAN_ROUTINES.filter((r) => Boolean(dayQuranChecks[r.id])).length;

  useEffect(() => {
    const container = chipScrollerRef.current;
    if (!container) return;
    const activeChip = container.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (activeChip) {
      const offset = activeChip.offsetLeft - container.offsetLeft;
      container.scrollTo({ left: Math.max(0, offset - 4), behavior: 'auto' });
    }
  }, [selectedDate]);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <div className="dh-shell">
        {/* Top Cloud Bar modeled on Left Screen of Reference Image */}
        <header className="dh-header">
          <span className="dh-avatar-circle" aria-hidden="true" title="Gilar Wahiditya Eka Putra">
            GW
          </span>

          <div className="dh-loc-center">
            <span className="dh-loc-eyebrow tabular">
              {formatDateIdShort(jakartaNow.isoDate)} • {jakartaNow.timeLabel}
            </span>
            <span className="dh-loc-main">
              <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M17.5 2.5L9.2 18.3L7.6 11.4L1.7 9.8L17.5 2.5Z"
                  fill="var(--cobalt-solid)"
                />
              </svg>
              <span>Ditya Hub • WH-A {OWNER_GROUP}</span>
            </span>
          </div>

          <div className="dh-header-right">
            <button
              type="button"
              onClick={toggleStealth}
              aria-pressed={isStealth}
              aria-label={isStealth ? 'Saldo disensor, ketuk untuk tampilkan' : 'Sensor nominal saldo (tombol B)'}
              title="Sensor nominal saldo (tombol B)"
              className="dh-circle-btn"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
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
            </button>

            <button
              type="button"
              onClick={handleCycleScheme}
              className="dh-circle-btn"
              aria-label={`Ubah tampilan (${cycleSchemeLabel})`}
              title={cycleSchemeLabel}
            >
              {schemePref === 'dark' ? (
                <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
                  <path
                    d="M10 2.3V4.2M10 15.8V17.7M2.3 10H4.2M15.8 10H17.7M4.5 4.5L5.9 5.9M14.1 14.1L15.5 15.5M15.5 4.5L14.1 5.9M5.9 14.1L4.5 15.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </header>

        {/* Desktop Nav Bar */}
        <div className="dh-desktop-bar">
          <nav className="dh-desktop-nav" aria-label="Navigasi utama">
            <a
              href="#beranda"
              className="dh-nav-link"
              aria-current={activeNavSection === 'beranda' ? 'true' : undefined}
              onClick={() => setActiveNavSection('beranda')}
            >
              Status Shift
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
              Ditya Tools
            </a>
          </nav>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-sky-sub)', fontWeight: 600 }}>
              {cycleSchemeLabel}
            </span>
            <button
              type="button"
              onClick={() => setImportDialogOpen(true)}
              className="dh-btn dh-btn-primary"
            >
              Unggah Jadwal Excel
            </button>
          </div>
        </div>

        <main id="main-content">
          {/* White Search Capsule + Circular Blue Filter Button (Exact Reference Top Block) */}
          <section id="beranda" aria-labelledby="stage-heading">
            <div className="dh-top-search-wrap">
              <label
                htmlFor={topSearchId}
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 650,
                  color: 'var(--text-sky-sub)',
                  marginBottom: '0.3rem',
                }}
              >
                Cari personel satu shift, jabatan, atau grup
              </label>
              <div className="dh-search-shell">
                <span className="dh-search-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                    <circle cx="9" cy="9" r="5.8" stroke="currentColor" strokeWidth="1.8" />
                    <path
                      d="M13.5 13.5L17.2 17.2"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <input
                  id={topSearchId}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim() && rosterTab !== 'ALL') {
                      setRosterTab('ALL');
                    }
                  }}
                  placeholder="Ketik nama rekan kerja (misal: Ajeng, Burhan, Checker)..."
                  className="dh-search-input"
                />
                <button
                  type="button"
                  onClick={() => {
                    setActiveNavSection('jadwal');
                    rosterSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="dh-search-action"
                  aria-label="Lompat ke filter daftar personel shift"
                  title="Filter personel shift"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M4 6H16M6.5 10H13.5M9 14H11"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              {searchQuery.trim() ? (
                <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <a href="#jadwal" className="dh-btn dh-btn-primary">
                    Lihat {totalFilteredCount} hasil pencarian di daftar personel
                  </a>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="dh-btn"
                  >
                    Bersihkan Cari
                  </button>
                </div>
              ) : null}
            </div>

            {/* Horizontal Pill Chips Row (Matching [All Jobs] [App Design] [Web Design]) */}
            <div
              ref={chipScrollerRef}
              className="dh-chip-scroller"
              role="region"
              aria-label="Pilih tanggal jadwal"
              tabIndex={0}
            >
              {!isViewingToday ? (
                <button
                  type="button"
                  onClick={() => handleSelectDate(jakartaNow.isoDate)}
                  className="dh-pill-chip"
                >
                  Kembali ke Hari Ini
                </button>
              ) : null}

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
                    className="dh-pill-chip tabular"
                  >
                    <span>
                      {isTodayChip ? 'Hari Ini' : `${chip.dow} ${chip.dayNum} ${chip.monthShort}`}
                    </span>
                    <span style={{ opacity: 0.9 }}>• {meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Section Header ("Suggested Works" + Date Jump) */}
            <div className="dh-sec-bar">
              <div className="dh-sec-heading">Panggung Shift Utama</div>
              <label
                htmlFor={dateInputId}
                className="dh-btn"
                style={{ paddingBlock: '0.2rem', borderRadius: '999px' }}
              >
                <span style={{ fontSize: '0.8rem' }}>Kalender:</span>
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
                    fontSize: '0.82rem',
                    minHeight: '38px',
                  }}
                />
              </label>
            </div>

            {/* Stacked 3D Royal-Blue & Violet Hero Card (Centerpiece from Reference Image) */}
            <div className="dh-deck-stack">
              <div className="dh-deck-layer-back" aria-hidden="true" />
              <div className="dh-deck-layer-mid" aria-hidden="true" />

              <div className="dh-hero-card">
                <div className="dh-hero-top">
                  <div className="dh-hero-identity">
                    <span className="dh-hero-emblem tabular" aria-hidden="true">
                      {shiftMeta.shortLabel}
                    </span>
                    <div>
                      <div className="dh-hero-kicker tabular">
                        {formatDateIdLong(selectedDate)} • Siklus 6-2
                      </div>
                      <h1 id="stage-heading" className="dh-hero-h1">
                        {isViewingToday
                          ? buildOwnerHeadline(ownerShiftInfo.code, streakInfo.tomorrowShift)
                          : `${shiftMeta.title} (${shiftMeta.hours})`}
                      </h1>
                    </div>
                  </div>
                </div>

                <p className="dh-hero-sub">
                  {ownerShiftInfo.isProjected
                    ? `Proyeksi otomatis pola 6-2 Group C (di luar rentang file Excel aktif). Besoknya: ${tomorrowMeta.title}.`
                    : ownerShiftInfo.code === 'OFF'
                    ? `Waktu pemulihan stamina, fokus 2 jam kuliah Sistem Informasi UT, dan persiapan sebelum besok (${tomorrowMeta.title}).`
                    : `Berangkat dari Pilangsari pukul ${shiftMeta.departTime}, jam kerja ${shiftMeta.hours}, tiba di rumah sekitar ${shiftMeta.arriveHomeTime}.`}
                </p>

                <div className="dh-hero-pills tabular">
                  <span className="dh-hero-pill">
                    {ownerShiftInfo.code === 'OFF'
                      ? `Libur ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`
                      : `Hari kerja ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`}
                  </span>
                  <span className="dh-hero-pill">
                    {ownerShiftInfo.code === 'OFF' && streakInfo.tomorrowShift === 'OFF'
                      ? `Besok masih OFF`
                      : `OFF lagi: ${streakInfo.daysUntilNextOff} hari (${formatDateIdShort(streakInfo.nextOffIso)})`}
                  </span>
                  <span className="dh-hero-pill">
                    {isDateInDataset && dutyLeads.spv.length
                      ? `Spv S${targetDutyShift}: ${dutyLeads.spv.join(', ')}`
                      : `Shift pantau: S${targetDutyShift}`}
                  </span>
                  {isDateInDataset && dutyLeads.leaders.length ? (
                    <span className="dh-hero-pill">
                      Leader: {dutyLeads.leaders.join(', ')}
                    </span>
                  ) : null}
                </div>

                <div className="dh-hero-bottom">
                  <div>
                    <div className="dh-hero-stat-main tabular">
                      {ownerShiftInfo.code === 'OFF'
                        ? `Besok: ${tomorrowMeta.hours}`
                        : shiftMeta.hours}
                    </div>
                    <div className="dh-hero-stat-sub">
                      {ownerShiftInfo.code === 'OFF'
                        ? `${tomorrowMeta.title} mulai besok`
                        : `Berangkat ${shiftMeta.departTime} dari Pilangsari`}
                    </div>
                  </div>

                  <a
                    href="#jadwal"
                    onClick={() => setActiveNavSection('jadwal')}
                    className="dh-hero-white-cta"
                  >
                    <span>Lihat Tim Shift</span>
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Asymmetric Daily Rhythm + Quran & Lar Finance White Cards */}
          <section id="ritme" className="dh-asymmetric-grid" aria-label="Ritme harian dan ekosistem pribadi">
            <div className="dh-card">
              <div className="dh-card-head">
                <div className="dh-card-head-left">
                  <span className="dh-blue-tile tabular" aria-hidden="true">
                    24J
                  </span>
                  <div>
                    <h2 className="dh-card-title">Timeline Ritme Harian</h2>
                    <p className="dh-card-sub">
                      Menyesuaikan otomatis jam kerja {shiftMeta.title}, PP 2 jam, kuliah UT 2 jam, dan tidur 6 jam.
                    </p>
                  </div>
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
              {/* AlQuranPWA Card styled like "Job List" item with Obsidian Pills */}
              <div className="dh-card">
                <div className="dh-card-head">
                  <div className="dh-card-head-left">
                    <span className="dh-blue-tile dh-violet-tile" aria-hidden="true">
                      QR
                    </span>
                    <div>
                      <h2 className="dh-card-title">Rutinitas Al-Quran</h2>
                      <p className="dh-card-sub tabular">
                        Selesai {completedQuranCount}/3 surat • Konsisten {quranStreakDays} hari penuh
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuranUrl((v) => !v)}
                    className="dh-btn"
                  >
                    {editingQuranUrl ? 'Tutup Tautan' : 'Atur URL'}
                  </button>
                </div>

                {editingQuranUrl ? (
                  <div className="dh-field" style={{ marginBottom: '0.85rem' }}>
                    <label htmlFor={quranUrlInputId} className="dh-label">
                      URL Web AlQuranPWA (opsional untuk membuka aplikasi penuh)
                    </label>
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
                ) : null}

                <div className="dh-routine-list">
                  {QURAN_ROUTINES.map((routine) => {
                    const checked = Boolean(dayQuranChecks[routine.id]);
                    return (
                      <div key={routine.id} className="dh-routine-card">
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            minHeight: '44px',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleQuranRoutine(routine.id)}
                            className="dh-checkbox"
                          />
                          <span style={{ flex: 1 }}>
                            <div
                              style={{
                                fontWeight: 750,
                                fontSize: '0.94rem',
                                textDecoration: checked ? 'line-through' : 'none',
                              }}
                            >
                              {routine.title}
                            </div>
                            <div className="dh-obsidian-tags" style={{ marginTop: '0.4rem' }}>
                              <span className="dh-obsidian-tag">{routine.surahLabel}</span>
                              <span className="dh-obsidian-tag">
                                {getRoutineTimingForShift(routine, ownerShiftInfo.code)}
                              </span>
                            </div>
                          </span>
                        </label>

                        <div className="dh-routine-bottom">
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {checked ? 'Tercatat tuntas hari ini' : 'Belum ditandai selesai'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveReaderRoutine(routine)}
                            className="dh-btn dh-btn-primary"
                            style={{ borderRadius: '999px' }}
                          >
                            Baca Surat
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Lar Finance Card */}
              <div className="dh-card">
                <div className="dh-card-head">
                  <div className="dh-card-head-left">
                    <span className="dh-blue-tile" aria-hidden="true">
                      RP
                    </span>
                    <div>
                      <h2 className="dh-card-title">Kas Lar Finance</h2>
                      <p className="dh-card-sub">
                        {financeSummary
                          ? `${financeSummary.monthLabel} • Sinkron ${financeSummary.fetchedAt} WIB`
                          : 'Pantau sisa anggaran & tabungan modal usaha'}
                      </p>
                    </div>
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
                    <div className="dh-obsidian-tags" style={{ marginBottom: '0.6rem' }}>
                      <span className="dh-obsidian-tag">Read-Only Sync</span>
                      <span className="dh-obsidian-tag">Stealth Mode Ready</span>
                    </div>
                    <p style={{ fontSize: '0.86rem', marginBottom: '0.8rem', color: 'var(--text-secondary)' }}>
                      Belum terhubung ke Supabase Lar Finance. Sambungkan URL project &amp; Anon Key
                      agar saldo bersih, pengeluaran harian, dan progres modal usaha tampil otomatis.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFinanceDialogOpen(true)}
                      className="dh-btn dh-btn-primary"
                      style={{ borderRadius: '999px' }}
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
          <section
            id="jadwal"
            ref={rosterSectionRef}
            className="dh-roster-section"
            aria-labelledby="roster-heading"
          >
            <div className="dh-sec-bar">
              <div>
                <h2 id="roster-heading" className="dh-sec-heading">
                  Daftar Penuh Personel Shift ({formatDateIdShort(selectedDate)})
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Ketuk kartu siapa saja untuk membandingkan jadwal penuh sebulan dengan jadwal lu.
                </p>
              </div>
              <span className="dh-shift-mini badge-cobalt tabular">
                {totalFilteredCount} personel aktif
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Filter shift pada tanggal terpilih"
              className="dh-tablist"
            >
              {(
                [
                  { id: '1', label: `Shift 1 (06-14)`, count: shiftCountsOnDate['1'] },
                  { id: '2', label: `Shift 2 (14-22)`, count: shiftCountsOnDate['2'] },
                  { id: '3', label: `Shift 3 (22-06)`, count: shiftCountsOnDate['3'] },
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
                <label htmlFor={whSelectId} className="dh-label">
                  Area Gudang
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
                  Grup Kerja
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
              <div className="dh-card" style={{ marginTop: '1rem' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.8rem' }}>
                  Tanggal <strong>{formatDateIdLong(selectedDate)}</strong> belum ada di file jadwal
                  Excel yang dimuat ({dataset.dates[0]} s/d {dataset.dates[dataset.dates.length - 1]}).
                  Unggah file jadwal bulan terbaru untuk melihat daftar penuh personel gudang.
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
              <div className="dh-card" style={{ marginTop: '1rem' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.8rem' }}>
                  Tidak ada personel yang cocok dengan kombinasi shift dan pencarian saat ini.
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
                  <div key={roleName}>
                    <div className="dh-role-heading">
                      <h3 className="dh-role-title">{roleName}</h3>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} className="tabular">
                        {people.length} orang
                      </span>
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
                            className="dh-person-card"
                          >
                            <div className="dh-person-top">
                              <span className="dh-person-left">
                                <span
                                  className={`dh-avatar-init ${isSameGroup ? 'dh-violet-tile' : ''}`}
                                  aria-hidden="true"
                                >
                                  {getInitials(person.name)}
                                </span>
                                <span>
                                  <div className="dh-person-name">
                                    {person.name}
                                    {isOwner ? ' (Lu)' : ''}
                                  </div>
                                  <div className="dh-person-sub">{person.position}</div>
                                </span>
                              </span>
                              <span className={`dh-shift-mini tabular ${shiftBadgeClass(pShift)}`}>
                                {pMeta.shortLabel}
                              </span>
                            </div>

                            <div className="dh-obsidian-tags">
                              <span className="dh-obsidian-tag">{person.warehouse}</span>
                              <span className="dh-obsidian-tag">
                                {isSameGroup ? `${person.group} • Tim Lu` : person.group}
                              </span>
                              {person.company ? (
                                <span className="dh-obsidian-tag">{person.company}</span>
                              ) : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 4: Ditya Tools Launchpad */}
          <section id="tools" style={{ marginTop: '1.6rem' }} aria-labelledby="tools-heading">
            <div className="dh-sec-bar">
              <div>
                <h2 id="tools-heading" className="dh-sec-heading">
                  Pintasan Cepat Ditya Tools
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Utilitas harian bebas iklan untuk dokumen gudang WH maupun modul kuliah UT.
                </p>
              </div>
              <a
                href={DITYA_TOOLS_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="dh-sec-link"
              >
                <span>Buka Semua Tools</span>
              </a>
            </div>

            <div className="dh-tools-grid">
              {DITYA_TOOL_SHORTCUTS.map((tool) => (
                <a
                  key={tool.id}
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dh-tool-card"
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ fontWeight: 750, fontSize: '0.95rem' }}>{tool.name}</span>
                      <span className="dh-obsidian-tag">{tool.category}</span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                      {tool.purpose}
                    </p>
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--cobalt-tint-text)' }}>
                    Jalankan Tool
                  </span>
                </a>
              ))}
            </div>
          </section>
        </main>

        <footer className="dh-footer">
          <span>Ditya Hub • Ruang kendali pribadi Gilar Wahiditya Eka Putra (WH-A Group C)</span>
          <span className="tabular">Data aktif: {dataset.label}</span>
        </footer>
      </div>

      {/* Curved Bottom Bar with Center Elevated Royal-Blue '+' Button (Modeled on Reference Image) */}
      <nav className="dh-dock" aria-label="Navigasi layar bawah">
        <a
          href="#beranda"
          className="dh-dock-item"
          aria-current={activeNavSection === 'beranda' ? 'true' : undefined}
          onClick={() => setActiveNavSection('beranda')}
        >
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M3 8.5L10 3L17 8.5V16.5H12.2V11.8H7.8V16.5H3V8.5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
          <span>Shift</span>
        </a>

        <a
          href="#ritme"
          className="dh-dock-item"
          aria-current={activeNavSection === 'ritme' ? 'true' : undefined}
          onClick={() => setActiveNavSection('ritme')}
        >
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.7" />
            <path
              d="M10 6.2V10.2L12.8 12"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
          <span>Ritme</span>
        </a>

        <div className="dh-dock-fab-wrap">
          <button
            type="button"
            onClick={() => setImportDialogOpen(true)}
            className="dh-dock-fab"
            aria-label="Unggah atau perbarui jadwal Excel WH"
            title="Unggah jadwal Excel WH"
          >
            <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 4.2V15.8M4.2 10H15.8"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <a
          href="#jadwal"
          className="dh-dock-item"
          aria-current={activeNavSection === 'jadwal' ? 'true' : undefined}
          onClick={() => setActiveNavSection('jadwal')}
        >
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="7.5" cy="7" r="2.6" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="13.5" cy="7.8" r="2.1" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M3 15.8C3 13.4 5 11.8 7.5 11.8C10 11.8 12 13.4 12 15.8M12.2 15.8C12.4 14 13.7 12.8 15.6 12.8C16.5 12.8 17.3 13.1 17.8 13.7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span>Personel</span>
        </a>

        <a
          href="#tools"
          className="dh-dock-item"
          aria-current={activeNavSection === 'tools' ? 'true' : undefined}
          onClick={() => setActiveNavSection('tools')}
        >
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
            <rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
            <rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
            <rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
          </svg>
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

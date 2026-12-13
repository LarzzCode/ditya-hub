import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL } from './data/defaultScheduleCsv';
import { parseDelimitedSchedule } from './lib/scheduleParser';
import {
  OWNER_GROUP,
  ROLE_ORDER,
  addDaysIso,
  buildDailyRhythm,
  buildOwnerHeadline,
  buildSleepTransitionProtocol,
  computeOwnerStreakAndNextOff,
  formatDateChip,
  formatDateIdLong,
  formatDateIdShort,
  formatDurationId,
  getInitials,
  getJakartaNow,
  getNextUpAgenda,
  getShiftMeta,
  isBlockActiveAtMinute,
  resolveOwnerShiftForDate,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from './lib/shiftEngine';
import {
  DEFAULT_QURAN_WEB_URL,
  DITYA_HUB_SYNC_SQL,
  DITYA_TOOLS_WEB_URL,
  DITYA_TOOL_SHORTCUTS,
  FINANCE_CONFIG_STORAGE_KEY,
  LAR_FINANCE_WEB_URL,
  QURAN_CHECK_STORAGE_KEY,
  QURAN_ROUTINES,
  QURAN_URL_STORAGE_KEY,
  STEALTH_STORAGE_KEY,
  fetchDityaHubCloudState,
  fetchFinanceMonthlySummary,
  fetchSharedQuranChecks,
  formatRupiah,
  getFinanceSupabaseClient,
  getRoutineTimingForShift,
  mergeQuranChecks,
  mergeRhythmChecks,
  postSharedQuranMerge,
  postSharedQuranToggle,
  upsertDityaHubCloudState,
  fetchQuickLinks,
  createQuickLink,
  deleteQuickLink,
  triggerTelegramBriefing,
  fetchHandoffItems,
  createHandoffItem,
  toggleHandoffItemStatus,
  deleteHandoffItem,
  clearDoneHandoffItems,
  fetchUptimeStatus,
  triggerUptimeCheck,
  addUptimeTarget,
  deleteUptimeTarget,
  type CloudSyncStatus,
  type DityaToolShortcut,
  type FinanceConnectionConfig,
  type FinanceLiveSummary,
  type HandoffDevice,
  type HandoffItem,
  type HandoffStatus,
  type QuickLinkCategory,
  type QuickLinkItem,
  type QuranRoutineItem,
  type UptimeMonitorItem,
} from './lib/ecosystemData';
import { ScheduleImportDialog } from './components/ScheduleImportDialog';
import { FinanceConnectDialog } from './components/FinanceConnectDialog';
import { PersonDetailDialog } from './components/PersonDetailDialog';
import { QuranQuickReaderDialog } from './components/QuranQuickReaderDialog';
import { ScheduleShareDialog } from './components/ScheduleShareDialog';
import { ShiftOverlapDialog } from './components/ShiftOverlapDialog';
import {
  WorkspaceUtilityDeck,
  type UtilityDeckTab,
  type WeekShiftPulseItem,
} from './components/WorkspaceUtilityDeck';
import { StandByModeOverlay } from './components/StandByModeOverlay';
import { TelegramBotDialog } from './components/TelegramBotDialog';
import { LiveSkyAtmosphere } from './components/LiveSkyAtmosphere';
import { PrivacyLockDialog } from './components/PrivacyLockDialog';
import { PrivacyLockScreen } from './components/PrivacyLockScreen';
import { SpotlightDialog } from './components/SpotlightDialog';
import {
  SKY_ATMOSPHERE_STORAGE_KEY,
  SKY_MODE_OPTIONS,
  parseSkyAtmosphereMode,
  resolveSkyAtmosphere,
  type SkyAtmosphereMode,
} from './lib/skyAtmosphere';
import {
  loadTapticEnabled,
  saveTapticEnabled,
  triggerTaptic,
  type TapticKind,
} from './lib/tapticEngine';
import {
  deleteCloudPrivacyLockConfig,
  fetchCloudPrivacyLockConfig,
  loadPrivacyLockConfig,
  mergeCloudWithLocalPrivacyLock,
  pushCloudPrivacyLockConfig,
  savePrivacyLockConfig,
  shouldAutoLock,
  type PrivacyLockConfig,
} from './lib/privacyLock';
import {
  computeHorizontalDragOffset,
  computePullRefreshProgress,
  resolveSwipeTargetView,
  shouldIgnoreGestureTarget,
} from './lib/mobileGestures';
import {
  buildLiveActivities,
  type LiveActivityCtaTarget,
} from './lib/liveActivity';
import {
  buildEcosystemStageApps,
  resolveStageLaunch,
  type StageAppDescriptor,
  type StageAppId,
  type StageExpandedMode,
  type StageWindowMode,
} from './lib/stageManager';
import { DynamicIslandLiveActivity } from './components/DynamicIslandLiveActivity';
import { StageManagerWorkspace } from './components/StageManagerWorkspace';
import { DityaDropDialog } from './components/DityaDropDialog';
import { WeatherIcon } from './components/WeatherIcon';
import { WeatherRadarDialog } from './components/WeatherRadarDialog';
import {
  clearPilangsariWeatherCache,
  fetchPilangsariWeather,
  type CommuteWeatherSummary,
} from './lib/commuteWeather';
import type { SpotlightAction, SpotlightContext } from './lib/spotlightEngine';

const CUSTOM_SCHEDULE_STORAGE_KEY = 'ditya-hub-custom-schedule-v1';
const RHYTHM_CHECK_STORAGE_KEY = 'ditya-hub-rhythm-checks-v1';
const COLOR_SCHEME_STORAGE_KEY = 'ditya-hub-color-scheme';
const REMINDERS_STORAGE_KEY = 'ditya-hub-reminders-v1';
const NOTIFIED_LOG_STORAGE_KEY = 'ditya-hub-notified-v1';
const SLEEP_LOG_STORAGE_KEY = 'ditya-hub-sleep-log-v1';

type HubView = 'home' | 'shift' | 'finance' | 'quran' | 'tools';
type ShiftSubTab = 'my_rhythm' | 'warehouse_roster';
type ColorSchemePref = 'dark' | 'light' | 'system';
type RosterTabFilter = '1' | '2' | '3' | 'MID_BACKUP' | 'OFF' | 'ALL';
type ToolCategoryFilter = 'ALL' | DityaToolShortcut['category'];

const VIEW_INDEX: Record<HubView, number> = {
  home: 0,
  shift: 1,
  finance: 2,
  quran: 3,
  tools: 4,
};

function parseHashToView(hash: string): HubView {
  const clean = hash.replace(/^#/, '').trim().toLowerCase();
  if (clean === 'shift' || clean === 'finance' || clean === 'quran' || clean === 'tools') {
    return clean;
  }
  return 'home';
}

function greetingByMinute(minuteOfDay: number): string {
  if (minuteOfDay >= 180 && minuteOfDay < 660) return 'Selamat pagi, Gilar';
  if (minuteOfDay >= 660 && minuteOfDay < 900) return 'Selamat siang, Gilar';
  if (minuteOfDay >= 900 && minuteOfDay < 1110) return 'Selamat sore, Gilar';
  return 'Selamat malam, Gilar';
}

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

  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewWrapRef = useRef<HTMLDivElement | null>(null);
  const dockIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const chipScrollerRef = useRef<HTMLDivElement | null>(null);
  const topbarRef = useRef<HTMLElement | null>(null);

  const [activeView, setActiveView] = useState<HubView>(() =>
    typeof window !== 'undefined' ? parseHashToView(window.location.hash) : 'home'
  );
  const [transitionDir, setTransitionDir] = useState<'forward' | 'backward' | 'none'>('none');
  const [hasNavigated, setHasNavigated] = useState(false);
  const [shiftSubTab, setShiftSubTab] = useState<ShiftSubTab>('my_rhythm');
  const [toolFilter, setToolFilter] = useState<ToolCategoryFilter>('ALL');
  const [mobileTopbarOpen, setMobileTopbarOpen] = useState(false);

  // iPadOS 27 Stage Manager (Slide-Over & Split View Workspace)
  const [stageMode, setStageMode] = useState<StageWindowMode>('closed');
  const [lastExpandedStageMode, setLastExpandedStageMode] = useState<StageExpandedMode>('slide_over');
  const [stageApp, setStageApp] = useState<StageAppDescriptor>(() => buildEcosystemStageApps().tools);
  const externalQuranUrlRef = useRef<string>(DEFAULT_QURAN_WEB_URL);

  const openInStageManager = useCallback(
    (input: {
      appId?: StageAppId;
      url?: string;
      title?: string;
      preferredMode?: StageExpandedMode;
    }) => {
      const resolved = resolveStageLaunch(input, externalQuranUrlRef.current, stageMode);
      setStageApp(resolved.app);
      setLastExpandedStageMode(resolved.mode);
      setStageMode(resolved.mode);
      setMobileTopbarOpen(false);
    },
    [stageMode]
  );

  const handleToggleStageManager = useCallback(() => {
    setMobileTopbarOpen(false);
    setStageMode((prev) => {
      if (prev === 'closed' || prev === 'minimized') {
        return lastExpandedStageMode;
      }
      return 'minimized';
    });
  }, [lastExpandedStageMode]);

  // Feature #3 (iOS Taptic Engine): Haptic Vibration + Organic Web Audio Clicks
  const [tapticEnabled, setTapticEnabled] = useState<boolean>(() => loadTapticEnabled());
  const tapticEnabledRef = useRef(tapticEnabled);
  tapticEnabledRef.current = tapticEnabled;
  const fireTaptic = useCallback((kind: TapticKind) => {
    triggerTaptic(kind, tapticEnabledRef.current);
  }, []);

  const handleToggleTaptic = useCallback(() => {
    setTapticEnabled((prev) => {
      const next = !prev;
      saveTapticEnabled(next);
      if (next) {
        triggerTaptic('toggle', true);
      }
      return next;
    });
  }, []);

  // Feature #2 (Biometric Privacy Lock): WebAuthn Face ID / Fingerprint + Cross-Device Cloud PIN
  const [privacyLockConfig, setPrivacyLockConfig] = useState<PrivacyLockConfig | null>(() =>
    loadPrivacyLockConfig()
  );
  const [privacyLockDialogOpen, setPrivacyLockDialogOpen] = useState(false);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    const cfg = loadPrivacyLockConfig();
    return Boolean(cfg?.enabled && cfg.lockOnStartup);
  });
  const lastHiddenAtRef = useRef<number>(0);
  const sessionUnlockedRef = useRef<boolean>(false);

  const syncPrivacyLockFromCloud = useCallback(async () => {
    const res = await fetchCloudPrivacyLockConfig();
    if (!res.reachable) return;
    const local = loadPrivacyLockConfig();
    const merged = mergeCloudWithLocalPrivacyLock(res.config, local);
    setPrivacyLockConfig(merged);
    savePrivacyLockConfig(merged);
    if (!merged?.enabled) {
      setIsAppLocked(false);
    } else if (merged.lockOnStartup && !sessionUnlockedRef.current) {
      setIsAppLocked(true);
    }
  }, []);

  useEffect(() => {
    void syncPrivacyLockFromCloud();
  }, [syncPrivacyLockFromCloud]);

  const handleSavePrivacyConfig = useCallback(async (nextCfg: PrivacyLockConfig | null) => {
    setPrivacyLockConfig(nextCfg);
    savePrivacyLockConfig(nextCfg);
    if (!nextCfg?.enabled) {
      sessionUnlockedRef.current = true;
      setIsAppLocked(false);
      await deleteCloudPrivacyLockConfig();
    } else {
      sessionUnlockedRef.current = true;
      await pushCloudPrivacyLockConfig(nextCfg);
    }
  }, []);

  const handleLockAppNow = useCallback(() => {
    if (!privacyLockConfig?.enabled) {
      setPrivacyLockDialogOpen(true);
      return;
    }
    fireTaptic('lock');
    sessionUnlockedRef.current = false;
    setMobileTopbarOpen(false);
    setIsAppLocked(true);
  }, [fireTaptic, privacyLockConfig]);

  useEffect(() => {
    if (!privacyLockConfig?.enabled) return;
    const onVisibilityChange = () => {
      if (privacyLockDialogOpen) return;
      if (document.visibilityState === 'hidden') {
        lastHiddenAtRef.current = Date.now();
        if (privacyLockConfig.autoLockMinutes === -1) {
          sessionUnlockedRef.current = false;
          setIsAppLocked(true);
        }
      } else if (document.visibilityState === 'visible') {
        if (shouldAutoLock(lastHiddenAtRef.current, Date.now(), privacyLockConfig.autoLockMinutes)) {
          sessionUnlockedRef.current = false;
          setIsAppLocked(true);
        }
        lastHiddenAtRef.current = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [privacyLockConfig, privacyLockDialogOpen]);

  const navigateToView = useCallback(
    (target: HubView, forcedDir?: 'forward' | 'backward' | 'tab') => {
      setMobileTopbarOpen(false);
      if (target === activeView) return;
      fireTaptic('tap');
      const dir: 'forward' | 'backward' | 'none' =
        forcedDir === 'tab'
          ? 'none'
          : forcedDir ||
            (VIEW_INDEX[target] > VIEW_INDEX[activeView] ? 'forward' : 'backward');

      setHasNavigated(true);
      setTransitionDir(dir);
      setActiveView(target);
      const nextHash = target === 'home' ? '#home' : `#${target}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      if (window.scrollY > 4) {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      window.requestAnimationFrame(() => {
        stageRef.current?.focus({ preventScroll: true });
      });
    },
    [activeView, fireTaptic]
  );

  useEffect(() => {
    const onHashOrPop = () => {
      const target = parseHashToView(window.location.hash);
      setActiveView((current) => {
        if (current === target) return current;
        return target;
      });
    };
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('hashchange', onHashOrPop);
    return () => {
      window.removeEventListener('popstate', onHashOrPop);
      window.removeEventListener('hashchange', onHashOrPop);
    };
  }, []);

  const [jakartaNow, setJakartaNow] = useState(() => getJakartaNow());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJakartaNow(getJakartaNow());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Calm Dark Spatial default with Soft Light & System override
  const [schemePref, setSchemePref] = useState<ColorSchemePref>(() => {
    try {
      const saved = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    } catch {
      // Ignore storage error
    }
    return 'dark';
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
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_STORAGE_KEY) {
        const val = e.newValue;
        const next: ColorSchemePref =
          val === 'dark' || val === 'light' || val === 'system' ? val : 'dark';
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
    fireTaptic('toggle');
    setIsStealth((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STEALTH_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, [fireTaptic]);

  const [spotlightOpen, setSpotlightOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAppLocked) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 's' && !isEditable) {
        e.preventDefault();
        fireTaptic('toggle');
        handleToggleStageManager();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditable) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setSpotlightOpen(true);
        return;
      }

      if (e.shiftKey && e.key.toLowerCase() === 'l' && privacyLockConfig?.enabled) {
        e.preventDefault();
        handleLockAppNow();
        return;
      }

      if (e.key.toLowerCase() !== 'b') return;
      e.preventDefault();
      toggleStealth();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fireTaptic, handleLockAppNow, handleToggleStageManager, isAppLocked, privacyLockConfig, toggleStealth]);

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

  // Today's own shift summary (specifically for Beranda greeting even if selectedDate changed inside Shift view)
  const todayShiftInfo = useMemo(
    () => resolveOwnerShiftForDate(dataset, jakartaNow.isoDate),
    [dataset, jakartaNow.isoDate]
  );
  const todayStreakInfo = useMemo(
    () => computeOwnerStreakAndNextOff(dataset, jakartaNow.isoDate),
    [dataset, jakartaNow.isoDate]
  );
  const todayMeta = useMemo(() => getShiftMeta(todayShiftInfo.code), [todayShiftInfo.code]);
  const todayTomorrowMeta = useMemo(
    () => getShiftMeta(todayStreakInfo.tomorrowShift),
    [todayStreakInfo.tomorrowShift]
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

  useEffect(() => {
    if (activeView !== 'shift' || shiftSubTab !== 'my_rhythm') return;
    const container = chipScrollerRef.current;
    if (!container) return;
    const activeChip = container.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (activeChip) {
      const offset = activeChip.offsetLeft - container.offsetLeft;
      container.scrollTo({ left: Math.max(0, offset - 4), behavior: 'auto' });
    }
  }, [activeView, shiftSubTab, selectedDate]);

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

  // Feature #3: Circadian & Sleep Transition Protocol + 6h Sleep Log
  const [sleepLog, setSleepLog] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(SLEEP_LOG_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleSleepAchieved = (dateIso: string) => {
    setSleepLog((prev) => {
      const next = { ...prev, [dateIso]: !prev[dateIso] };
      try {
        localStorage.setItem(SLEEP_LOG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const sleepProtocol = useMemo(() => {
    const dayAfterShift = resolveOwnerShiftForDate(
      dataset,
      addDaysIso(selectedDate, 2)
    ).code;
    return buildSleepTransitionProtocol(
      ownerShiftInfo.code,
      streakInfo.tomorrowShift,
      dayAfterShift
    );
  }, [dataset, ownerShiftInfo.code, selectedDate, streakInfo.tomorrowShift]);

  const sleepAchievedLast7Days = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 7; i += 1) {
      const iso = addDaysIso(jakartaNow.isoDate, -i);
      if (sleepLog[iso]) count += 1;
    }
    return count;
  }, [jakartaNow.isoDate, sleepLog]);

  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [dropDialogOpen, setDropDialogOpen] = useState(false);

  // AlQuranPWA checks & streak
  const [quranChecks, setQuranChecks] = useState<Record<string, Record<string, boolean>>>(() => {
    try {
      const saved = localStorage.getItem(QURAN_CHECK_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, Record<string, boolean>>) : {};
    } catch {
      return {};
    }
  });

  const toggleQuranRoutine = (routineId: QuranRoutineItem['id'], dateKey: string = jakartaNow.isoDate) => {
    const currentlyChecked = Boolean(quranChecks[dateKey]?.[routineId]);
    const nextCompleted = !currentlyChecked;
    fireTaptic(nextCompleted ? 'success' : 'tap');

    setQuranChecks((prev) => {
      const dayRecord = prev[dateKey] || {};
      const next = {
        ...prev,
        [dateKey]: {
          ...dayRecord,
          [routineId]: nextCompleted,
        },
      };
      try {
        localStorage.setItem(QURAN_CHECK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });

    void postSharedQuranToggle(dateKey, routineId, nextCompleted).then((syncedChecks) => {
      if (!syncedChecks) return;
      setQuranChecks(syncedChecks);
      try {
        localStorage.setItem(QURAN_CHECK_STORAGE_KEY, JSON.stringify(syncedChecks));
      } catch {
        // Ignore storage error
      }
    });
  };

  const sharedQuranInitialMergeDoneRef = useRef(false);

  const syncQuranFromSharedApi = useCallback(async () => {
    const remote = await fetchSharedQuranChecks();
    if (!remote) return;

    const remoteHasAny = Object.keys(remote).length > 0;
    let finalChecks = remote;

    if (!sharedQuranInitialMergeDoneRef.current) {
      sharedQuranInitialMergeDoneRef.current = true;
      const localChecks = quranChecksRef.current;
      const localHasAny = Object.keys(localChecks).length > 0;
      if (!remoteHasAny && localHasAny) {
        const pushed = await postSharedQuranMerge(localChecks);
        if (pushed) finalChecks = pushed;
      }
    }

    setQuranChecks(finalChecks);
    try {
      localStorage.setItem(QURAN_CHECK_STORAGE_KEY, JSON.stringify(finalChecks));
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    void syncQuranFromSharedApi();

    const onFocus = () => {
      void syncQuranFromSharedApi();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncQuranFromSharedApi();
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [syncQuranFromSharedApi]);

  useEffect(() => {
    if (activeView === 'quran' || activeView === 'home') {
      void syncQuranFromSharedApi();
    }
  }, [activeView, syncQuranFromSharedApi]);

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
      const saved = localStorage.getItem(QURAN_URL_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {
      // Ignore storage error
    }
    return DEFAULT_QURAN_WEB_URL;
  });
  externalQuranUrlRef.current = externalQuranUrl;
  const [editingQuranUrl, setEditingQuranUrl] = useState(false);
  const [activeReaderRoutine, setActiveReaderRoutine] = useState<QuranRoutineItem | null>(null);

  const builtInEnvConfig = useMemo<FinanceConnectionConfig | null>(() => {
    const envUrl = (
      (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
      (import.meta.env.VITE_LAR_FINANCE_SUPABASE_URL as string | undefined) ||
      ''
    ).trim();
    const envKey = (
      (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ||
      (import.meta.env.VITE_LAR_FINANCE_SUPABASE_KEY as string | undefined) ||
      ''
    ).trim();
    if (envUrl && envKey) {
      return { supabaseUrl: envUrl, supabaseAnonKey: envKey };
    }
    return null;
  }, []);

  // Lar Finance live connection (prefers built-in Cloudflare VITE_SUPABASE_* env vars)
  const [financeConfig, setFinanceConfig] = useState<FinanceConnectionConfig | null>(() => {
    try {
      const saved = localStorage.getItem(FINANCE_CONFIG_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as FinanceConnectionConfig;
    } catch {
      // Ignore storage error
    }
    const envUrl = (
      (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
      (import.meta.env.VITE_LAR_FINANCE_SUPABASE_URL as string | undefined) ||
      ''
    ).trim();
    const envKey = (
      (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ||
      (import.meta.env.VITE_LAR_FINANCE_SUPABASE_KEY as string | undefined) ||
      ''
    ).trim();
    return envUrl && envKey ? { supabaseUrl: envUrl, supabaseAnonKey: envKey } : null;
  });

  const [financeSummary, setFinanceSummary] = useState<FinanceLiveSummary | null>(null);
  const [financeNeedsLogin, setFinanceNeedsLogin] = useState(false);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [financeDialogOpen, setFinanceDialogOpen] = useState(false);

  // Feature #2: Opt-in Local PWA Reminders & Live Next Up Countdown
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(REMINDERS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  const nextUp = useMemo(
    () =>
      getNextUpAgenda(
        todayShiftInfo.code,
        todayStreakInfo.tomorrowShift,
        jakartaNow.minuteOfDay
      ),
    [todayShiftInfo.code, todayStreakInfo.tomorrowShift, jakartaNow.minuteOfDay]
  );

  const dispatchLocalNotification = useCallback(async (title: string, body: string, tag: string) => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            tag,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
          });
          return;
        }
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(title, { body, tag, icon: '/icon-192.png' });
      }
    } catch {
      // Ignore notification permission edge cases
    }
  }, []);

  const handleToggleReminders = useCallback(async () => {
    setReminderNotice(null);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setReminderNotice('Browser ini belum mendukung notifikasi lokal.');
      return;
    }

    if (remindersEnabled) {
      setRemindersEnabled(false);
      try {
        localStorage.setItem(REMINDERS_STORAGE_KEY, '0');
      } catch {
        // Ignore storage error
      }
      return;
    }

    if (Notification.permission === 'denied') {
      setReminderNotice('Izin notifikasi diblokir di pengaturan browser.');
      return;
    }

    let permission: NotificationPermission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        setReminderNotice('Gagal meminta izin notifikasi.');
        return;
      }
    }

    if (permission === 'granted') {
      setRemindersEnabled(true);
      try {
        localStorage.setItem(REMINDERS_STORAGE_KEY, '1');
      } catch {
        // Ignore storage error
      }
      void dispatchLocalNotification(
        'Pengingat Ditya Hub Aktif',
        `Berikutnya: ${nextUp.nextBlock.title} (${formatDurationId(nextUp.minutesUntilNext)}).`,
        'ditya-hub-welcome'
      );
    } else if (permission === 'denied') {
      setReminderNotice('Izin notifikasi diblokir di pengaturan browser.');
    }
  }, [dispatchLocalNotification, nextUp.minutesUntilNext, nextUp.nextBlock.title, remindersEnabled]);

  useEffect(() => {
    if (!remindersEnabled || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const todayBlocks = buildDailyRhythm(todayShiftInfo.code);
    const eligibleCategories = new Set(['commute', 'work', 'quran', 'study']);
    let notifiedMap: Record<string, boolean> = {};
    try {
      const saved = localStorage.getItem(NOTIFIED_LOG_STORAGE_KEY);
      if (saved) notifiedMap = JSON.parse(saved) as Record<string, boolean>;
    } catch {
      notifiedMap = {};
    }

    let changed = false;
    const cleanedMap: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(notifiedMap)) {
      if (k.startsWith(`${jakartaNow.isoDate}:`) && v) {
        cleanedMap[k] = true;
      }
    }

    for (const block of todayBlocks) {
      if (!eligibleCategories.has(block.category)) continue;
      const delta = block.startMinute - jakartaNow.minuteOfDay;
      if (delta >= 0 && delta <= 15) {
        const dedupKey = `${jakartaNow.isoDate}:${block.id}`;
        if (!cleanedMap[dedupKey]) {
          cleanedMap[dedupKey] = true;
          changed = true;
          const timingText = delta === 0 ? 'Dimulai sekarang' : `Dalam ${delta} menit`;
          void dispatchLocalNotification(
            `${block.title} (${block.timeRange} WIB)`,
            `${timingText}. ${block.detail}`,
            dedupKey
          );
        }
      }
    }

    if (changed) {
      try {
        localStorage.setItem(NOTIFIED_LOG_STORAGE_KEY, JSON.stringify(cleanedMap));
      } catch {
        // Ignore storage error
      }
    }
  }, [
    dispatchLocalNotification,
    jakartaNow.isoDate,
    jakartaNow.minuteOfDay,
    remindersEnabled,
    todayShiftInfo.code,
  ]);

  // Feature #5: Cross-Device Supabase Cloud Sync (ditya_hub_state)
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncAt, setCloudSyncAt] = useState<string>('');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);
  const cloudHydratedRef = useRef(false);

  const quranChecksRef = useRef(quranChecks);
  quranChecksRef.current = quranChecks;
  const rhythmChecksRef = useRef(rhythmChecks);
  rhythmChecksRef.current = rhythmChecks;
  const customDatasetRef = useRef(customDataset);
  customDatasetRef.current = customDataset;
  const remindersEnabledRef = useRef(remindersEnabled);
  remindersEnabledRef.current = remindersEnabled;

  const pullAndSyncCloudState = useCallback(async (cfg: FinanceConnectionConfig | null) => {
    if (!cfg) {
      setCloudSyncStatus('needs_login');
      return;
    }
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const client = getFinanceSupabaseClient(cfg);
      const res = await fetchDityaHubCloudState(client);
      if (res.status === 'needs_login') {
        setCloudSyncStatus('needs_login');
        return;
      }
      if (res.status === 'table_missing') {
        setCloudSyncStatus('table_missing');
        return;
      }
      if (res.status === 'error' || !res.data) {
        setCloudSyncStatus('error');
        setCloudSyncError(res.errorMessage || 'Gagal menyinkronkan status cloud.');
        return;
      }

      const mergedQuran = mergeQuranChecks(quranChecksRef.current, res.data.quranChecks);
      const mergedRhythm = mergeRhythmChecks(rhythmChecksRef.current, res.data.rhythmChecks);
      const adoptedSchedule = customDatasetRef.current || res.data.customSchedule;
      const mergedReminders = remindersEnabledRef.current || res.data.remindersEnabled;

      setQuranChecks(mergedQuran);
      setRhythmChecks(mergedRhythm);
      if (!customDatasetRef.current && res.data.customSchedule) {
        setCustomDataset(res.data.customSchedule);
      }
      if (!remindersEnabledRef.current && res.data.remindersEnabled) {
        setRemindersEnabled(true);
      }

      try {
        localStorage.setItem(QURAN_CHECK_STORAGE_KEY, JSON.stringify(mergedQuran));
        localStorage.setItem(RHYTHM_CHECK_STORAGE_KEY, JSON.stringify(mergedRhythm));
        if (adoptedSchedule) {
          localStorage.setItem(CUSTOM_SCHEDULE_STORAGE_KEY, JSON.stringify(adoptedSchedule));
        }
        if (mergedReminders) {
          localStorage.setItem(REMINDERS_STORAGE_KEY, '1');
        }
      } catch {
        // Ignore storage error
      }

      cloudHydratedRef.current = true;
      const pushRes = await upsertDityaHubCloudState(client, {
        quranChecks: mergedQuran,
        rhythmChecks: mergedRhythm,
        customSchedule: adoptedSchedule,
        remindersEnabled: mergedReminders,
      });

      if (pushRes.status === 'table_missing') {
        setCloudSyncStatus('table_missing');
        return;
      }
      if (pushRes.status === 'error') {
        setCloudSyncStatus('error');
        setCloudSyncError(pushRes.errorMessage || 'Gagal menyimpan status cloud.');
        return;
      }

      setCloudSyncStatus('synced');
      setCloudSyncAt(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Jakarta',
        })
      );
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(err instanceof Error ? err.message : 'Gagal menyinkronkan status cloud.');
    }
  }, []);

  const refreshFinanceSummary = useCallback(
    async (cfg: FinanceConnectionConfig | null) => {
      if (!cfg) {
        setFinanceSummary(null);
        setFinanceNeedsLogin(false);
        setFinanceError(null);
        setCloudSyncStatus('needs_login');
        return;
      }
      setFinanceLoading(true);
      setFinanceError(null);
      setFinanceNeedsLogin(false);
      try {
        const client = getFinanceSupabaseClient(cfg);
        const summary = await fetchFinanceMonthlySummary(client, jakartaNow.isoDate);
        if (!summary) {
          setFinanceNeedsLogin(true);
          setFinanceSummary(null);
          setCloudSyncStatus('needs_login');
        } else {
          setFinanceNeedsLogin(false);
          setFinanceSummary(summary);
          void pullAndSyncCloudState(cfg);
        }
      } catch (err) {
        setFinanceError(
          err instanceof Error ? err.message : 'Gagal memuat data kas dari Supabase Lar Finance.'
        );
      } finally {
        setFinanceLoading(false);
      }
    },
    [jakartaNow.isoDate, pullAndSyncCloudState]
  );

  // Debounced auto-save to Supabase Cloud Sync after initial hydration
  useEffect(() => {
    if (!financeConfig || !financeSummary || !cloudHydratedRef.current) return;
    if (cloudSyncStatus !== 'synced') return;

    const timer = window.setTimeout(async () => {
      const client = getFinanceSupabaseClient(financeConfig);
      const res = await upsertDityaHubCloudState(client, {
        quranChecks,
        rhythmChecks,
        customSchedule: customDataset,
        remindersEnabled,
      });
      if (res.status === 'synced') {
        setCloudSyncAt(
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Jakarta',
          })
        );
      } else if (res.status === 'table_missing') {
        setCloudSyncStatus('table_missing');
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    cloudSyncStatus,
    customDataset,
    financeConfig,
    financeSummary,
    quranChecks,
    remindersEnabled,
    rhythmChecks,
  ]);

  const handleCopySyncSql = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(DITYA_HUB_SYNC_SQL);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2600);
    } catch {
      setSqlCopied(false);
    }
  }, []);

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

  const filteredTools = useMemo(() => {
    if (toolFilter === 'ALL') return DITYA_TOOL_SHORTCUTS;
    return DITYA_TOOL_SHORTCUTS.filter((t) => t.category === toolFilter);
  }, [toolFilter]);

  const cycleSchemeLabel =
    schemePref === 'dark'
      ? 'Tema: Gelap'
      : schemePref === 'light'
      ? 'Tema: Terang'
      : 'Tema: Sistem';

  const handleCycleScheme = useCallback(() => {
    const next: ColorSchemePref =
      schemePref === 'dark' ? 'light' : schemePref === 'light' ? 'system' : 'dark';
    applySchemePref(next);
  }, [applySchemePref, schemePref]);

  // Feature #1: Pilangsari <-> WH-A Commute Weather Radar
  const [commuteWeather, setCommuteWeather] = useState<CommuteWeatherSummary | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherDialogOpen, setWeatherDialogOpen] = useState(false);
  const [skyMode, setSkyMode] = useState<SkyAtmosphereMode>(() => {
    try {
      return parseSkyAtmosphereMode(localStorage.getItem(SKY_ATMOSPHERE_STORAGE_KEY));
    } catch {
      return 'auto';
    }
  });
  const [skyPickerOpen, setSkyPickerOpen] = useState(false);
  const currentHourWib = Math.floor(jakartaNow.minuteOfDay / 60);
  const tomorrowIsoWib = useMemo(
    () => addDaysIso(jakartaNow.isoDate, 1),
    [jakartaNow.isoDate]
  );

  const skyAtmosphere = useMemo(
    () =>
      resolveSkyAtmosphere(
        jakartaNow.minuteOfDay,
        commuteWeather?.current.scene ?? null,
        skyMode
      ),
    [commuteWeather?.current.scene, jakartaNow.minuteOfDay, skyMode]
  );

  const handleSelectSkyMode = useCallback((nextMode: SkyAtmosphereMode) => {
    fireTaptic('toggle');
    setSkyMode(nextMode);
    try {
      localStorage.setItem(SKY_ATMOSPHERE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage error
    }
  }, [fireTaptic]);

  const loadWeatherSummary = useCallback(
    async (forceRefresh = false) => {
      setWeatherLoading(true);
      if (forceRefresh) {
        clearPilangsariWeatherCache();
      }
      try {
        const summary = await fetchPilangsariWeather(
          todayShiftInfo.code,
          jakartaNow.isoDate,
          tomorrowIsoWib,
          currentHourWib,
          forceRefresh
        );
        setCommuteWeather(summary);
      } finally {
        setWeatherLoading(false);
      }
    },
    [currentHourWib, jakartaNow.isoDate, todayShiftInfo.code, tomorrowIsoWib]
  );

  useEffect(() => {
    void loadWeatherSummary(false);
  }, [loadWeatherSummary]);

  const next7DaysPulse = useMemo<WeekShiftPulseItem[]>(() => {
    const list: WeekShiftPulseItem[] = [];
    for (let i = 0; i < 7; i += 1) {
      const isoDate = addDaysIso(jakartaNow.isoDate, i);
      const dayShort = new Date(`${isoDate}T12:00:00+07:00`).toLocaleDateString('id-ID', {
        weekday: 'short',
        timeZone: 'Asia/Jakarta',
      });
      list.push({
        isoDate,
        dayShort,
        dateNum: isoDate.slice(8, 10),
        shiftCode: resolveOwnerShiftForDate(dataset, isoDate).code,
        isToday: i === 0,
      });
    }
    return list;
  }, [dataset, jakartaNow.isoDate]);

  // Features #2, #4, #6: Telegram Briefing, Shift Overlap Finder, Cross-Device Quick Links
  const [utilityTab, setUtilityTab] = useState<UtilityDeckTab>('uptime');
  const [telegramDialogOpen, setTelegramDialogOpen] = useState(false);
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [quickLinks, setQuickLinks] = useState<QuickLinkItem[]>([]);
  const [quickLinksLoading, setQuickLinksLoading] = useState(false);
  const [quickLinksError, setQuickLinksError] = useState<string | null>(null);
  const [telegramSending, setTelegramSending] = useState(false);
  const [telegramNotice, setTelegramNotice] = useState<string | null>(null);

  // Feature #6 (Gila): HP <-> Laptop Handoff & Read-It-Later Queue
  const [handoffItems, setHandoffItems] = useState<HandoffItem[]>([]);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const loadHandoffItems = useCallback(async () => {
    setHandoffLoading(true);
    setHandoffError(null);
    try {
      const list = await fetchHandoffItems();
      setHandoffItems(list);
    } catch (err) {
      setHandoffError(err instanceof Error ? err.message : 'Gagal memuat antrean Handoff.');
    } finally {
      setHandoffLoading(false);
    }
  }, []);

  const handleCreateHandoff = useCallback(
    async (input: { url: string; title?: string; note?: string; fromDevice: HandoffDevice }) => {
      const next = await createHandoffItem(input);
      setHandoffItems(next);
    },
    []
  );

  const handleToggleHandoffStatus = useCallback(async (id: string, status: HandoffStatus) => {
    const next = await toggleHandoffItemStatus(id, status);
    setHandoffItems(next);
  }, []);

  const handleDeleteHandoff = useCallback(async (id: string) => {
    const next = await deleteHandoffItem(id);
    setHandoffItems(next);
  }, []);

  const handleClearDoneHandoff = useCallback(async () => {
    const next = await clearDoneHandoffItems();
    setHandoffItems(next);
  }, []);

  // Feature #6 (Gila Ultra): Website Uptime & Latency Monitor
  const [uptimeItems, setUptimeItems] = useState<UptimeMonitorItem[]>([]);
  const [uptimeLastChecked, setUptimeLastChecked] = useState('');
  const [uptimeLoading, setUptimeLoading] = useState(false);
  const [uptimeChecking, setUptimeChecking] = useState(false);
  const [uptimeError, setUptimeError] = useState<string | null>(null);

  const loadUptimeStatus = useCallback(async () => {
    setUptimeLoading(true);
    setUptimeError(null);
    try {
      const res = await fetchUptimeStatus();
      setUptimeItems(res.items);
      setUptimeLastChecked(res.lastCheckedAt);
    } catch (err) {
      setUptimeError(err instanceof Error ? err.message : 'Gagal memuat monitor website.');
    } finally {
      setUptimeLoading(false);
    }
  }, []);

  const handleRunUptimeCheck = useCallback(async () => {
    setUptimeChecking(true);
    setUptimeError(null);
    try {
      const res = await triggerUptimeCheck();
      setUptimeItems(res.items);
      setUptimeLastChecked(res.lastCheckedAt);
    } catch (err) {
      setUptimeError(err instanceof Error ? err.message : 'Gagal mengecek status website.');
    } finally {
      setUptimeChecking(false);
    }
  }, []);

  const handleAddUptimeTarget = useCallback(async (input: { name: string; url: string }) => {
    const res = await addUptimeTarget(input);
    setUptimeItems(res.items);
    setUptimeLastChecked(res.lastCheckedAt);
  }, []);

  const handleDeleteUptimeTarget = useCallback(async (id: string) => {
    const next = await deleteUptimeTarget(id);
    setUptimeItems(next);
  }, []);

  const loadQuickLinks = useCallback(async () => {
    setQuickLinksLoading(true);
    setQuickLinksError(null);
    try {
      const list = await fetchQuickLinks();
      setQuickLinks(list);
    } catch (err) {
      setQuickLinksError(err instanceof Error ? err.message : 'Gagal memuat papan pintasan.');
    } finally {
      setQuickLinksLoading(false);
    }
  }, []);

  // Defer secondary utility deck fetches briefly so Beranda initial paint stays snappy on mobile
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUptimeStatus();
      void loadHandoffItems();
      void loadQuickLinks();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadHandoffItems, loadQuickLinks, loadUptimeStatus]);

  const handleCreateQuickLink = useCallback(
    async (input: { title: string; url: string; category: QuickLinkCategory }) => {
      const next = await createQuickLink(input);
      setQuickLinks(next);
    },
    []
  );

  const handleDeleteQuickLink = useCallback(async (id: string) => {
    const next = await deleteQuickLink(id);
    setQuickLinks(next);
  }, []);

  const handleSendTelegramBriefing = useCallback(async () => {
    setTelegramSending(true);
    setTelegramNotice(null);
    try {
      const res = await triggerTelegramBriefing('auto');
      setTelegramNotice(
        `Briefing ${res.mode === 'evening' ? 'malam' : 'pagi'} terkirim ke Telegram (@DityaHub_Bot).`
      );
    } catch (err) {
      setTelegramNotice(err instanceof Error ? err.message : 'Gagal mengirim briefing Telegram.');
    } finally {
      setTelegramSending(false);
    }
  }, []);

  // Feature #2: Spotlight Search Context & Action Executor
  const spotlightContext = useMemo<SpotlightContext>(
    () => ({
      dataset,
      todayIso: jakartaNow.isoDate,
      tomorrowIso: tomorrowIsoWib,
      financeSummary,
      isStealth,
      remindersEnabled,
      quickLinks,
      handoffItems,
    }),
    [
      dataset,
      financeSummary,
      handoffItems,
      isStealth,
      jakartaNow.isoDate,
      quickLinks,
      remindersEnabled,
      tomorrowIsoWib,
    ]
  );

  const handleExecuteSpotlightAction = useCallback(
    (action: SpotlightAction) => {
      switch (action.type) {
        case 'navigate':
          navigateToView(action.view);
          break;
        case 'person': {
          const person = dataset.people.find((p) => p.id === action.personId) || null;
          setSelectedDate(action.dateIso);
          if (person) {
            navigateToView('shift');
            setShiftSubTab('warehouse_roster');
            setSelectedPerson(person);
          }
          break;
        }
        case 'roster_filter':
          setSelectedDate(action.dateIso);
          setRosterTab(action.rosterTab);
          setShiftSubTab('warehouse_roster');
          navigateToView('shift');
          break;
        case 'quran_reader': {
          const found = QURAN_ROUTINES.find((r) => r.id === action.routineId) || null;
          navigateToView('quran');
          if (found) setActiveReaderRoutine(found);
          break;
        }
        case 'external_url':
          window.open(action.url, '_blank', 'noopener,noreferrer');
          break;
        case 'toggle_stealth':
          toggleStealth();
          break;
        case 'cycle_theme':
          handleCycleScheme();
          break;
        case 'toggle_reminders':
          void handleToggleReminders();
          break;
        case 'open_share_card':
          navigateToView('shift');
          setShareDialogOpen(true);
          break;
        case 'open_weather_radar':
          setWeatherDialogOpen(true);
          break;
        case 'open_drop':
          setDropDialogOpen(true);
          break;
        case 'open_shift_overlap':
          navigateToView('shift');
          setOverlapDialogOpen(true);
          break;
        case 'send_telegram_briefing':
          void handleSendTelegramBriefing();
          break;
        case 'focus_handoff':
          setUtilityTab('handoff');
          navigateToView('home');
          window.setTimeout(() => {
            document.getElementById('utility-deck-section')?.scrollIntoView({ behavior: 'smooth' });
          }, 90);
          break;
        case 'open_standby':
          setStandbyOpen(true);
          break;
        case 'focus_uptime':
          setUtilityTab('uptime');
          navigateToView('home');
          window.setTimeout(() => {
            document.getElementById('utility-deck-section')?.scrollIntoView({ behavior: 'smooth' });
          }, 90);
          break;
        case 'open_telegram_bot':
          setTelegramDialogOpen(true);
          break;
        case 'toggle_sky_picker':
          navigateToView('home');
          setSkyPickerOpen(true);
          break;
        case 'open_privacy_lock':
          setPrivacyLockDialogOpen(true);
          break;
        case 'lock_app_now':
          handleLockAppNow();
          break;
        case 'toggle_taptic':
          handleToggleTaptic();
          break;
        case 'open_stage_manager':
          fireTaptic('tap');
          openInStageManager({
            appId: action.appId,
            preferredMode: action.mode,
          });
          break;
      }
    },
    [
      dataset.people,
      fireTaptic,
      handleCycleScheme,
      handleLockAppNow,
      handleSendTelegramBriefing,
      handleToggleReminders,
      handleToggleTaptic,
      navigateToView,
      openInStageManager,
      toggleStealth,
    ]
  );

  useEffect(() => {
    if (!mobileTopbarOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target as Node)) {
        setMobileTopbarOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileTopbarOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileTopbarOpen]);

  const isViewingToday = selectedDate === jakartaNow.isoDate;
  const todayQuranRecord = quranChecks[jakartaNow.isoDate] || {};
  const completedQuranTodayCount = QURAN_ROUTINES.filter((r) => Boolean(todayQuranRecord[r.id])).length;

  const liveActivities = useMemo(
    () =>
      buildLiveActivities({
        shiftCode: todayShiftInfo.code,
        shiftTitle: todayMeta.title,
        shiftHours: todayMeta.hours,
        nextUp,
        minuteOfDay: jakartaNow.minuteOfDay,
        commuteWeather,
        quranDoneCount: completedQuranTodayCount,
        quranTotalCount: QURAN_ROUTINES.length,
      }),
    [
      commuteWeather,
      completedQuranTodayCount,
      jakartaNow.minuteOfDay,
      nextUp,
      todayMeta.hours,
      todayMeta.title,
      todayShiftInfo.code,
    ]
  );

  const handleLiveActivityAction = useCallback(
    (target: LiveActivityCtaTarget) => {
      if (target === 'shift') {
        navigateToView('shift');
      } else if (target === 'quran') {
        navigateToView('quran');
      } else if (target === 'weather') {
        setWeatherDialogOpen(true);
      }
    },
    [navigateToView]
  );

  // Feature #2 (Mobile Gestures): 60fps Live Swipe Left/Right Across 5 Tabs + Pull-to-Refresh + Taptic
  const [pullPx, setPullPx] = useState(0);
  const [pullReady, setPullReady] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshStatusText, setRefreshStatusText] = useState<string | null>(null);
  const swipeAxisRef = useRef<'x' | 'y' | null>(null);
  const swipeRafRef = useRef<number | null>(null);
  const lastDragOffsetRef = useRef(0);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    t: number;
    atTop: boolean;
    ignored: boolean;
  } | null>(null);

  const handleRefreshAllData = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshStatusText('Menyegarkan data Ditya Hub...');
    fireTaptic('toggle');
    try {
      await Promise.allSettled([
        loadWeatherSummary(true),
        syncQuranFromSharedApi(),
        loadUptimeStatus(),
        loadHandoffItems(),
        loadQuickLinks(),
        syncPrivacyLockFromCloud(),
      ]);
      if (financeConfig) {
        refreshFinanceSummary(financeConfig);
      }
      fireTaptic('success');
      setRefreshStatusText('Semua data diperbarui');
      window.setTimeout(() => {
        setRefreshStatusText(null);
      }, 1500);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    financeConfig,
    fireTaptic,
    isRefreshing,
    loadHandoffItems,
    loadQuickLinks,
    loadUptimeStatus,
    loadWeatherSummary,
    refreshFinanceSummary,
    syncPrivacyLockFromCloud,
    syncQuranFromSharedApi,
  ]);

  const resetSwipeTransforms = useCallback((animateBack: boolean) => {
    if (swipeRafRef.current !== null) {
      window.cancelAnimationFrame(swipeRafRef.current);
      swipeRafRef.current = null;
    }

    const hadOffset = lastDragOffsetRef.current !== 0;
    lastDragOffsetRef.current = 0;

    if (viewWrapRef.current) {
      const el = viewWrapRef.current;
      if (animateBack && hadOffset) {
        el.style.transition = 'transform 260ms var(--spring-bouncy), opacity 200ms ease';
        el.style.transform = 'translate3d(0, 0, 0)';
        el.style.opacity = '1';
        window.setTimeout(() => {
          if (viewWrapRef.current === el) {
            el.style.transition = '';
            el.style.transform = '';
            el.style.opacity = '';
          }
        }, 270);
      } else {
        el.style.transition = '';
        el.style.transform = '';
        el.style.opacity = '';
      }
    }

    if (dockIndicatorRef.current) {
      dockIndicatorRef.current.style.transition = '';
      dockIndicatorRef.current.style.setProperty('--drag-shift', '0%');
    }
  }, []);

  const handleShellTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) return;
      if (
        isAppLocked ||
        standbyOpen ||
        privacyLockDialogOpen ||
        spotlightOpen ||
        dropDialogOpen ||
        weatherDialogOpen ||
        shareDialogOpen ||
        overlapDialogOpen ||
        importDialogOpen ||
        financeDialogOpen ||
        telegramDialogOpen
      ) {
        touchStartRef.current = null;
        return;
      }
      if (swipeRafRef.current !== null) {
        window.cancelAnimationFrame(swipeRafRef.current);
        swipeRafRef.current = null;
      }
      swipeAxisRef.current = null;
      lastDragOffsetRef.current = 0;
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        t: Date.now(),
        atTop: window.scrollY <= 2,
        ignored: shouldIgnoreGestureTarget(e.target),
      };
    },
    [
      dropDialogOpen,
      financeDialogOpen,
      importDialogOpen,
      isAppLocked,
      overlapDialogOpen,
      privacyLockDialogOpen,
      shareDialogOpen,
      spotlightOpen,
      standbyOpen,
      telegramDialogOpen,
      weatherDialogOpen,
    ]
  );

  const handleShellTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      if (!start || start.ignored || e.touches.length !== 1 || isRefreshing) {
        return;
      }
      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!swipeAxisRef.current) {
        if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) {
          return;
        }
        swipeAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      }

      if (swipeAxisRef.current === 'y') {
        if (!start.atTop) return;
        if (dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.25 && window.scrollY <= 2) {
          const res = computePullRefreshProgress(dy);
          setPullPx(res.pullPx);
          setPullReady((prev) => {
            if (!prev && res.ready) fireTaptic('tap');
            return res.ready;
          });
        } else if (pullPx > 0) {
          setPullPx(0);
          setPullReady(false);
        }
        return;
      }

      const offset = computeHorizontalDragOffset(activeView, dx);
      lastDragOffsetRef.current = offset;
      if (swipeRafRef.current !== null) {
        window.cancelAnimationFrame(swipeRafRef.current);
      }
      swipeRafRef.current = window.requestAnimationFrame(() => {
        swipeRafRef.current = null;
        if (viewWrapRef.current) {
          viewWrapRef.current.style.transition = 'none';
          viewWrapRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
          viewWrapRef.current.style.opacity = String(
            Math.max(0.76, 1 - Math.abs(offset) / 420)
          );
        }
        if (dockIndicatorRef.current) {
          dockIndicatorRef.current.style.transition = 'none';
          dockIndicatorRef.current.style.setProperty(
            '--drag-shift',
            `${(-offset / 170) * 100}%`
          );
        }
      });
    },
    [activeView, fireTaptic, isRefreshing, pullPx]
  );

  const handleShellTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      const axis = swipeAxisRef.current;
      touchStartRef.current = null;
      swipeAxisRef.current = null;

      if (pullReady && !isRefreshing) {
        setPullPx(0);
        setPullReady(false);
        resetSwipeTransforms(false);
        void handleRefreshAllData();
        return;
      }
      if (pullPx > 0) {
        setPullPx(0);
        setPullReady(false);
      }

      if (!start || start.ignored || e.changedTouches.length === 0 || axis === 'y') {
        resetSwipeTransforms(true);
        return;
      }
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const elapsed = Date.now() - start.t;

      const nextView = resolveSwipeTargetView(activeView, dx, dy, elapsed);
      if (nextView) {
        resetSwipeTransforms(false);
        navigateToView(nextView);
      } else {
        resetSwipeTransforms(true);
      }
    },
    [
      activeView,
      handleRefreshAllData,
      isRefreshing,
      navigateToView,
      pullPx,
      pullReady,
      resetSwipeTransforms,
    ]
  );

  const handleShellTouchCancel = useCallback(() => {
    touchStartRef.current = null;
    swipeAxisRef.current = null;
    if (pullPx > 0) {
      setPullPx(0);
      setPullReady(false);
    }
    resetSwipeTransforms(true);
  }, [pullPx, resetSwipeTransforms]);

  return (
    <>
      <LiveSkyAtmosphere atmosphere={skyAtmosphere} />

      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <div
        className="dh-shell"
        data-stage-split={stageMode === 'split_view' ? 'true' : 'false'}
        onTouchStart={handleShellTouchStart}
        onTouchMove={handleShellTouchMove}
        onTouchEnd={handleShellTouchEnd}
        onTouchCancel={handleShellTouchCancel}
      >
        {/* Liquid Glass Element #1: Floating Top Status Capsule (Dynamic Island Tray on Mobile Portrait) */}
        <header
          ref={topbarRef}
          className="ios-topbar"
          data-mobile-open={mobileTopbarOpen ? 'true' : 'false'}
        >
          <div className="ios-topbar-row">
            <button
              type="button"
              onClick={() => setMobileTopbarOpen((prev) => !prev)}
              aria-expanded={mobileTopbarOpen}
              aria-controls="mobile-topbar-tray"
              aria-label={
                mobileTopbarOpen
                  ? 'Tutup menu aksi cepat Ditya Hub'
                  : 'Buka menu aksi cepat Ditya Hub'
              }
              className="ios-brand-trigger"
            >
              <span className="ios-brand">
                <span className="ios-monogram" aria-hidden="true">
                  DH
                </span>
                <span className="ios-brand-meta">
                  <span className="ios-brand-name">Ditya Hub</span>
                  <span className="ios-brand-time tabular">
                    {formatDateIdShort(jakartaNow.isoDate)} • {jakartaNow.timeLabel}
                  </span>
                </span>
              </span>

              <span className="ios-brand-chevron" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M5.5 7.5L10 12L14.5 7.5"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </button>

            <div className="ios-top-actions">
              <button
                type="button"
                onClick={() => {
                  fireTaptic('tap');
                  handleToggleStageManager();
                }}
                aria-pressed={stageMode !== 'closed'}
                aria-label="Buka Stage Manager Slide-Over dan Split View (Alt+S)"
                title="Stage Manager Slide-Over (Alt+S)"
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="2.8" y="4" width="14.4" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M9.5 4.5V15.5" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setStandbyOpen(true)}
                aria-label="Buka Mode StandBy jam meja layar penuh"
                title="Mode StandBy (Jam Meja)"
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M10 6.2V10L12.8 11.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setDropDialogOpen(true)}
                aria-label="Buka Ditya Drop papan klip lintas perangkat"
                title="Ditya Drop (Clipboard HP dan Laptop)"
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="4.5" y="4.5" width="11" height="12.5" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M7.5 3.2H12.5V5.2H7.5V3.2Z" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M7.5 9.2H12.5M7.5 12.2H10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setSpotlightOpen(true)}
                aria-label="Buka Spotlight pencarian cepat (Ctrl+K)"
                title="Spotlight pencarian cepat (Ctrl+K atau /)"
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleToggleTaptic}
                aria-pressed={tapticEnabled}
                aria-label={tapticEnabled ? 'Taptic Engine aktif, ketuk untuk matikan' : 'Taptic Engine mati, ketuk untuk aktifkan'}
                title={tapticEnabled ? 'Taptic Engine: Aktif (Getar & Klik)' : 'Taptic Engine: Mati'}
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="7" y="4.2" width="6" height="11.6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M4.2 7.2C3.3 8.8 3.3 11.2 4.2 12.8M15.8 7.2C16.7 8.8 16.7 11.2 15.8 12.8"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => {
                  fireTaptic('tap');
                  setPrivacyLockDialogOpen(true);
                }}
                aria-pressed={Boolean(privacyLockConfig?.enabled)}
                aria-label={
                  privacyLockConfig?.enabled
                    ? 'Pengaturan Kunci Biometrik & PIN Privasi (Aktif)'
                    : 'Aktifkan Kunci Biometrik & PIN Privasi'
                }
                title={
                  privacyLockConfig?.enabled
                    ? 'Kunci Privasi: Aktif (Shift+L untuk mengunci)'
                    : 'Kunci Biometrik & PIN Privasi'
                }
                className="ios-round-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="4.5" y="9" width="11" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={toggleStealth}
                aria-pressed={isStealth}
                aria-label={isStealth ? 'Nominal saldo disensor, ketuk untuk tampilkan' : 'Sensor nominal saldo (tombol B)'}
                title="Sensor nominal saldo (tombol B)"
                className="ios-round-btn"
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
                className="ios-round-btn"
                aria-label={`Ganti tema tampilan, saat ini ${cycleSchemeLabel}`}
                title={cycleSchemeLabel}
              >
                {schemePref === 'light' ? (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
                    <path
                      d="M10 2.3V4.2M10 15.8V17.7M2.3 10H4.2M15.8 10H17.7M4.5 4.5L5.9 5.9M14.1 14.1L15.5 15.5M15.5 4.5L14.1 5.9M5.9 14.1L4.5 15.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div
            id="mobile-topbar-tray"
            className="ios-mobile-tray"
            aria-hidden={!mobileTopbarOpen}
          >
            <div className="ios-mobile-tray-inner">
              <div className="ios-mobile-tray-grid">
                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={() => {
                    setMobileTopbarOpen(false);
                    setStandbyOpen(true);
                  }}
                  style={{ '--idx': 0 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M10 6.2V10L12.8 11.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>StandBy</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={() => {
                    setMobileTopbarOpen(false);
                    setDropDialogOpen(true);
                  }}
                  style={{ '--idx': 1 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="4.5" y="4.5" width="11" height="12.5" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M7.5 3.2H12.5V5.2H7.5V3.2Z" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M7.5 9.2H12.5M7.5 12.2H10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <span>Drop</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={() => {
                    setMobileTopbarOpen(false);
                    setSpotlightOpen(true);
                  }}
                  style={{ '--idx': 2 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                  <span>Cari</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={toggleStealth}
                  aria-pressed={isStealth}
                  style={{ '--idx': 3 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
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
                  <span>{isStealth ? 'Sembunyi' : 'Sensor'}</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={handleCycleScheme}
                  style={{ '--idx': 4 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  {schemePref === 'light' ? (
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
                      <path
                        d="M10 2.3V4.2M10 15.8V17.7M2.3 10H4.2M15.8 10H17.7M4.5 4.5L5.9 5.9M14.1 14.1L15.5 15.5M15.5 4.5L14.1 5.9M5.9 14.1L4.5 15.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                  <span>Tema</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={handleToggleTaptic}
                  aria-pressed={tapticEnabled}
                  style={{ '--idx': 5 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="7" y="4.2" width="6" height="11.6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M4.2 7.2C3.3 8.8 3.3 11.2 4.2 12.8M15.8 7.2C16.7 8.8 16.7 11.2 15.8 12.8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Taptic</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={() => {
                    fireTaptic('tap');
                    setMobileTopbarOpen(false);
                    setPrivacyLockDialogOpen(true);
                  }}
                  aria-pressed={Boolean(privacyLockConfig?.enabled)}
                  style={{ '--idx': 6 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="4.5" y="9" width="11" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  <span>{privacyLockConfig?.enabled ? 'Terkunci' : 'Kunci'}</span>
                </button>

                <button
                  type="button"
                  tabIndex={mobileTopbarOpen ? 0 : -1}
                  onClick={() => {
                    fireTaptic('tap');
                    handleToggleStageManager();
                  }}
                  aria-pressed={stageMode !== 'closed'}
                  style={{ '--idx': 7 } as React.CSSProperties}
                  className="ios-mobile-action-btn"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="2.8" y="4" width="14.4" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M9.5 4.5V15.5" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  <span>Stage</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        <DynamicIslandLiveActivity
          activities={liveActivities}
          onAction={handleLiveActivityAction}
          onTriggerTaptic={fireTaptic}
        />

        <main id="main-content">
          {pullPx > 0 || isRefreshing || refreshStatusText ? (
            <div
              className="dh-ptr-indicator"
              data-ready={pullReady ? 'true' : 'false'}
              role="status"
              aria-live="polite"
              style={
                pullPx > 0
                  ? { transform: `translate3d(0, ${Math.min(18, Math.round(pullPx * 0.22))}px, 0)` }
                  : undefined
              }
            >
              {isRefreshing ? <span className="dh-ptr-spinner" aria-hidden="true" /> : null}
              <span>
                {refreshStatusText
                  ? refreshStatusText
                  : pullReady
                  ? 'Lepas untuk menyegarkan'
                  : 'Tarik ke bawah untuk menyegarkan'}
              </span>
            </div>
          ) : null}
          <div ref={stageRef} tabIndex={-1} className="dh-stage-container">
            <div
              ref={viewWrapRef}
              key={activeView}
              className="dh-view-enter"
              data-enter-dir={transitionDir}
              data-navigated={hasNavigated ? 'true' : 'false'}
            >
            {/* =========================================================
                VIEW 0: BERANDA UTAMA (ONLY THE 4 MAIN HUB MODULES!)
               ========================================================= */}
            {activeView === 'home' ? (
              <section aria-labelledby="home-heading">
                <div className="home-hero-greeting stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <h1 id="home-heading" className="home-h1">
                    {greetingByMinute(jakartaNow.minuteOfDay)}
                  </h1>
                  <p className="home-subtitle">
                    Empat modul utama hari ini sudah siap. Ketuk salah satu modul untuk membuka detailnya.
                  </p>

                  <div className="dh-sky-bar">
                    <button
                      type="button"
                      onClick={() => setSkyPickerOpen((prev) => !prev)}
                      aria-expanded={skyPickerOpen}
                      aria-controls="sky-atmosphere-picker"
                      className="dh-sky-pill"
                    >
                      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path
                          d="M6.2 14.5H14.5C16.2 14.5 17.5 13.2 17.5 11.6C17.5 10.1 16.4 8.9 14.9 8.7C14.3 6.2 12.1 4.5 9.5 4.5C6.5 4.5 4 6.9 4 9.9C2.9 10.3 2.2 11.3 2.2 12.4C2.2 13.6 3.2 14.5 4.5 14.5H6.2Z"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>
                        Langit: <strong>{skyAtmosphere.label}</strong>
                      </span>
                      <span className="dh-sky-mode-tag">
                        {skyMode === 'auto' ? 'Otomatis' : skyMode === 'off' ? 'Nonaktif' : 'Pratinjau'}
                      </span>
                    </button>

                    {skyPickerOpen ? (
                      <div
                        id="sky-atmosphere-picker"
                        role="group"
                        aria-label="Pilih atmosfer langit Ditya Hub"
                        className="dh-sky-picker dh-chip-rail"
                      >
                        {SKY_MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.mode}
                            type="button"
                            onClick={() => handleSelectSkyMode(opt.mode)}
                            aria-pressed={skyMode === opt.mode}
                            className="dh-pill-chip"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Feature #2: Live Next Up Agenda Strip + Opt-in PWA Notification Reminder */}
                <div className="dh-nextup-strip stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <div className="dh-nextup-main">
                    <div className="dh-nextup-eyebrow">
                      <span className="dh-nextup-dot" aria-hidden="true" />
                      <span>
                        {nextUp.activeBlock ? 'Sedang Berlangsung' : 'Agenda Berikutnya'}
                      </span>
                    </div>
                    <div className="dh-nextup-title">
                      {nextUp.activeBlock ? nextUp.activeBlock.title : nextUp.nextBlock.title}
                    </div>
                    <div className="dh-nextup-meta tabular">
                      {nextUp.activeBlock ? (
                        <>
                          Sisa {formatDurationId(nextUp.activeRemainingMin)} • Berikutnya:{' '}
                          <strong>{nextUp.nextBlock.title}</strong> ({nextUp.isTomorrowNext ? 'Besok ' : ''}
                          {nextUp.nextBlock.timeRange.split(' - ')[0]} WIB, {formatDurationId(nextUp.minutesUntilNext)} lagi)
                        </>
                      ) : (
                        <>
                          {nextUp.isTomorrowNext ? 'Besok ' : 'Mulai '}
                          {nextUp.nextBlock.timeRange} WIB • Dalam {formatDurationId(nextUp.minutesUntilNext)}
                        </>
                      )}
                    </div>
                    {reminderNotice ? (
                      <div className="dh-nextup-meta" role="status" style={{ color: 'var(--amber-tint-text)' }}>
                        {reminderNotice}
                      </div>
                    ) : null}
                    {telegramNotice ? (
                      <div className="dh-nextup-meta" role="status" style={{ color: 'var(--cobalt-tint-text)' }}>
                        {telegramNotice}
                      </div>
                    ) : null}
                  </div>

                  <div className="dh-nextup-actions">
                    <button
                      type="button"
                      onClick={() => setTelegramDialogOpen(true)}
                      className="dh-btn"
                    >
                      Bot Telegram
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleReminders()}
                      aria-pressed={remindersEnabled}
                      className={`dh-btn ${remindersEnabled ? 'dh-btn-primary' : ''}`}
                    >
                      {remindersEnabled ? 'Pengingat Aktif' : 'Aktifkan Pengingat'}
                    </button>
                  </div>

                  {commuteWeather && commuteWeather.slots.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setWeatherDialogOpen(true)}
                      data-scene={commuteWeather.current.scene}
                      className="dh-weather-live-card"
                      aria-label={`Radar Cuaca Pilangsari: ${commuteWeather.current.tempC}°C ${commuteWeather.current.condition}. Ketuk untuk melihat prakiraan 12 jam.`}
                    >
                      <div className="dh-weather-live-top">
                        <div className="dh-weather-now-left">
                          <WeatherIcon scene={commuteWeather.current.scene} size={42} animated />
                          <div>
                            <div className="dh-weather-now-title tabular">
                              Pilangsari Sekarang: {commuteWeather.current.tempC}°C • {commuteWeather.current.condition}
                            </div>
                            <div className="dh-weather-now-sub tabular">
                              Angin {commuteWeather.current.windKmh} km/j • Kelembapan {commuteWeather.current.humidity}% • Ketuk untuk Radar 12 Jam
                            </div>
                          </div>
                        </div>

                        <span
                          className={`dh-weather-alert ${
                            commuteWeather.needsRaincoat ? 'badge-amber' : 'badge-emerald'
                          }`}
                        >
                          {commuteWeather.advice}
                        </span>
                      </div>

                      <div className="dh-weather-slots">
                        {commuteWeather.slots.map((slot) => (
                          <span key={slot.label} className="dh-weather-chip tabular">
                            <WeatherIcon scene={slot.scene} size={18} animated={false} />
                            <strong>{slot.label}</strong>
                            <span>({slot.timeLabel})</span>
                            <span>
                              {slot.tempC}°C • {slot.condition} ({slot.rainProb}% hujan)
                            </span>
                          </span>
                        ))}
                      </div>
                    </button>
                  ) : weatherLoading ? (
                    <div className="dh-weather-live-card" role="status" aria-live="polite">
                      <span className="dh-weather-now-sub">
                        Memuat radar cuaca rute Pilangsari menuju WH-A...
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="hub-layout">
                  {/* MENU 1: JADWAL KERJA (Featured Spatial Stage) */}
                  <button
                    type="button"
                    onClick={() => navigateToView('shift', 'forward')}
                    className="hub-tile hub-tile-featured stagger-in"
                    style={{ '--i': 1 } as React.CSSProperties}
                  >
                    <div className="hub-tile-top">
                      <span className="hub-icon-well hub-icon-well-featured" aria-hidden="true">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                          <rect x="3" y="5" width="18" height="16" rx="4" stroke="currentColor" strokeWidth="1.9" />
                          <path d="M8 3V7M16 3V7M3 10H21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="hub-open-cue">Buka Jadwal</span>
                    </div>

                    <div>
                      <div className="hub-menu-kicker tabular">
                        01 • WH-A {OWNER_GROUP} • Siklus 6-2
                      </div>
                      <h2 className="hub-menu-title">Jadwal Kerja</h2>
                      <p className="hub-menu-summary">
                        {buildOwnerHeadline(todayShiftInfo.code, todayStreakInfo.tomorrowShift)}. Cek timeline hidup 24 jam, daftar {dataset.people.length} personel satu shift, atau unggah Excel baru.
                      </p>
                    </div>

                    <div className="hub-meta-pills tabular">
                      <span className="hub-featured-pill">
                        Hari ini: {todayMeta.shortLabel} ({todayMeta.hours})
                      </span>
                      <span className="hub-featured-pill">
                        Besok: {todayTomorrowMeta.title}
                      </span>
                      <span className="hub-featured-pill">
                        OFF lagi: {todayStreakInfo.daysUntilNextOff} hari
                      </span>
                    </div>
                  </button>

                  {/* DUET ROW: LAR FINANCE + QURAN PWA */}
                  <div className="hub-duet-row">
                    {/* MENU 2: LAR FINANCE */}
                    <button
                      type="button"
                      onClick={() => navigateToView('finance', 'forward')}
                      className="hub-tile stagger-in"
                      style={{ '--i': 2 } as React.CSSProperties}
                    >
                      <div className="hub-tile-top">
                        <span className="hub-icon-well" aria-hidden="true">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                            <rect x="3" y="6" width="18" height="13" rx="3.5" stroke="currentColor" strokeWidth="1.9" />
                            <path d="M16 12.5H18.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                            <path d="M3 10H21" stroke="currentColor" strokeWidth="1.7" />
                          </svg>
                        </span>
                        <span className="hub-open-cue">Buka Kas</span>
                      </div>

                      <div>
                        <div className="hub-menu-kicker">02 • Arus Kas &amp; Modal Usaha</div>
                        <h2 className="hub-menu-title">Lar Finance</h2>
                        <p className="hub-menu-summary tabular">
                          {financeSummary
                            ? `Sisa saldo: ${formatRupiah(financeSummary.totalBalance, isStealth)} • Hari ini: ${formatRupiah(financeSummary.todayExpense, isStealth)}`
                            : 'Pantau sisa keseluruhan saldo dan pengeluaran hari ini langsung dari akun Lar Finance.'}
                        </p>
                      </div>

                      <div className="dh-obsidian-tags">
                        <span className="dh-obsidian-tag">
                          {financeSummary
                            ? 'Supabase Aktif'
                            : financeConfig
                            ? 'Server Siap'
                            : 'Siap Sinkron'}
                        </span>
                        <span className="dh-obsidian-tag">
                          {isStealth ? 'Saldo Disensor' : 'Sensor Siap'}
                        </span>
                      </div>
                    </button>

                    {/* MENU 3: QURAN PWA */}
                    <button
                      type="button"
                      onClick={() => navigateToView('quran', 'forward')}
                      className="hub-tile stagger-in"
                      style={{ '--i': 3 } as React.CSSProperties}
                    >
                      <div className="hub-tile-top">
                        <span className="hub-icon-well hub-icon-well-violet" aria-hidden="true">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                            <path
                              d="M4 6.5C4 5.4 4.9 4.5 6 4.5H11.2C12 4.5 12.5 5 12.5 5.8V19.2C12.5 18.5 11.9 18 11.2 18H6C4.9 18 4 17.1 4 16V6.5Z"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            />
                            <path
                              d="M20 6.5C20 5.4 19.1 4.5 18 4.5H12.8C12 4.5 11.5 5 11.5 5.8V19.2C11.5 18.5 12.1 18 12.8 18H18C19.1 18 20 17.1 20 16V6.5Z"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            />
                          </svg>
                        </span>
                        <span className="hub-open-cue">Buka Wirid</span>
                      </div>

                      <div>
                        <div className="hub-menu-kicker tabular">
                          03 • Progres Hari Ini: {completedQuranTodayCount}/3 Surat
                        </div>
                        <h2 className="hub-menu-title">Quran PWA</h2>
                        <p className="hub-menu-summary">
                          Bacaan rutin Al-Waqi'ah, Al-Mulk, dan 3 ayat terakhir Al-Baqarah lengkap dengan teks offline.
                        </p>
                      </div>

                      <div className="dh-obsidian-tags tabular">
                        <span className="dh-obsidian-tag">
                          {completedQuranTodayCount === 3 ? 'Tuntas Hari Ini' : `${3 - completedQuranTodayCount} Belum Dibaca`}
                        </span>
                        <span className="dh-obsidian-tag">Streak {quranStreakDays} Hari</span>
                      </div>
                    </button>
                  </div>

                  {/* MENU 4: DITYA TOOLS (Wide Utility Strip) */}
                  <button
                    type="button"
                    onClick={() => navigateToView('tools', 'forward')}
                    className="hub-tile hub-tile-wide stagger-in"
                    style={{ '--i': 4 } as React.CSSProperties}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 220px', minInlineSize: 0 }}>
                      <span className="hub-icon-well" aria-hidden="true">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                          <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
                          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
                          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
                          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
                        </svg>
                      </span>
                      <div style={{ minInlineSize: 0 }}>
                        <div className="hub-menu-kicker">04 • Utilitas Browser Tanpa Iklan</div>
                        <h2 className="hub-menu-title">Ditya Tools</h2>
                        <p className="hub-menu-summary">
                          Gabung/pecah PDF, kompres foto, hapus background, pembuat QR, dan tautan cepat WhatsApp.
                        </p>
                      </div>
                    </div>
                    <span className="hub-open-cue">Buka 7 Tools</span>
                  </button>
                </div>

                <WorkspaceUtilityDeck
                  activeTab={utilityTab}
                  onTabChange={setUtilityTab}
                  weekShifts={next7DaysPulse}
                  onJumpToShiftDate={(isoDate) => {
                    handleSelectDate(isoDate);
                    navigateToView('shift', 'forward');
                  }}
                  uptimeItems={uptimeItems}
                  uptimeLastChecked={uptimeLastChecked}
                  uptimeLoading={uptimeLoading}
                  uptimeChecking={uptimeChecking}
                  uptimeError={uptimeError}
                  onRetryUptime={() => void loadUptimeStatus()}
                  onRunUptimeCheck={handleRunUptimeCheck}
                  onAddUptimeTarget={handleAddUptimeTarget}
                  onDeleteUptimeTarget={handleDeleteUptimeTarget}
                  handoffItems={handoffItems}
                  handoffLoading={handoffLoading}
                  handoffError={handoffError}
                  onRetryHandoff={() => void loadHandoffItems()}
                  onCreateHandoff={handleCreateHandoff}
                  onToggleHandoffStatus={handleToggleHandoffStatus}
                  onDeleteHandoff={handleDeleteHandoff}
                  onClearDoneHandoff={handleClearDoneHandoff}
                  quickLinks={quickLinks}
                  quickLinksLoading={quickLinksLoading}
                  quickLinksError={quickLinksError}
                  onRetryQuickLinks={() => void loadQuickLinks()}
                  onCreateQuickLink={handleCreateQuickLink}
                  onDeleteQuickLink={handleDeleteQuickLink}
                  onOpenInStage={(title, url) => {
                    fireTaptic('tap');
                    openInStageManager({ url, title });
                  }}
                />
              </section>
            ) : null}

            {/* =========================================================
                VIEW 1: JADWAL KERJA (Dedicated Shift, Rhythm, & Roster)
               ========================================================= */}
            {activeView === 'shift' ? (
              <section aria-labelledby="shift-view-heading">
                <div className="subview-bar stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <button
                    type="button"
                    onClick={() => navigateToView('home', 'backward')}
                    className="dh-back-btn"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M12.5 4.5L7 10L12.5 15.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Beranda</span>
                  </button>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {!isViewingToday ? (
                      <button
                        type="button"
                        onClick={() => handleSelectDate(jakartaNow.isoDate)}
                        className="dh-btn"
                      >
                        Hari Ini
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setOverlapDialogOpen(true)}
                      className="dh-btn"
                    >
                      Cek Libur Bareng
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareDialogOpen(true)}
                      className="dh-btn"
                    >
                      Bagikan Jadwal
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportDialogOpen(true)}
                      className="dh-btn dh-btn-primary"
                    >
                      Unggah Excel Baru
                    </button>
                  </div>
                </div>

                <div className="stagger-in" style={{ '--i': 1, marginBottom: '1rem' } as React.CSSProperties}>
                  <h1 id="shift-view-heading" className="subview-h1">
                    Jadwal Kerja WH-A ({OWNER_GROUP})
                  </h1>
                  <p className="subview-sub">
                    {formatDateIdLong(selectedDate)} • {shiftMeta.title} ({shiftMeta.hours}) • Besoknya: {tomorrowMeta.title}
                  </p>
                </div>

                {/* Inner Sub-Mode Switcher so Rhythm & 120-Person Roster stay clean */}
                <div
                  role="tablist"
                  aria-label="Pilih tampilan jadwal kerja"
                  className="ios-segmented stagger-in"
                  style={{ '--i': 2 } as React.CSSProperties}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={shiftSubTab === 'my_rhythm'}
                    onClick={() => setShiftSubTab('my_rhythm')}
                    className="ios-seg-btn"
                  >
                    Shift &amp; Ritme Pribadi
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={shiftSubTab === 'warehouse_roster'}
                    onClick={() => setShiftSubTab('warehouse_roster')}
                    className="ios-seg-btn tabular"
                  >
                    Personel Gudang ({dataset.people.length})
                  </button>
                </div>

                {/* Date Scroller shared across both sub-modes */}
                <div className="dh-card stagger-in" style={{ '--i': 3, marginBottom: '1rem' } as React.CSSProperties}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      marginBottom: '0.55rem',
                    }}
                  >
                    <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                      Pilih Tanggal Shift
                    </span>
                    <label
                      htmlFor={dateInputId}
                      className="dh-btn"
                      style={{ paddingBlock: '0.2rem', borderRadius: '999px' }}
                    >
                      <span style={{ fontSize: '0.78rem' }}>Kalender:</span>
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

                  <div
                    ref={chipScrollerRef}
                    className="dh-chip-scroller"
                    role="region"
                    aria-label="Daftar tanggal jadwal"
                    tabIndex={0}
                  >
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
                          <span>• {meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {shiftSubTab === 'my_rhythm' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div className="dh-card stagger-in" style={{ '--i': 4 } as React.CSSProperties}>
                      <div className="dh-finance-grid">
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Status &amp; Jam Operasional</div>
                          <div className="dh-stat-val tabular">
                            {shiftMeta.shortLabel} • {shiftMeta.hours}
                          </div>
                        </div>
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Urutan Siklus 6-2</div>
                          <div className="dh-stat-val tabular">
                            {ownerShiftInfo.code === 'OFF'
                              ? `Libur ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`
                              : `Hari ke-${streakInfo.streakIndex} dari ${streakInfo.streakTotal}`}
                          </div>
                        </div>
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Jadwal OFF Berikutnya</div>
                          <div className="dh-stat-val tabular">
                            {ownerShiftInfo.code === 'OFF' && streakInfo.tomorrowShift === 'OFF'
                              ? `Besok masih OFF`
                              : `${streakInfo.daysUntilNextOff} hari lagi (${formatDateIdShort(streakInfo.nextOffIso)})`}
                          </div>
                        </div>
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Pengawas Shift {targetDutyShift}</div>
                          <div style={{ marginTop: '0.25rem', fontSize: '0.92rem', fontWeight: 700 }}>
                            {isDateInDataset
                              ? [
                                  dutyLeads.spv.length ? `Spv: ${dutyLeads.spv.join(', ')}` : 'Spv: -',
                                  dutyLeads.leaders.length ? `Ldr: ${dutyLeads.leaders.join(', ')}` : 'Ldr: -',
                                ].join(' | ')
                              : 'Proyeksi siklus 6-2'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      className="dh-card dh-sleep-card stagger-in"
                      data-level={sleepProtocol.level}
                      style={{ '--i': 5 } as React.CSSProperties}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '0.65rem',
                        }}
                      >
                        <div>
                          <div className="dh-obsidian-tags" style={{ marginBottom: '0.45rem' }}>
                            <span
                              className={`dh-obsidian-tag ${
                                sleepProtocol.level === 'transition_critical'
                                  ? 'badge-amber'
                                  : sleepProtocol.level === 'transition_prep'
                                  ? 'badge-violet'
                                  : 'badge-emerald'
                              }`}
                            >
                              {sleepProtocol.badge}
                            </span>
                            <span className="dh-obsidian-tag tabular">
                              Target 6 Jam: {sleepAchievedLast7Days}/7 Hari
                            </span>
                          </div>
                          <h2 style={{ fontSize: '1.08rem', fontWeight: 750 }}>
                            {sleepProtocol.title}
                          </h2>
                          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                            {sleepProtocol.summary}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSleepAchieved(selectedDate)}
                          aria-pressed={Boolean(sleepLog[selectedDate])}
                          className={`dh-btn ${sleepLog[selectedDate] ? 'dh-btn-primary' : ''}`}
                        >
                          {sleepLog[selectedDate]
                            ? 'Tidur 6 Jam Tercapai'
                            : 'Target Tidur 6 Jam Tercapai'}
                        </button>
                      </div>

                      <div className="dh-sleep-meta-grid">
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Target Jam Tidur</div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 720, marginTop: '0.2rem' }}>
                            {sleepProtocol.sleepTarget}
                          </div>
                        </div>
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Batas Kafein / Kopi</div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 720, marginTop: '0.2rem' }}>
                            {sleepProtocol.caffeineCutoff}
                          </div>
                        </div>
                      </div>

                      <ul className="dh-sleep-tips">
                        {sleepProtocol.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="dh-card stagger-in" style={{ '--i': 6 } as React.CSSProperties}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.9rem',
                        }}
                      >
                        <div>
                          <h2 style={{ fontSize: '1.08rem', fontWeight: 750 }}>
                            Timeline Harian ({shiftMeta.title})
                          </h2>
                          <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                            Otomatis mengatur jam berangkat Pilangsari, kuliah UT 2 jam, dan tidur 6 jam.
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
                  </div>
                ) : (
                  <div className="dh-card stagger-in" style={{ '--i': 4 } as React.CSSProperties}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: '0.75rem',
                      }}
                    >
                      <div>
                        <h2 style={{ fontSize: '1.08rem', fontWeight: 750 }}>
                          Personel Shift pada {formatDateIdShort(selectedDate)}
                        </h2>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          Ketuk nama siapa saja untuk membandingkan jadwal sebulan penuh.
                        </p>
                      </div>
                      <span className="dh-shift-mini badge-cobalt tabular">
                        {totalFilteredCount} personel
                      </span>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Filter jam shift personel"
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
                        <label htmlFor={searchInputId} className="dh-label">
                          Cari nama atau posisi
                        </label>
                        <input
                          id={searchInputId}
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Ketik nama (misal: Ajeng, Burhan)..."
                          className="dh-input"
                        />
                      </div>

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
                          <option value="ALL_WH">Semua Gudang</option>
                          {warehouseOptions.map((wh) => (
                            <option key={wh} value={wh}>
                              {wh === 'WH-A' ? 'WH-A (Gudang Utama)' : wh}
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
                          <option value="ALL_GROUPS">Semua Grup</option>
                          {groupOptions.map((grp) => (
                            <option key={grp} value={grp}>
                              {grp === OWNER_GROUP ? `${grp} (Grup Pribadi)` : grp}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {!isDateInDataset ? (
                      <div className="dh-state-box" style={{ marginTop: '1rem' }}>
                        <p style={{ fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                          Tanggal <strong>{formatDateIdLong(selectedDate)}</strong> berada di luar rentang file Excel aktif. Unggah file jadwal bulan baru untuk melihat daftar personel penuh.
                        </p>
                        <button
                          type="button"
                          onClick={() => setImportDialogOpen(true)}
                          className="dh-btn dh-btn-primary"
                        >
                          Unggah File Excel Baru
                        </button>
                      </div>
                    ) : filteredGroupedPeople.length === 0 ? (
                      <div className="dh-state-box" style={{ marginTop: '1rem' }}>
                        <p style={{ fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                          Tidak ada personel yang cocok dengan filter pencarian tersebut.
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
                      <div style={{ marginTop: '1.15rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                        {filteredGroupedPeople.map(([roleName, people]) => (
                          <div key={roleName}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '0.55rem',
                              }}
                            >
                              <h3 style={{ fontSize: '0.95rem', fontWeight: 750 }}>{roleName}</h3>
                              <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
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
                                            {isOwner ? ' (Saya)' : ''}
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
                                        {isSameGroup ? `${person.group} • Satu Grup` : person.group}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : null}

            {/* =========================================================
                VIEW 2: LAR FINANCE (Dedicated Cashflow & Modal Usaha)
               ========================================================= */}
            {activeView === 'finance' ? (
              <section aria-labelledby="finance-view-heading">
                <div className="subview-bar stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <button
                    type="button"
                    onClick={() => navigateToView('home', 'backward')}
                    className="dh-back-btn"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M12.5 4.5L7 10L12.5 15.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Beranda</span>
                  </button>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic('tap');
                        openInStageManager({ appId: 'finance' });
                      }}
                      className="dh-btn"
                    >
                      Stage / Pop-Out
                    </button>
                    <a
                      href={LAR_FINANCE_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn dh-btn-primary"
                    >
                      Buka App Lar Finance Penuh
                    </a>
                  </div>
                </div>

                <div className="stagger-in" style={{ '--i': 1, marginBottom: '1.1rem' } as React.CSSProperties}>
                  <h1 id="finance-view-heading" className="subview-h1">
                    Lar Finance
                  </h1>
                  <p className="subview-sub">
                    {financeSummary
                      ? `${financeSummary.userEmail}${financeSummary.walletCount > 0 ? ` • ${financeSummary.walletCount} dompet` : ''} • Sinkronisasi pukul ${financeSummary.fetchedAt} WIB`
                      : 'Pantau sisa keseluruhan saldo dan pengeluaran hari ini tanpa mengubah data transaksi asli.'}
                  </p>
                </div>

                <div className="dh-card">
                  {!financeConfig || financeNeedsLogin ? (
                    <div className="dh-state-box">
                      <div className="dh-obsidian-tags" style={{ marginBottom: '0.65rem' }}>
                        <span className="dh-obsidian-tag">
                          {financeConfig ? 'Server Supabase Siap' : 'Read-Only Supabase'}
                        </span>
                        <span className="dh-obsidian-tag">Cloudflare Linked</span>
                      </div>
                      <p style={{ fontSize: '0.92rem', marginBottom: '0.9rem' }}>
                        {financeConfig
                          ? 'Server Supabase Lar Finance sudah terpasang otomatis. Masuk sekali dengan email & kata sandi akun Lar Finance Anda agar sisa keseluruhan saldo, pengeluaran hari ini, dan sinkronisasi lintas perangkat langsung aktif.'
                          : 'Belum terhubung ke database Supabase Lar Finance di perangkat ini. Hubungkan Project URL & Anon Key agar sisa saldo dan pengeluaran hari ini langsung tampil di sini.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFinanceDialogOpen(true)}
                        className="dh-btn dh-btn-primary"
                      >
                        {financeConfig ? 'Masuk Akun Lar Finance' : 'Hubungkan Supabase Lar Finance'}
                      </button>
                    </div>
                  ) : financeLoading ? (
                    <div className="dh-state-box" role="status" aria-live="polite">
                      Memuat sisa keseluruhan saldo dan pengeluaran hari ini dari Supabase...
                    </div>
                  ) : financeError ? (
                    <div className="dh-state-box dh-state-error" role="alert">
                      <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>{financeError}</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() => refreshFinanceSummary(financeConfig)}
                          className="dh-btn"
                        >
                          Coba Muat Ulang
                        </button>
                        <button
                          type="button"
                          onClick={() => setFinanceDialogOpen(true)}
                          className="dh-btn dh-btn-primary"
                        >
                          Atur Ulang Koneksi
                        </button>
                      </div>
                    </div>
                  ) : financeSummary ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                      <div className="dh-finance-grid">
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Sisa Keseluruhan Saldo</div>
                          <div className="dh-stat-val tabular">
                            {formatRupiah(financeSummary.totalBalance, isStealth)}
                          </div>
                        </div>
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Pengeluaran Hari Ini</div>
                          <div className="dh-stat-val tabular">
                            {formatRupiah(financeSummary.todayExpense, isStealth)}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                        <button
                          type="button"
                          onClick={() => refreshFinanceSummary(financeConfig)}
                          className="dh-btn"
                        >
                          Segarkan Data Kas
                        </button>
                        <button
                          type="button"
                          onClick={toggleStealth}
                          className="dh-btn"
                        >
                          {isStealth ? 'Tampilkan Angka Rupiah' : 'Sensor Angka Rupiah (B)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFinanceDialogOpen(true)}
                          className="dh-btn"
                        >
                          Pengaturan Koneksi
                        </button>
                      </div>

                      {/* Feature #5: Cross-Device Supabase Cloud Sync Status */}
                      <div className="dh-state-box" style={{ marginTop: '0.2rem' }}>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.6rem',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.86rem', fontWeight: 740 }}>
                              Cloud Sync Lintas Perangkat (Supabase)
                            </div>
                            <div className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              {cloudSyncStatus === 'synced'
                                ? `Aktif • Sinkronisasi wirid, ritme harian & jadwal custom${cloudSyncAt ? ` (${cloudSyncAt} WIB)` : ''}`
                                : cloudSyncStatus === 'syncing'
                                ? 'Sedang menyinkronkan data ke Supabase...'
                                : cloudSyncStatus === 'table_missing'
                                ? 'Tabel public.ditya_hub_state belum dibuat di Supabase SQL Editor.'
                                : cloudSyncStatus === 'error'
                                ? cloudSyncError || 'Terjadi kendala saat sinkronisasi cloud.'
                                : 'Siap menyinkronkan ceklis wirid & ritme lintas perangkat.'}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                            {cloudSyncStatus === 'table_missing' ? (
                              <button
                                type="button"
                                onClick={() => void handleCopySyncSql()}
                                className="dh-btn dh-btn-primary"
                              >
                                {sqlCopied ? 'SQL Disalin' : 'Salin SQL Tabel Sync'}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void pullAndSyncCloudState(financeConfig)}
                              disabled={cloudSyncStatus === 'syncing'}
                              className="dh-btn"
                            >
                              {cloudSyncStatus === 'table_missing' ? 'Cek Ulang Sync' : 'Sinkronkan Sekarang'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* =========================================================
                VIEW 3: QURAN PWA (Dedicated Daily Wirid & Offline Reader)
               ========================================================= */}
            {activeView === 'quran' ? (
              <section aria-labelledby="quran-view-heading">
                <div className="subview-bar stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <button
                    type="button"
                    onClick={() => navigateToView('home', 'backward')}
                    className="dh-back-btn"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M12.5 4.5L7 10L12.5 15.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Beranda</span>
                  </button>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic('tap');
                        openInStageManager({ appId: 'quran' });
                      }}
                      className="dh-btn dh-btn-primary"
                    >
                      Slide-Over Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingQuranUrl((v) => !v)}
                      className="dh-btn"
                    >
                      {editingQuranUrl ? 'Tutup URL' : 'Atur URL'}
                    </button>
                    <a
                      href={externalQuranUrl || DEFAULT_QURAN_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn"
                    >
                      Buka App Quran PWA
                    </a>
                  </div>
                </div>

                <div className="stagger-in" style={{ '--i': 1, marginBottom: '1.1rem' } as React.CSSProperties}>
                  <h1 id="quran-view-heading" className="subview-h1">
                    Rutinitas Quran PWA
                  </h1>
                  <p className="subview-sub tabular">
                    Hari ini selesai {completedQuranTodayCount}/3 bacaan • Konsisten {quranStreakDays} hari berturut-turut • Waktu baca menyesuaikan {todayMeta.title}
                    {cloudSyncStatus === 'synced' ? ' • Cloud Sync Aktif' : ''}.
                  </p>
                </div>

                {editingQuranUrl ? (
                  <div className="dh-card stagger-in" style={{ '--i': 2, marginBottom: '1rem' } as React.CSSProperties}>
                    <div className="dh-field">
                      <label htmlFor={quranUrlInputId} className="dh-label">
                        Alamat Web AlQuranPWA (opsional untuk membuka aplikasi penuh)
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
                  </div>
                ) : null}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {QURAN_ROUTINES.map((routine, idx) => {
                    const checked = Boolean(todayQuranRecord[routine.id]);
                    return (
                      <div
                        key={routine.id}
                        className="dh-card stagger-in"
                        style={{ '--i': idx + 2 } as React.CSSProperties}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.85rem',
                          }}
                        >
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '0.75rem',
                              flex: '1 1 240px',
                              minHeight: '44px',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleQuranRoutine(routine.id, jakartaNow.isoDate)}
                              className="dh-checkbox"
                            />
                            <span>
                              <div
                                style={{
                                  fontSize: '1.05rem',
                                  fontWeight: 750,
                                  textDecoration: checked ? 'line-through' : 'none',
                                }}
                              >
                                {routine.title}
                              </div>
                              <div className="dh-obsidian-tags" style={{ marginTop: '0.45rem' }}>
                                <span className="dh-obsidian-tag">{routine.surahLabel}</span>
                                <span className="dh-obsidian-tag">
                                  {getRoutineTimingForShift(routine, todayShiftInfo.code)}
                                </span>
                              </div>
                            </span>
                          </label>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button
                              type="button"
                              onClick={() => setActiveReaderRoutine(routine)}
                              className="dh-btn dh-btn-primary"
                            >
                              Baca Cepat
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                fireTaptic('tap');
                                openInStageManager({
                                  appId: 'quran',
                                  url: `${(externalQuranUrl || DEFAULT_QURAN_WEB_URL).replace(/\/+$/, '')}/?routine=${routine.queryParam}`,
                                  title: `AlQuran PWA • ${routine.title}`,
                                });
                              }}
                              className="dh-btn"
                            >
                              Slide-Over
                            </button>
                            <a
                              href={`${(externalQuranUrl || DEFAULT_QURAN_WEB_URL).replace(/\/+$/, '')}/?routine=${routine.queryParam}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="dh-btn"
                            >
                              Buka di Quran PWA
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* =========================================================
                VIEW 4: DITYA TOOLS (Dedicated Ad-Free Utility Launcher)
               ========================================================= */}
            {activeView === 'tools' ? (
              <section aria-labelledby="tools-view-heading">
                <div className="subview-bar stagger-in" style={{ '--i': 0 } as React.CSSProperties}>
                  <button
                    type="button"
                    onClick={() => navigateToView('home', 'backward')}
                    className="dh-back-btn"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M12.5 4.5L7 10L12.5 15.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Beranda</span>
                  </button>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic('tap');
                        openInStageManager({ appId: 'tools' });
                      }}
                      className="dh-btn dh-btn-primary"
                    >
                      Buka di Stage Manager
                    </button>
                    <a
                      href={DITYA_TOOLS_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn"
                    >
                      Tab Penuh
                    </a>
                  </div>
                </div>

                <div className="stagger-in" style={{ '--i': 1, marginBottom: '1rem' } as React.CSSProperties}>
                  <h1 id="tools-view-heading" className="subview-h1">
                    Ditya Tools
                  </h1>
                  <p className="subview-sub">
                    Kumpulan utilitas browser bebas iklan untuk mengolah berkas PDF, foto dokumen WH, maupun tugas kuliah UT.
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter kategori Ditya Tools"
                  className="dh-tablist stagger-in"
                  style={{ '--i': 2, marginBottom: '0.85rem' } as React.CSSProperties}
                >
                  {(
                    [
                      { id: 'ALL', label: 'Semua (7)' },
                      { id: 'PDF', label: 'PDF (3)' },
                      { id: 'Gambar', label: 'Gambar (2)' },
                      { id: 'Tautan', label: 'Tautan (2)' },
                    ] as Array<{ id: ToolCategoryFilter; label: string }>
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={toolFilter === cat.id}
                      onClick={() => setToolFilter(cat.id)}
                      className="dh-tab"
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="dh-tools-grid">
                  {filteredTools.map((tool) => (
                    <div key={tool.id} className="dh-tool-card">
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <span style={{ fontSize: '1rem', fontWeight: 750 }}>{tool.name}</span>
                          <span className="dh-obsidian-tag">{tool.category}</span>
                        </div>
                        <p
                          style={{
                            fontSize: '0.84rem',
                            color: 'var(--text-secondary)',
                            marginTop: '0.45rem',
                          }}
                        >
                          {tool.purpose}
                        </p>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        <button
                          type="button"
                          onClick={() => {
                            fireTaptic('tap');
                            openInStageManager({
                              appId: 'tools',
                              url: tool.url,
                              title: `Ditya Tools • ${tool.name}`,
                            });
                          }}
                          className="dh-btn dh-btn-primary"
                        >
                          Buka di Stage
                        </button>
                        <a
                          href={tool.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dh-btn"
                        >
                          Tab Baru
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
            </div>
          </div>
        </main>

        <footer className="dh-footer">
          <span>Ditya Hub • Ruang kendali pribadi Gilar Wahiditya Eka Putra</span>
          <span className="tabular">{dataset.label}</span>
        </footer>
      </div>

      {/* Liquid Glass Element #2: Persistent iOS 27 Bottom Dock with Smooth Sliding Pill */}
      <nav
        className="ios-dock"
        data-stage-split={stageMode === 'split_view' ? 'true' : 'false'}
        aria-label="Navigasi ruang utama"
      >
        <span
          ref={dockIndicatorRef}
          className="ios-dock-indicator"
          style={{ '--active-idx': VIEW_INDEX[activeView] } as React.CSSProperties}
          aria-hidden="true"
        />
        {(
          [
            {
              id: 'home',
              label: 'Beranda',
              icon: (
                <path
                  d="M3.2 8.6L10 3.2L16.8 8.6V16.5H12.2V12H7.8V16.5H3.2V8.6Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              ),
            },
            {
              id: 'shift',
              label: 'Jadwal',
              icon: (
                <>
                  <rect x="3.2" y="4.5" width="13.6" height="12.3" rx="2.6" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M7 3V6M13 3V6M3.2 8.4H16.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </>
              ),
            },
            {
              id: 'finance',
              label: 'Finance',
              icon: (
                <>
                  <rect x="2.8" y="5" width="14.4" height="10.5" rx="2.6" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M2.8 8.5H17.2M13 11.8H15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </>
              ),
            },
            {
              id: 'quran',
              label: 'Quran',
              icon: (
                <path
                  d="M3.5 5.8C3.5 4.8 4.3 4 5.3 4H9.2C9.8 4 10 4.4 10 5V16C10 15.4 9.6 15 9 15H5.3C4.3 15 3.5 14.2 3.5 13.2V5.8ZM16.5 5.8C16.5 4.8 15.7 4 14.7 4H10.8C10.2 4 10 4.4 10 5V16C10 15.4 10.4 15 11 15H14.7C15.7 15 16.5 14.2 16.5 13.2V5.8Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
              ),
            },
            {
              id: 'tools',
              label: 'Tools',
              icon: (
                <>
                  <rect x="3.3" y="3.3" width="5.4" height="5.4" rx="1.3" stroke="currentColor" strokeWidth="1.6" />
                  <rect x="11.3" y="3.3" width="5.4" height="5.4" rx="1.3" stroke="currentColor" strokeWidth="1.6" />
                  <rect x="3.3" y="11.3" width="5.4" height="5.4" rx="1.3" stroke="currentColor" strokeWidth="1.6" />
                  <rect x="11.3" y="11.3" width="5.4" height="5.4" rx="1.3" stroke="currentColor" strokeWidth="1.6" />
                </>
              ),
            },
          ] as Array<{ id: HubView; label: string; icon: React.ReactNode }>
        ).map((item) => {
          const current = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={current ? 'page' : undefined}
              onClick={() => navigateToView(item.id)}
              className="ios-dock-btn"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                {item.icon}
              </svg>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {!(isAppLocked && privacyLockConfig?.enabled) ? (
        <StageManagerWorkspace
          mode={stageMode}
          previousExpandedMode={lastExpandedStageMode}
          activeApp={stageApp}
          externalQuranUrl={externalQuranUrl}
          financeSummary={financeSummary}
          isStealth={isStealth}
          onToggleStealth={toggleStealth}
          onRefreshFinance={
            financeConfig ? () => refreshFinanceSummary(financeConfig) : undefined
          }
          onSelectApp={(appId) => openInStageManager({ appId })}
          onSelectSubRoute={(url, title) =>
            openInStageManager({
              appId: stageApp.id === 'custom' ? undefined : stageApp.id,
              url,
              title,
            })
          }
          onSwitchMode={(nextMode) => {
            setLastExpandedStageMode(nextMode);
            setStageMode(nextMode);
          }}
          onMinimize={() => setStageMode('minimized')}
          onRestore={() => setStageMode(lastExpandedStageMode)}
          onClose={() => setStageMode('closed')}
          onOpenFullDrop={() => setDropDialogOpen(true)}
          onTriggerTaptic={fireTaptic}
        />
      ) : null}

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
        hasBuiltInEnvConfig={Boolean(builtInEnvConfig)}
        connectedEmail={financeSummary?.userEmail || null}
        onConnected={(cfg) => {
          setFinanceConfig(cfg);
          setFinanceNeedsLogin(false);
          try {
            localStorage.setItem(FINANCE_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
          } catch {
            // Ignore storage errors
          }
          void refreshFinanceSummary(cfg);
        }}
        onDisconnect={() => {
          cloudHydratedRef.current = false;
          setCloudSyncStatus('needs_login');
          setCloudSyncAt('');
          setFinanceConfig(builtInEnvConfig);
          setFinanceSummary(null);
          setFinanceNeedsLogin(Boolean(builtInEnvConfig));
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
          activeReaderRoutine ? Boolean(todayQuranRecord[activeReaderRoutine.id]) : false
        }
        onToggleCheckedToday={() => {
          if (activeReaderRoutine) toggleQuranRoutine(activeReaderRoutine.id, jakartaNow.isoDate);
        }}
        onClose={() => setActiveReaderRoutine(null)}
      />

      <ScheduleShareDialog
        open={shareDialogOpen}
        onClose={() => setShareDialogOpen(false)}
        dataset={dataset}
        startDate={selectedDate}
      />

      <ShiftOverlapDialog
        open={overlapDialogOpen}
        onClose={() => setOverlapDialogOpen(false)}
        dataset={dataset}
        todayIso={jakartaNow.isoDate}
      />

      <WeatherRadarDialog
        open={weatherDialogOpen}
        onClose={() => setWeatherDialogOpen(false)}
        weather={commuteWeather}
        shiftTitle={todayMeta.title}
        loading={weatherLoading}
        onRefresh={() => void loadWeatherSummary(true)}
      />

      <SpotlightDialog
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        context={spotlightContext}
        onExecuteAction={handleExecuteSpotlightAction}
      />

      <DityaDropDialog
        open={dropDialogOpen}
        onClose={() => setDropDialogOpen(false)}
      />

      <TelegramBotDialog
        open={telegramDialogOpen}
        onClose={() => setTelegramDialogOpen(false)}
        onSendBriefing={handleSendTelegramBriefing}
        briefingSending={telegramSending}
        briefingNotice={telegramNotice}
      />

      <StandByModeOverlay
        open={standbyOpen}
        onClose={() => setStandbyOpen(false)}
        shiftCode={todayShiftInfo.code}
        shiftTitle={todayMeta.title}
        shiftHours={todayMeta.hours}
        nextUp={nextUp}
        commuteWeather={commuteWeather}
        quranDoneCount={completedQuranTodayCount}
        quranTotalCount={QURAN_ROUTINES.length}
        todayLabel={formatDateIdLong(jakartaNow.isoDate)}
      />

      <PrivacyLockDialog
        open={privacyLockDialogOpen}
        onClose={() => setPrivacyLockDialogOpen(false)}
        config={privacyLockConfig}
        onSaveConfig={handleSavePrivacyConfig}
        onLockNow={handleLockAppNow}
        onTriggerTaptic={fireTaptic}
      />

      {isAppLocked && privacyLockConfig?.enabled ? (
        <PrivacyLockScreen
          config={privacyLockConfig}
          timeLabel={jakartaNow.timeLabel}
          dateLabel={formatDateIdShort(jakartaNow.isoDate)}
          onUnlocked={() => {
            sessionUnlockedRef.current = true;
            setIsAppLocked(false);
          }}
          onTriggerTaptic={fireTaptic}
        />
      ) : null}
    </>
  );
};

export default App;

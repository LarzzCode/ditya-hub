import React, { Suspense, lazy, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL } from './data/defaultScheduleCsv';
import { parseDelimitedSchedule } from './lib/scheduleParser';
import { PUBLIC_PORTAL_PATH } from './lib/publicWarehouseEngine';
import {
  HOME_WIDGET_CATALOG,
  NEUTRAL_TILT_VECTOR,
  computeGyroTilt,
  createDefaultHomeLayout,
  fetchCloudHomeLayout,
  loadLocalHomeLayout,
  moveHomeWidgetByStep,
  normalizeScreenAngle,
  remapGyroToScreen,
  reorderHomeWidgets,
  resetCloudHomeLayout,
  saveCloudHomeLayout,
  saveLocalHomeLayout,
  setHomeWidgetHidden,
  toggleHomeWidgetSize,
  type HomeLayoutConfig,
  type HomeWidgetId,
  type ScreenRightAngle,
  type SpatialTiltVector,
} from './lib/homeLayoutEngine';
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
  fetchSafeToSpendConfigFromWorker,
  fetchSharedQuranChecks,
  flushPendingTelegramTransactions,
  formatRupiah,
  getFinanceSupabaseClient,
  getRoutineTimingForShift,
  mergeQuranChecks,
  mergeRhythmChecks,
  postSharedQuranMerge,
  postSharedQuranToggle,
  payFinanceSubscription,
  saveSafeToSpendConfigToWorker,
  syncDailyFinanceSnapshotToWorker,
  upsertDityaHubCloudState,
  fetchQuickLinks,
  createQuickLink,
  deleteQuickLink,
  triggerTelegramBriefing,
  fetchDropItems,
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
import {
  computeSafeToSpend,
  loadLocalSafeToSpendConfig,
  normalizeSafeToSpendConfig,
  resolveWalletMatch,
  saveLocalSafeToSpendConfig,
  type FinanceSubscriptionItem,
  type SafeToSpendConfig,
} from './lib/quickFinanceEngine';
import { getPrayerStatusAtMinute } from './lib/prayerTimesEngine';
import { PersonDetailDialog } from './components/PersonDetailDialog';
import {
  WorkspaceUtilityDeck,
  type UtilityDeckTab,
  type WeekShiftPulseItem,
} from './components/WorkspaceUtilityDeck';
import { ProductivityChecklistCard } from './components/ProductivityChecklistCard';
import {
  addCustomHabit,
  fetchCloudProductivityStore,
  loadLocalProductivityStore,
  mergeProductivityStores,
  removeCustomHabit,
  saveCloudProductivityStore,
  saveLocalProductivityStore,
  toggleHabitForDate,
  type ProductivityStore,
} from './lib/productivityEngine';
import { LiveSkyAtmosphere } from './components/LiveSkyAtmosphere';
import type { ContinuityRemoteAction } from './lib/continuityEngine';
import { PrivacyLockScreen } from './components/PrivacyLockScreen';

const ScheduleImportDialog = lazy(() =>
  import('./components/ScheduleImportDialog').then((m) => ({ default: m.ScheduleImportDialog }))
);
const FinanceConnectDialog = lazy(() =>
  import('./components/FinanceConnectDialog').then((m) => ({ default: m.FinanceConnectDialog }))
);
const QuickTransactionDialog = lazy(() =>
  import('./components/QuickTransactionDialog').then((m) => ({ default: m.QuickTransactionDialog }))
);
const QuranQuickReaderDialog = lazy(() =>
  import('./components/QuranQuickReaderDialog').then((m) => ({ default: m.QuranQuickReaderDialog }))
);
const TasbihHapticDialog = lazy(() =>
  import('./components/TasbihHapticDialog').then((m) => ({ default: m.TasbihHapticDialog }))
);
const AppleShortcutsDialog = lazy(() =>
  import('./components/AppleShortcutsDialog').then((m) => ({ default: m.AppleShortcutsDialog }))
);
const ScheduleShareDialog = lazy(() =>
  import('./components/ScheduleShareDialog').then((m) => ({ default: m.ScheduleShareDialog }))
);
const ShiftOverlapDialog = lazy(() =>
  import('./components/ShiftOverlapDialog').then((m) => ({ default: m.ShiftOverlapDialog }))
);
const StandByModeOverlay = lazy(() =>
  import('./components/StandByModeOverlay').then((m) => ({ default: m.StandByModeOverlay }))
);
const TelegramBotDialog = lazy(() =>
  import('./components/TelegramBotDialog').then((m) => ({ default: m.TelegramBotDialog }))
);
const PrivacyLockDialog = lazy(() =>
  import('./components/PrivacyLockDialog').then((m) => ({ default: m.PrivacyLockDialog }))
);
const SpotlightDialog = lazy(() =>
  import('./components/SpotlightDialog').then((m) => ({ default: m.SpotlightDialog }))
);
const TapticFocusDialog = lazy(() =>
  import('./components/TapticFocusDialog').then((m) => ({ default: m.TapticFocusDialog }))
);
const DityaDropDialog = lazy(() =>
  import('./components/DityaDropDialog').then((m) => ({ default: m.DityaDropDialog }))
);
const WeatherRadarDialog = lazy(() =>
  import('./components/WeatherRadarDialog').then((m) => ({ default: m.WeatherRadarDialog }))
);
import {
  SKY_ATMOSPHERE_STORAGE_KEY,
  SKY_MODE_OPTIONS,
  parseSkyAtmosphereMode,
  resolveSkyAtmosphere,
  type SkyAtmosphereMode,
} from './lib/skyAtmosphere';
import {
  FOCUS_LABEL_OPTIONS,
  loadTapticMode,
  saveTapticMode,
  triggerTaptic,
  type FocusTimerState,
  type TapticKind,
  type TapticMode,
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
import { buildLockScreenWidgetsModel } from './lib/lockScreenWidgets';
import {
  createCalendarAgenda,
  deleteCalendarAgenda,
  fetchCalendarAgendas,
  findNextUpcomingAgenda,
  loadCachedAgendas,
  pickTodayShiftColleagues,
  type AgendaCategory,
  type ShiftCalendarAgenda,
} from './lib/shiftCalendar';
import { DynamicIslandLiveActivity } from './components/DynamicIslandLiveActivity';
import { ControlCenterDrawer } from './components/ControlCenterDrawer';
import { EcosystemSingleWidget } from './components/EcosystemWebWidgets';
import { SpatialTiltCard } from './components/SpatialTiltCard';
import { ShiftHeroWidget } from './components/ShiftHeroWidget';
import { IosShiftMonthCalendar } from './components/IosShiftMonthCalendar';
import { WeatherIcon } from './components/WeatherIcon';
import {
  clearPilangsariWeatherCache,
  fetchPilangsariWeather,
  type CommuteWeatherSummary,
} from './lib/commuteWeather';
import type { SpotlightAction, SpotlightContext } from './lib/spotlightEngine';
import {
  applyPerfModeToDom,
  isEmbeddedDashboardApk,
  loadPerfModePref,
  resolveEffectivePerfMode,
  savePerfModePref,
  syncNativeLocalContext,
  type EffectivePerfMode,
} from './lib/deviceProfileEngine';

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
  if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') return 'badge-amber';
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
  const [islandOpen, setIslandOpen] = useState(false);

  // Feature #3 (iOS Taptic Engine & Focus Timer): Physical iOS Switch Haptics + Web Audio + Focus Timer
  const [tapticMode, setTapticMode] = useState<TapticMode>(() => loadTapticMode());
  const tapticModeRef = useRef(tapticMode);
  tapticModeRef.current = tapticMode;
  const [tapticFocusDialogOpen, setTapticFocusDialogOpen] = useState(false);
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  const [activeDropCount, setActiveDropCount] = useState(0);
  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    active: false,
    running: false,
    label: FOCUS_LABEL_OPTIONS[0],
    durationSec: 25 * 60,
    remainingSec: 25 * 60,
  });

  const fireTaptic = useCallback((kind: TapticKind) => {
    triggerTaptic(kind, tapticModeRef.current);
  }, []);

  const handleChangeTapticMode = useCallback((mode: TapticMode) => {
    setTapticMode(mode);
    saveTapticMode(mode);
    if (mode !== 'off') {
      triggerTaptic('toggle', mode);
    }
  }, []);

  const handleToggleTaptic = useCallback(() => {
    setIslandOpen(false);
    setTapticFocusDialogOpen(true);
    triggerTaptic('tap', tapticModeRef.current);
  }, []);

  const handleSelectFocusPreset = useCallback((minutes: number) => {
    const sec = Math.max(60, Math.round(minutes * 60));
    setFocusTimer((prev) => ({
      ...prev,
      active: false,
      running: false,
      durationSec: sec,
      remainingSec: sec,
    }));
  }, []);

  const handleSelectFocusLabel = useCallback((label: string) => {
    setFocusTimer((prev) => ({ ...prev, label }));
  }, []);

  const handleToggleFocusRunning = useCallback(() => {
    triggerTaptic('toggle', tapticModeRef.current);
    setFocusTimer((prev) => {
      if (prev.running) {
        return { ...prev, running: false, active: true };
      }
      const nextRemaining = prev.remainingSec <= 0 ? prev.durationSec : prev.remainingSec;
      return {
        ...prev,
        active: true,
        running: true,
        remainingSec: nextRemaining,
      };
    });
  }, []);

  const handleResetFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({
      ...prev,
      active: false,
      running: false,
      remainingSec: prev.durationSec,
    }));
  }, []);

  useEffect(() => {
    if (!focusTimer.running) return;
    const timer = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSec <= 1) {
          triggerTaptic('timer_done', tapticModeRef.current);
          return {
            ...prev,
            active: true,
            running: false,
            remainingSec: 0,
          };
        }
        return {
          ...prev,
          remainingSec: prev.remainingSec - 1,
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusTimer.running]);

  const loadDropCount = useCallback(async () => {
    try {
      const items = await fetchDropItems();
      setActiveDropCount(items.length);
    } catch {
      // Non-blocking badge count fetch
    }
  }, []);

  useEffect(() => {
    void loadDropCount();
  }, [loadDropCount]);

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
  const unlockedAtMsRef = useRef<number>(Date.now());

  const syncPrivacyLockFromCloud = useCallback(async () => {
    const res = await fetchCloudPrivacyLockConfig();
    if (!res.reachable) return;
    const local = loadPrivacyLockConfig();
    const merged = mergeCloudWithLocalPrivacyLock(res.config, local);
    setPrivacyLockConfig(merged);
    savePrivacyLockConfig(merged);
    if (!merged?.enabled) {
      setIsAppLocked(false);
      return;
    }
    const forceLockMs = merged.forceLockAt ? Date.parse(merged.forceLockAt) : NaN;
    const remotelyForced =
      Number.isFinite(forceLockMs) && forceLockMs > unlockedAtMsRef.current;
    if (remotelyForced || (merged.lockOnStartup && !sessionUnlockedRef.current)) {
      sessionUnlockedRef.current = false;
      setIsAppLocked(true);
    }
  }, []);

  useEffect(() => {
    void syncPrivacyLockFromCloud();
  }, [syncPrivacyLockFromCloud]);

  useEffect(() => {
    if (!privacyLockConfig?.enabled || isAppLocked) return;
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void syncPrivacyLockFromCloud();
      }
    }, 45_000);
    return () => window.clearInterval(intervalId);
  }, [isAppLocked, privacyLockConfig?.enabled, syncPrivacyLockFromCloud]);

  const handleSavePrivacyConfig = useCallback(async (nextCfg: PrivacyLockConfig | null) => {
    setPrivacyLockConfig(nextCfg);
    savePrivacyLockConfig(nextCfg);
    if (!nextCfg?.enabled) {
      sessionUnlockedRef.current = true;
      unlockedAtMsRef.current = Date.now();
      setIsAppLocked(false);
      await deleteCloudPrivacyLockConfig();
    } else {
      sessionUnlockedRef.current = true;
      unlockedAtMsRef.current = Date.now();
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
    setIslandOpen(false);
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
        void syncPrivacyLockFromCloud();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [privacyLockConfig, privacyLockDialogOpen, syncPrivacyLockFromCloud]);

  const navigateToView = useCallback(
    (target: HubView, forcedDir?: 'forward' | 'backward' | 'tab') => {
      setIslandOpen(false);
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
        window.scrollTo(0, 0);
      }
      window.requestAnimationFrame(() => {
        try {
          stageRef.current?.focus({ preventScroll: true });
        } catch {
          stageRef.current?.focus();
        }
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

  const [perfMode, setPerfMode] = useState<EffectivePerfMode>(() =>
    resolveEffectivePerfMode(loadPerfModePref())
  );

  const handleChangePerfMode = useCallback((next: EffectivePerfMode) => {
    setPerfMode(next);
    savePerfModePref(next);
    applyPerfModeToDom(next);
  }, []);

  useEffect(() => {
    applyPerfModeToDom(perfMode);
  }, [perfMode]);

  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', schemePref);
    }
  }, [schemePref]);

  const applySchemePref = useCallback((next: ColorSchemePref) => {
    setSchemePref(next);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', next);
    }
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
        if (typeof document !== 'undefined' && document.documentElement) {
          document.documentElement.setAttribute('data-theme', next);
        }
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

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setControlCenterOpen((prev) => !prev);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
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
  }, [handleLockAppNow, isAppLocked, privacyLockConfig, toggleStealth]);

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

  // Daily rhythm checks kept synced with existing cloud backup payload
  const [rhythmChecks, setRhythmChecks] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(RHYTHM_CHECK_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  // Daily Productivity Checklist + Streak + Activity Analytics (iOS 27)
  const [productivityStore, setProductivityStore] = useState<ProductivityStore>(() =>
    loadLocalProductivityStore()
  );
  const productivitySaveTimerRef = useRef<number | null>(null);
  const pendingProductivityRef = useRef<ProductivityStore | null>(null);
  const productivityCloudSyncedRef = useRef(false);

  const scheduleCloudProductivitySave = useCallback((nextStore: ProductivityStore) => {
    pendingProductivityRef.current = nextStore;
    if (productivitySaveTimerRef.current) {
      window.clearTimeout(productivitySaveTimerRef.current);
    }
    productivitySaveTimerRef.current = window.setTimeout(() => {
      productivitySaveTimerRef.current = null;
      const toSave = pendingProductivityRef.current;
      pendingProductivityRef.current = null;
      if (toSave) {
        void saveCloudProductivityStore(toSave);
      }
    }, 450);
  }, []);

  useEffect(() => {
    if (productivityCloudSyncedRef.current) return;
    productivityCloudSyncedRef.current = true;
    let cancelled = false;
    void fetchCloudProductivityStore().then((remote) => {
      if (cancelled || !remote) return;
      setProductivityStore((local) => {
        const merged = mergeProductivityStores(local, remote);
        saveLocalProductivityStore(merged);
        return merged;
      });
    });
    return () => {
      cancelled = true;
      if (productivitySaveTimerRef.current) {
        window.clearTimeout(productivitySaveTimerRef.current);
        productivitySaveTimerRef.current = null;
      }
    };
  }, []);

  const handleToggleProductivityHabit = useCallback(
    (isoDate: string, habitId: string) => {
      setProductivityStore((prev) => {
        const next = toggleHabitForDate(prev, isoDate, habitId);
        saveLocalProductivityStore(next);
        scheduleCloudProductivitySave(next);
        return next;
      });
    },
    [scheduleCloudProductivitySave]
  );

  const handleAddCustomProductivityHabit = useCallback(
    (title: string, detail: string) => {
      setProductivityStore((prev) => {
        const next = addCustomHabit(prev, title, detail);
        saveLocalProductivityStore(next);
        scheduleCloudProductivitySave(next);
        return next;
      });
    },
    [scheduleCloudProductivitySave]
  );

  const handleRemoveCustomProductivityHabit = useCallback(
    (habitId: string) => {
      setProductivityStore((prev) => {
        const next = removeCustomHabit(prev, habitId);
        saveLocalProductivityStore(next);
        scheduleCloudProductivitySave(next);
        return next;
      });
    },
    [scheduleCloudProductivitySave]
  );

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
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [quickTxDraft, setQuickTxDraft] = useState('');
  const [tasbihOpen, setTasbihOpen] = useState(false);
  const [shortcutsDialogOpen, setShortcutsDialogOpen] = useState(false);
  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [billPayNotice, setBillPayNotice] = useState<string | null>(null);
  const [safeToSpendConfig, setSafeToSpendConfig] = useState<SafeToSpendConfig>(() =>
    loadLocalSafeToSpendConfig()
  );
  const [stsEditorOpen, setStsEditorOpen] = useState(false);
  const [stsPaydayInput, setStsPaydayInput] = useState(() => String(loadLocalSafeToSpendConfig().paydayDay));
  const [stsReserveInput, setStsReserveInput] = useState(() => String(loadLocalSafeToSpendConfig().protectedReserve));
  const [stsCapInput, setStsCapInput] = useState(() => String(loadLocalSafeToSpendConfig().monthlyBudgetCap));
  const [stsAutoLockBills, setStsAutoLockBills] = useState(
    () => loadLocalSafeToSpendConfig().autoLockBills !== false
  );
  const [stsSaving, setStsSaving] = useState(false);
  const [stsNotice, setStsNotice] = useState<string | null>(null);

  const openQuickTransaction = useCallback((draft = '') => {
    setQuickTxDraft(draft);
    setQuickTxOpen(true);
  }, []);

  const deepLinkHandledRef = useRef(false);
  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const target = (params.get('open') || params.get('action') || '').trim().toLowerCase();
    if (!target) return;
    const draft = (params.get('text') || '').trim();
    let matched = true;
    if (target === 'catat' || target === 'keuangan') {
      setActiveView('finance');
      openQuickTransaction(draft);
    } else if (target === 'drop') {
      setDropDialogOpen(true);
    } else if (target === 'sholat' || target === 'quran') {
      setActiveView('quran');
    } else if (target === 'tasbih') {
      setActiveView('quran');
      setTasbihOpen(true);
    } else if (target === 'standby') {
      setStandbyOpen(true);
    } else if (target === 'tagihan' || target === 'finance') {
      setActiveView('finance');
    } else if (target === 'siri' || target === 'shortcuts') {
      setActiveView('tools');
      setShortcutsDialogOpen(true);
    } else {
      matched = false;
    }
    if (matched) {
      deepLinkHandledRef.current = true;
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
  }, [openQuickTransaction]);

  useEffect(() => {
    let active = true;
    void fetchSafeToSpendConfigFromWorker().then((remote) => {
      if (!active || !remote) return;
      setSafeToSpendConfig((local) => {
        const localTs = local.updatedAt ? Date.parse(local.updatedAt) : 0;
        const remoteTs = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;
        if (local.updatedAt && remote.updatedAt && remoteTs < localTs) {
          return local;
        }
        saveLocalSafeToSpendConfig(remote);
        setStsPaydayInput(String(remote.paydayDay));
        setStsReserveInput(String(remote.protectedReserve));
        setStsCapInput(String(remote.monthlyBudgetCap));
        setStsAutoLockBills(remote.autoLockBills !== false);
        return remote;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const safeToSpend = useMemo(
    () =>
      financeSummary
        ? computeSafeToSpend({
            todayIso: jakartaNow.isoDate,
            totalBalance: financeSummary.totalBalance,
            todayExpense: financeSummary.todayExpense,
            unpaidBillsTotal: financeSummary.unpaidBillsTotal ?? 0,
            last31DaysExpenseByDate: financeSummary.last31DaysExpenseByDate,
            config: safeToSpendConfig,
          })
        : null,
    [financeSummary, jakartaNow.isoDate, safeToSpendConfig]
  );

  const handleSaveSafeToSpendConfig = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (stsSaving) return;
      setStsSaving(true);
      setStsNotice(null);
      const nextCfg = normalizeSafeToSpendConfig({
        paydayDay: parseInt(stsPaydayInput.replace(/[^\d]/g, ''), 10) || 25,
        protectedReserve: parseInt(stsReserveInput.replace(/[^\d]/g, ''), 10) || 0,
        monthlyBudgetCap: parseInt(stsCapInput.replace(/[^\d]/g, ''), 10) || 0,
        autoLockBills: stsAutoLockBills,
        updatedAt: new Date().toISOString(),
      });
      setSafeToSpendConfig(nextCfg);
      saveLocalSafeToSpendConfig(nextCfg);
      setStsPaydayInput(String(nextCfg.paydayDay));
      setStsReserveInput(String(nextCfg.protectedReserve));
      setStsCapInput(String(nextCfg.monthlyBudgetCap));
      setStsAutoLockBills(nextCfg.autoLockBills !== false);
      try {
        const savedRemote = await saveSafeToSpendConfigToWorker(nextCfg);
        setSafeToSpendConfig(savedRemote);
        saveLocalSafeToSpendConfig(savedRemote);
        setStsAutoLockBills(savedRemote.autoLockBills !== false);
        fireTaptic('success');
        setStsNotice('Pengaturan jatah harian tersimpan dan disinkronkan ke bot Telegram.');
        setStsEditorOpen(false);
      } catch {
        fireTaptic('toggle');
        setStsNotice('Tersimpan lokal. Akan disinkronkan saat koneksi Worker tersedia.');
        setStsEditorOpen(false);
      } finally {
        setStsSaving(false);
      }
    },
    [fireTaptic, stsAutoLockBills, stsCapInput, stsPaydayInput, stsReserveInput, stsSaving]
  );

  // Feature #2: Opt-in Local PWA Reminders & Live Next Up Countdown (auto-on inside embedded dashboard APK)
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(REMINDERS_STORAGE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
      return isEmbeddedDashboardApk();
    } catch {
      return isEmbeddedDashboardApk();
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
      if ('serviceWorker' in navigator && !isEmbeddedDashboardApk()) {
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

    // Kemenag RI Majalengka Adzan & 10-minute Pre-Adzan reminders
    // (In embedded APK, dedupKey matches PrayerAndShiftAlarmEngine so alerts never duplicate)
    const { schedule: prayerSched } = getPrayerStatusAtMinute(
      jakartaNow.isoDate,
      jakartaNow.minuteOfDay
    );
    for (const slot of prayerSched.prayers) {
      const deltaPrayer = slot.minuteOfDay - jakartaNow.minuteOfDay;
      if (deltaPrayer >= 8 && deltaPrayer <= 10) {
        const preKey = `${jakartaNow.isoDate}:prayer:${slot.key}:pre10`;
        if (!cleanedMap[preKey]) {
          cleanedMap[preKey] = true;
          changed = true;
          void dispatchLocalNotification(
            `${deltaPrayer} Menit Menuju ${slot.label}`,
            `Waktu ${slot.label} di ${prayerSched.locationLabel} pukul ${slot.timeLabel} WIB.`,
            preKey
          );
        }
      } else if (deltaPrayer >= -2 && deltaPrayer <= 0) {
        const nowKey = `${jakartaNow.isoDate}:prayer:${slot.key}:now`;
        if (!cleanedMap[nowKey]) {
          cleanedMap[nowKey] = true;
          changed = true;
          void dispatchLocalNotification(
            `Waktu Sholat ${slot.label} Tiba`,
            `Pukul ${slot.timeLabel} WIB untuk wilayah ${prayerSched.locationLabel}.`,
            nowKey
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
          let activeSummary = summary;
          const flushRes = await flushPendingTelegramTransactions(client, summary).catch(() => ({
            flushedCount: 0,
          }));
          if (flushRes.flushedCount > 0) {
            const refreshed = await fetchFinanceMonthlySummary(client, jakartaNow.isoDate).catch(
              () => null
            );
            if (refreshed) activeSummary = refreshed;
          }
          setFinanceNeedsLogin(false);
          setFinanceSummary(activeSummary);
          void syncDailyFinanceSnapshotToWorker(activeSummary);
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

  const handlePaySubscription = useCallback(
    async (sub: FinanceSubscriptionItem) => {
      if (!financeConfig || !financeSummary || payingBillId) return;
      const wallet = resolveWalletMatch(financeSummary.wallets || [], sub.paymentMethod);
      if (!wallet) {
        setBillPayNotice('Tambahkan dompet di Lar Finance sebelum membayar tagihan.');
        return;
      }
      setPayingBillId(String(sub.id));
      setBillPayNotice(null);
      try {
        const client = getFinanceSupabaseClient(financeConfig);
        const fallbackCategoryId =
          financeSummary.categories?.find((c) => c.type === 'expense')?.id ?? null;
        await payFinanceSubscription(client, {
          subscription: sub,
          walletId: wallet.id,
          walletName: wallet.name,
          dateIso: jakartaNow.isoDate,
          timeWib: jakartaNow.timeLabel,
          fallbackCategoryId,
        });
        fireTaptic('success');
        setBillPayNotice(`${sub.name} tercatat lunas melalui ${wallet.name}.`);
        await refreshFinanceSummary(financeConfig);
      } catch (err) {
        setBillPayNotice(
          err instanceof Error ? err.message : 'Gagal mencatat pembayaran tagihan.'
        );
      } finally {
        setPayingBillId(null);
      }
    },
    [
      financeConfig,
      financeSummary,
      fireTaptic,
      jakartaNow.isoDate,
      jakartaNow.timeLabel,
      payingBillId,
      refreshFinanceSummary,
    ]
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
      else if (c === 'MID' || c === 'BACKUP' || c === 'NON' || c === '5JK') counts.MID_BACKUP += 1;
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
      if (
        rosterTab === 'MID_BACKUP' &&
        code !== 'MID' &&
        code !== 'BACKUP' &&
        code !== 'NON' &&
        code !== '5JK'
      ) {
        return false;
      }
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

  const prayerInfo = useMemo(
    () =>
      getPrayerStatusAtMinute(
        jakartaNow.isoDate,
        jakartaNow.minuteOfDay,
        tomorrowIsoWib
      ),
    [jakartaNow.isoDate, jakartaNow.minuteOfDay, tomorrowIsoWib]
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

  // Home Screen Jiggle Mode + Spatial 3D Gyroscope Tilt (iOS 27 / VisionOS)
  const [homeLayout, setHomeLayout] = useState<HomeLayoutConfig>(() => loadLocalHomeLayout());
  const [isJiggleMode, setIsJiggleMode] = useState(false);
  const [showHiddenWidgetsTray, setShowHiddenWidgetsTray] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<HomeWidgetId | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<HomeWidgetId | null>(null);
  const gyroTargetRef = useRef<SpatialTiltVector | null>(null);
  const gyroActiveMarkedRef = useRef(false);
  const gyroBaselineRef = useRef<{ angle: ScreenRightAngle; pitch: number } | null>(null);
  const [gyroState, setGyroState] = useState<'idle' | 'active' | 'needs_permission' | 'unsupported'>(() => {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      return 'unsupported';
    }
    const devOri = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    return typeof devOri.requestPermission === 'function' ? 'needs_permission' : 'idle';
  });
  const homeLayoutCloudSyncedRef = useRef(false);
  const homeLayoutSaveTimerRef = useRef<number | null>(null);
  const pendingCloudHomeLayoutRef = useRef<HomeLayoutConfig | null>(null);

  const flushCloudHomeLayout = useCallback(() => {
    if (homeLayoutSaveTimerRef.current) {
      window.clearTimeout(homeLayoutSaveTimerRef.current);
      homeLayoutSaveTimerRef.current = null;
    }
    const pending = pendingCloudHomeLayoutRef.current;
    if (pending) {
      pendingCloudHomeLayoutRef.current = null;
      void saveCloudHomeLayout(pending);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (homeLayoutSaveTimerRef.current) {
        window.clearTimeout(homeLayoutSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (homeLayoutCloudSyncedRef.current) return;
    homeLayoutCloudSyncedRef.current = true;
    void fetchCloudHomeLayout().then((cloudLayout) => {
      if (!cloudLayout) return;
      setHomeLayout(cloudLayout);
      saveLocalHomeLayout(cloudLayout);
    });
  }, []);

  const commitHomeLayout = useCallback((nextLayout: HomeLayoutConfig, animate = true) => {
    const applyUpdate = () => {
      setHomeLayout(nextLayout);
    };
    const doc = document as unknown as {
      startViewTransition?: (cb: () => void) => { finished?: Promise<unknown> };
    };
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (animate && !prefersReduced && typeof doc.startViewTransition === 'function') {
      document.documentElement.classList.add('jwh-vt-cards');
      try {
        const vt = doc.startViewTransition(() => {
          flushSync(applyUpdate);
        });
        void vt?.finished?.finally(() => {
          document.documentElement.classList.remove('jwh-vt-cards');
        });
      } catch {
        document.documentElement.classList.remove('jwh-vt-cards');
        applyUpdate();
      }
    } else {
      applyUpdate();
    }
    saveLocalHomeLayout(nextLayout);
    pendingCloudHomeLayoutRef.current = nextLayout;
    if (homeLayoutSaveTimerRef.current) {
      window.clearTimeout(homeLayoutSaveTimerRef.current);
    }
    homeLayoutSaveTimerRef.current = window.setTimeout(() => {
      homeLayoutSaveTimerRef.current = null;
      const pending = pendingCloudHomeLayoutRef.current;
      pendingCloudHomeLayoutRef.current = null;
      if (pending) void saveCloudHomeLayout(pending);
    }, 500);
  }, []);

  const requestIosGyroscopePermission = useCallback(async () => {
    const devOri = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof devOri?.requestPermission !== 'function') {
      setGyroState('active');
      return;
    }
    try {
      const res = await devOri.requestPermission();
      setGyroState(res === 'granted' ? 'active' : 'needs_permission');
    } catch {
      setGyroState('needs_permission');
    }
  }, []);

  useEffect(() => {
    if (!isJiggleMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsJiggleMode(false);
        setDraggedWidgetId(null);
        setDragOverWidgetId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isJiggleMode]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !homeLayout.spatialTiltEnabled ||
      isJiggleMode ||
      activeView !== 'home' ||
      gyroState === 'needs_permission' ||
      gyroState === 'unsupported'
    ) {
      gyroTargetRef.current = null;
      gyroBaselineRef.current = null;
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      gyroTargetRef.current = null;
      gyroBaselineRef.current = null;
      return;
    }

    const getScreenOrientationAngle = (): ScreenRightAngle => {
      const apiAngle = window.screen?.orientation?.angle;
      if (typeof apiAngle === 'number' && Number.isFinite(apiAngle)) {
        return normalizeScreenAngle(apiAngle);
      }
      const legacyAngle = (window as Window & { orientation?: number }).orientation;
      return normalizeScreenAngle(typeof legacyAngle === 'number' ? legacyAngle : 0);
    };

    const resetForOrientation = () => {
      gyroBaselineRef.current = null;
      gyroTargetRef.current = NEUTRAL_TILT_VECTOR;
    };

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null && event.gamma === null) return;
      const screenAngle = getScreenOrientationAngle();
      const safeBeta =
        typeof event.beta === 'number' && Number.isFinite(event.beta)
          ? event.beta
          : screenAngle === 90 || screenAngle === 270
            ? 35
            : 42;
      const safeGamma =
        typeof event.gamma === 'number' && Number.isFinite(event.gamma) ? event.gamma : 0;

      if (!gyroBaselineRef.current || gyroBaselineRef.current.angle !== screenAngle) {
        const { pitch } = remapGyroToScreen(safeBeta, safeGamma, screenAngle);
        const clampedPitch = Math.min(70, Math.max(15, pitch));
        gyroBaselineRef.current = { angle: screenAngle, pitch: clampedPitch };
      }

      gyroTargetRef.current = computeGyroTilt(
        event.beta,
        event.gamma,
        5.5,
        screenAngle,
        gyroBaselineRef.current.pitch
      );
      if (!gyroActiveMarkedRef.current) {
        gyroActiveMarkedRef.current = true;
        setGyroState('active');
      }
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    window.addEventListener('orientationchange', resetForOrientation, { passive: true });
    const screenOrientation = window.screen?.orientation;
    screenOrientation?.addEventListener?.('change', resetForOrientation);

    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('orientationchange', resetForOrientation);
      screenOrientation?.removeEventListener?.('change', resetForOrientation);
      gyroTargetRef.current = null;
      gyroBaselineRef.current = null;
    };
  }, [activeView, gyroState, homeLayout.spatialTiltEnabled, isJiggleMode]);

  const visibleHomeWidgetIds = useMemo(() => {
    const hiddenSet = new Set(homeLayout.hidden);
    return homeLayout.order.filter((id) => !hiddenSet.has(id));
  }, [homeLayout.hidden, homeLayout.order]);
  const [telegramDialogOpen, setTelegramDialogOpen] = useState(false);
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [portalLinkCopied, setPortalLinkCopied] = useState(false);
  const [shiftActionsMenuOpen, setShiftActionsMenuOpen] = useState(false);

  const rhythmWeekStrip = useMemo(() => {
    const list: Array<{
      isoDate: string;
      dow: string;
      dayNum: string;
      monthShort: string;
      code: ShiftCode;
      isToday: boolean;
      isSelected: boolean;
    }> = [];
    for (let offset = -1; offset <= 5; offset += 1) {
      const isoDate = addDaysIso(selectedDate, offset);
      const chip = formatDateChip(isoDate);
      list.push({
        isoDate,
        dow: chip.dow,
        dayNum: chip.dayNum,
        monthShort: chip.monthShort,
        code: resolveOwnerShiftForDate(dataset, isoDate).code,
        isToday: isoDate === jakartaNow.isoDate,
        isSelected: isoDate === selectedDate,
      });
    }
    return list;
  }, [dataset, jakartaNow.isoDate, selectedDate]);

  useEffect(() => {
    if (activeView !== 'shift' && shiftActionsMenuOpen) {
      setShiftActionsMenuOpen(false);
    }
  }, [activeView, shiftActionsMenuOpen]);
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

  const [calendarAgendas, setCalendarAgendas] = useState<ShiftCalendarAgenda[]>(() =>
    loadCachedAgendas()
  );
  const [agendasLoading, setAgendasLoading] = useState(false);

  const loadCalendarAgendas = useCallback(async () => {
    setAgendasLoading(true);
    try {
      const list = await fetchCalendarAgendas();
      setCalendarAgendas(list);
    } finally {
      setAgendasLoading(false);
    }
  }, []);

  const handleCreateAgenda = useCallback(
    async (input: {
      dateIso: string;
      title: string;
      category: AgendaCategory;
      note?: string;
      notifyTelegram?: boolean;
    }) => {
      const next = await createCalendarAgenda(input);
      setCalendarAgendas(next);
    },
    []
  );

  const handleDeleteAgenda = useCallback(async (id: string) => {
    const next = await deleteCalendarAgenda(id);
    setCalendarAgendas(next);
  }, []);

  // Defer secondary utility deck fetches briefly so Beranda initial paint stays snappy on mobile
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUptimeStatus();
      void loadHandoffItems();
      void loadQuickLinks();
      void loadCalendarAgendas();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadCalendarAgendas, loadHandoffItems, loadQuickLinks, loadUptimeStatus]);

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
        case 'toggle_jiggle_mode':
          navigateToView('home');
          setIsJiggleMode((prev) => !prev);
          break;
        case 'open_quick_transaction':
          openQuickTransaction(action.draftText || '');
          break;
        case 'open_tasbih':
          setTasbihOpen(true);
          break;
        case 'open_apple_shortcuts':
          setShortcutsDialogOpen(true);
          break;
      }
    },
    [
      dataset.people,
      handleCycleScheme,
      handleSendTelegramBriefing,
      handleToggleReminders,
      navigateToView,
      openQuickTransaction,
      toggleStealth,
    ]
  );

  useEffect(() => {
    if (!islandOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target as Node)) {
        setIslandOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIslandOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [islandOpen]);

  const isViewingToday = selectedDate === jakartaNow.isoDate;
  const todayQuranRecord = quranChecks[jakartaNow.isoDate] || {};
  const completedQuranTodayCount = QURAN_ROUTINES.filter((r) => Boolean(todayQuranRecord[r.id])).length;

  useEffect(() => {
    syncNativeLocalContext({
      todayShift: todayShiftInfo.code || '',
      tomorrowShift: todayStreakInfo.tomorrowShift || '',
      remindersEnabled,
      quranToday: {
        waqiah: Boolean(todayQuranRecord.waqiah),
        mulk: Boolean(todayQuranRecord.mulk),
        baqarah_last3: Boolean(todayQuranRecord.baqarah_last3),
      },
    });
  }, [
    remindersEnabled,
    todayQuranRecord.baqarah_last3,
    todayQuranRecord.mulk,
    todayQuranRecord.waqiah,
    todayShiftInfo.code,
    todayStreakInfo.tomorrowShift,
  ]);

  const realtimeSeqRef = useRef(0);
  type RealtimeFeedEventPayload = {
    seq?: number;
    category?: string;
    title?: string;
    body?: string;
    id?: string;
  };
  const handleRealtimeEventRef = useRef<(raw: string | Record<string, unknown>) => void>(() => {});
  handleRealtimeEventRef.current = (raw: string | Record<string, unknown>) => {
    let ev: RealtimeFeedEventPayload | null = null;
    if (typeof raw === 'string') {
      try {
        ev = JSON.parse(raw) as RealtimeFeedEventPayload;
      } catch {
        return;
      }
    } else if (raw && typeof raw === 'object') {
      ev = raw as RealtimeFeedEventPayload;
    }
    if (!ev) return;
    if (typeof ev.seq === 'number' && ev.seq > realtimeSeqRef.current) {
      realtimeSeqRef.current = ev.seq;
    }
    const cat = String(ev.category || '');
    if (cat === 'drop') void loadDropCount();
    else if (cat === 'handoff') void loadHandoffItems();
    else if (cat === 'finance' && financeConfig) refreshFinanceSummary(financeConfig);
    else if (cat === 'agenda') void loadCalendarAgendas();
    else if (cat === 'uptime') void loadUptimeStatus();
    else if (cat === 'security') void syncPrivacyLockFromCloud();
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onEv = (raw: string | Record<string, unknown>) => {
      handleRealtimeEventRef.current(raw);
    };
    window.__onDityaRealtimeEvent = onEv;

    // On web browsers (outside embedded APK Foreground Service), lightly poll when visible
    let webTimer: number | null = null;
    if (!isEmbeddedDashboardApk()) {
      const pollWebFeed = async () => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        try {
          const url = `/api/realtime-feed?since=${encodeURIComponent(String(realtimeSeqRef.current))}`;
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) return;
          const data = (await res.json()) as {
            lastSeq?: number;
            events?: Array<{
              seq?: number;
              id?: string;
              category?: string;
              title?: string;
              body?: string;
            }>;
          };
          const events = Array.isArray(data?.events) ? data.events : [];
          if (typeof data?.lastSeq === 'number' && data.lastSeq > realtimeSeqRef.current) {
            const firstRun = realtimeSeqRef.current === 0;
            realtimeSeqRef.current = data.lastSeq;
            if (!firstRun) {
              for (const ev of events) {
                handleRealtimeEventRef.current(ev);
                if (
                  remindersEnabled &&
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'granted' &&
                  ev.title
                ) {
                  void dispatchLocalNotification(
                    ev.title,
                    ev.body || '',
                    String(ev.id || `rt-${ev.seq || Date.now()}`)
                  );
                }
              }
            }
          }
        } catch {
          // Non-blocking fallback poll
        }
      };
      void pollWebFeed();
      webTimer = window.setInterval(() => {
        void pollWebFeed();
      }, 25_000);
    }

    return () => {
      if (window.__onDityaRealtimeEvent === onEv) {
        delete window.__onDityaRealtimeEvent;
      }
      if (webTimer !== null) window.clearInterval(webTimer);
    };
  }, [dispatchLocalNotification, remindersEnabled]);

  const nextUpcomingAgenda = useMemo(
    () => findNextUpcomingAgenda(calendarAgendas, jakartaNow.isoDate),
    [calendarAgendas, jakartaNow.isoDate]
  );

  const departWeatherSlot = useMemo(() => {
    const slots = commuteWeather?.slots || [];
    const found =
      slots.find((s) => /berangkat/i.test(s.label)) || slots[0] || null;
    if (!found) return null;
    return {
      tempC: found.tempC,
      rainProb: found.rainProb,
      condition: found.condition,
      needsRaincoat: found.needsRaincoat,
    };
  }, [commuteWeather?.slots]);

  const liveActivities = useMemo(
    () =>
      buildLiveActivities({
        commute: {
          shiftCode: todayShiftInfo.code,
          minuteOfDay: jakartaNow.minuteOfDay,
          departSlot: departWeatherSlot,
        },
        focusTimer,
        prayerCountdown: {
          nextLabel: prayerInfo.status.nextPrayer.label,
          nextTimeLabel: prayerInfo.status.nextPrayer.timeLabel,
          minutesUntilNext: prayerInfo.status.minutesUntilNext,
          isPreAdzanWindow: prayerInfo.status.isPreAdzanWindow,
          progressPercent: prayerInfo.status.progressPercent,
          locationLabel: prayerInfo.schedule.locationLabel,
        },
        uptimeMonitors: uptimeItems.map((u) => {
          const latencyMs = u.latest?.ms ?? u.avgMs ?? null;
          const status: 'online' | 'slow' | 'offline' = !u.latest
            ? 'online'
            : !u.latest.ok
              ? 'offline'
              : u.latest.ms >= 1400
                ? 'slow'
                : 'online';
          return {
            id: u.id,
            name: u.name,
            status,
            latencyMs,
          };
        }),
        unreadHandoffCount: handoffItems.filter((h) => h.status === 'unread').length,
        activeDropCount,
        upcomingAgenda: nextUpcomingAgenda,
        todayIso: jakartaNow.isoDate,
        financeGuardrail: safeToSpend
          ? {
              paceStatus: safeToSpend.paceStatus,
              dailyAllowance: safeToSpend.dailyAllowance,
              remainingToday: safeToSpend.remainingToday,
              todayExpense: safeToSpend.todayExpense,
              daysRemaining: safeToSpend.daysRemaining,
              isStealth,
            }
          : null,
      }),
    [
      activeDropCount,
      departWeatherSlot,
      focusTimer,
      handoffItems,
      isStealth,
      jakartaNow.isoDate,
      jakartaNow.minuteOfDay,
      nextUpcomingAgenda,
      prayerInfo,
      safeToSpend,
      todayShiftInfo.code,
      uptimeItems,
    ]
  );

  const isLockedActive = Boolean(isAppLocked && privacyLockConfig?.enabled);

  const activeDutyShiftToday: '1' | '2' | '3' =
    todayShiftInfo.code === '1' || todayShiftInfo.code === '2' || todayShiftInfo.code === '3'
      ? todayShiftInfo.code
      : activeWarehouseShiftAtMinute(jakartaNow.minuteOfDay);

  const todayColleagueSummary = useMemo(
    () => pickTodayShiftColleagues(dataset, jakartaNow.isoDate, activeDutyShiftToday),
    [activeDutyShiftToday, dataset, jakartaNow.isoDate]
  );

  const lockScreenWidgets = useMemo(
    () =>
      buildLockScreenWidgetsModel({
        timeLabel: jakartaNow.timeLabel,
        dateLongLabel: formatDateIdLong(jakartaNow.isoDate),
        skyLabel: skyAtmosphere.label,
        shiftCode: todayShiftInfo.code,
        shiftTitle: todayMeta.title,
        shiftHours: todayMeta.hours,
        nextUp,
        commuteWeather,
        weatherLoading,
        quranDoneCount: completedQuranTodayCount,
        quranTotalCount: QURAN_ROUTINES.length,
        quranStreakDays,
      }),
    [
      commuteWeather,
      completedQuranTodayCount,
      jakartaNow.isoDate,
      jakartaNow.timeLabel,
      nextUp,
      quranStreakDays,
      skyAtmosphere.label,
      todayMeta.hours,
      todayMeta.title,
      todayShiftInfo.code,
      weatherLoading,
    ]
  );

  const handleLiveActivityAction = useCallback(
    (target: LiveActivityCtaTarget) => {
      if (target === 'open_commute_maps') {
        const mapsUrl =
          'https://www.google.com/maps/dir/?api=1&origin=-6.6150747,108.2124651&destination=PT+Kaldu+Sari+Nabati+Majalengka&travelmode=driving';
        window.open(mapsUrl, '_blank', 'noopener,noreferrer');
      } else if (target === 'open_focus_timer') {
        setTapticFocusDialogOpen(true);
      } else if (target === 'open_quran') {
        navigateToView('quran');
      } else if (target === 'open_monitor') {
        setUtilityTab('uptime');
        navigateToView('home');
        window.setTimeout(() => {
          document.getElementById('utility-deck-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 90);
      } else if (target === 'open_handoff') {
        setUtilityTab('handoff');
        navigateToView('home');
        window.setTimeout(() => {
          document.getElementById('utility-deck-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 90);
      } else if (target === 'open_drop') {
        setDropDialogOpen(true);
      } else if (target === 'open_jadwal') {
        navigateToView('shift');
      } else if (target === 'open_finance') {
        navigateToView('finance');
      } else if (target === 'open_quick_transaction') {
        openQuickTransaction('');
      }
    },
    [navigateToView, openQuickTransaction]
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
        loadCalendarAgendas(),
        loadDropCount(),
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
    loadCalendarAgendas,
    loadDropCount,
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
        isJiggleMode ||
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
      isJiggleMode,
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

  const handleContinuityRemoteCommand = useCallback(
    (command: ContinuityRemoteAction): { ok: boolean; label: string } => {
      switch (command.action) {
        case 'navigate_tab':
          navigateToView(command.tab);
          return { ok: true, label: `Tab pindah ke ${command.tab}` };
        case 'toggle_stealth':
          toggleStealth();
          return { ok: true, label: 'Stealth Mode diubah' };
        case 'lock_screen':
          handleLockAppNow();
          return { ok: true, label: 'Layar dikunci' };
        case 'toggle_standby':
          setStandbyOpen((prev) => !prev);
          return { ok: true, label: 'Mode StandBy diubah' };
        case 'open_spotlight':
          setSpotlightOpen(true);
          return { ok: true, label: 'Spotlight dibuka' };
        case 'refresh_all':
          void handleRefreshAllData();
          return { ok: true, label: 'Menyegarkan data' };
        default:
          return { ok: false, label: 'Perintah tidak dikenali' };
      }
    },
    [handleLockAppNow, handleRefreshAllData, navigateToView, toggleStealth]
  );

  return (
    <>
      <LiveSkyAtmosphere atmosphere={skyAtmosphere} liteMode={perfMode === 'lite'} />

      {!isLockedActive ? (
        <>
          <a href="#main-content" className="skip-link">
            Lewati ke konten utama
          </a>

          <div
            className="dh-shell"
        onTouchStart={handleShellTouchStart}
        onTouchMove={handleShellTouchMove}
        onTouchEnd={handleShellTouchEnd}
        onTouchCancel={handleShellTouchCancel}
      >
        {/* Liquid Glass Element #1: Unified Dynamic Navbar (DH left · Live Clock Island center · Control Center right) */}
        <header
          ref={topbarRef}
          className="ios-topbar ios-topbar-unified"
          data-island-open={islandOpen ? 'true' : 'false'}
        >
          <div className="ios-topbar-unified-row">
            <div className="ios-nav-left">
              <button
                type="button"
                className="ios-nav-brand-btn"
                onClick={() => {
                  fireTaptic('tap');
                  setIslandOpen(false);
                  navigateToView('home');
                }}
                aria-label="Kembali ke Beranda Ditya Hub"
              >
                <span className="ios-monogram" aria-hidden="true">
                  DH
                </span>
                <span className="ios-nav-brand-label">Ditya Hub</span>
              </button>
            </div>

            <button
              type="button"
              className="ios-nav-island-pill"
              aria-expanded={islandOpen}
              aria-controls="navbar-dynamic-island"
              aria-label={`Dynamic Island pukul ${jakartaNow.timeLabel} WIB. ${islandOpen ? 'Tutup detail' : 'Lihat aktivitas live'}`}
              data-tone={
                liveActivities[0]?.tone === 'focus'
                  ? 'violet'
                  : liveActivities[0]?.tone || 'cobalt'
              }
              onClick={() => {
                fireTaptic('tap');
                setControlCenterOpen(false);
                setIslandOpen((prev) => !prev);
              }}
            >
              <span
                className="dh-island-dot"
                data-tone={
                  liveActivities[0]?.tone === 'focus'
                    ? 'violet'
                    : liveActivities[0]?.tone || 'cobalt'
                }
                aria-hidden="true"
              />
              <span className="ios-nav-clock tabular">{jakartaNow.timeLabel}</span>
              <span className="ios-nav-date">{formatDateIdShort(jakartaNow.isoDate)}</span>
            </button>

            <div className="ios-nav-right">
              <button
                type="button"
                onClick={() => {
                  fireTaptic('tap');
                  setIslandOpen(false);
                  setControlCenterOpen((prev) => !prev);
                }}
                aria-expanded={controlCenterOpen}
                aria-label="Buka Control Center Ditya Hub (Alt+C)"
                title="Control Center (Alt+C)"
                className="ios-round-btn ios-nav-cc-btn"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 6.5H16.5M3.5 13.5H16.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                  <circle cx="7" cy="6.5" r="2.2" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.7" />
                  <circle cx="13" cy="13.5" r="2.2" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              </button>
            </div>
          </div>

          <div
            id="navbar-dynamic-island"
            className="ios-nav-island-drawer"
            aria-hidden={!islandOpen}
          >
            <div className="ios-nav-island-drawer-inner">
              <DynamicIslandLiveActivity
                embedded
                expanded={islandOpen}
                onClose={() => setIslandOpen(false)}
                activities={liveActivities}
                onAction={handleLiveActivityAction}
                onTriggerTaptic={fireTaptic}
              />
            </div>
          </div>
        </header>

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
                  <div className="home-hero-top">
                    <div className="home-hero-copy">
                      <h1 id="home-heading" className="home-h1">
                        {greetingByMinute(jakartaNow.minuteOfDay)}
                      </h1>
                      <p className="home-subtitle">
                        Empat modul utama hari ini sudah siap. Ketuk salah satu modul untuk membuka detailnya.
                      </p>
                    </div>

                    <div
                      className="dh-home-control-dock"
                      role="toolbar"
                      aria-label="Kontrol tampilan beranda"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          fireTaptic('tap');
                          setSkyPickerOpen((prev) => !prev);
                        }}
                        aria-expanded={skyPickerOpen}
                        aria-controls="sky-atmosphere-picker"
                        className="dh-home-dock-btn dh-home-dock-sky"
                        data-open={skyPickerOpen ? 'true' : 'false'}
                      >
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                          <path
                            d="M6.2 14.5H14.5C16.2 14.5 17.5 13.2 17.5 11.6C17.5 10.1 16.4 8.9 14.9 8.7C14.3 6.2 12.1 4.5 9.5 4.5C6.5 4.5 4 6.9 4 9.9C2.9 10.3 2.2 11.3 2.2 12.4C2.2 13.6 3.2 14.5 4.5 14.5H6.2Z"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className="dh-home-dock-label">{skyAtmosphere.label}</span>
                        <span className="dh-sky-mode-tag">
                          {skyMode === 'auto' ? 'Auto' : skyMode === 'off' ? 'Off' : 'Manual'}
                        </span>
                        <svg
                          className="dh-home-dock-chevron"
                          data-open={skyPickerOpen ? 'true' : 'false'}
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 6L8 10L12 6"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>

                      <span className="dh-home-dock-divider" aria-hidden="true" />

                      <button
                        type="button"
                        onClick={() => {
                          fireTaptic('toggle');
                          setIsJiggleMode((prev) => !prev);
                        }}
                        aria-pressed={isJiggleMode}
                        className={`dh-home-dock-btn dh-home-dock-edit ${isJiggleMode ? 'is-active' : ''}`}
                      >
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                          <rect x="3" y="3" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                          <rect x="11" y="3" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                          <rect x="3" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                          <rect x="11" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                        </svg>
                        <span>{isJiggleMode ? 'Selesai' : 'Atur Beranda'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="ios-disclosure dh-sky-disclosure" hidden={!skyPickerOpen}>
                    <div
                      id="sky-atmosphere-picker"
                      role="group"
                      aria-label="Pilih atmosfer langit Ditya Hub"
                      className="dh-sky-picker dh-chip-rail"
                      data-no-tab-swipe="true"
                    >
                      {SKY_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() => {
                            fireTaptic('tap');
                            handleSelectSkyMode(opt.mode);
                          }}
                          aria-pressed={skyMode === opt.mode}
                          className="dh-pill-chip"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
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
                      aria-label={`Prakiraan Cuaca Pilangsari: ${commuteWeather.current.tempC}°C ${commuteWeather.current.condition}. Ketuk untuk melihat prakiraan 12 jam.`}
                    >
                      <div className="dh-weather-live-top">
                        <div className="dh-weather-now-left">
                          <WeatherIcon scene={commuteWeather.current.scene} size={42} animated />
                          <div>
                            <div className="dh-weather-now-title tabular">
                              Pilangsari Sekarang: {commuteWeather.current.tempC}°C • {commuteWeather.current.condition}
                            </div>
                            <div className="dh-weather-now-sub tabular">
                              Angin {commuteWeather.current.windKmh} km/j • Kelembapan {commuteWeather.current.humidity}% • Ketuk untuk Prakiraan 12 Jam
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
                        Memuat prakiraan cuaca rute Pilangsari menuju WH-A...
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="ios-disclosure" hidden={!isJiggleMode}>
                  <div className="ios-jiggle-toolbar" role="region" aria-label="Pengaturan Tata Letak Beranda">
                    <div className="ios-jiggle-toolbar-row">
                      <div className="ios-jiggle-toolbar-title">
                        <strong>Mode Atur Beranda iOS 27</strong>
                        <span>
                          Seret kartu, ketuk panah geser, atau ubah ukuran Ringkas / Lebar. Tersinkron otomatis ke Cloud.
                        </span>
                      </div>

                      <div className="ios-jiggle-toolbar-actions">
                        {homeLayout.hidden.length > 0 ? (
                          <button
                            type="button"
                            className="dh-btn"
                            aria-expanded={showHiddenWidgetsTray}
                            onClick={() => {
                              fireTaptic('tap');
                              setShowHiddenWidgetsTray((prev) => !prev);
                            }}
                          >
                            + Widget Tersembunyi ({homeLayout.hidden.length})
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className="dh-btn"
                          aria-pressed={homeLayout.spatialTiltEnabled}
                          onClick={() => {
                            fireTaptic('toggle');
                            commitHomeLayout(
                              {
                                ...homeLayout,
                                spatialTiltEnabled: !homeLayout.spatialTiltEnabled,
                              },
                              false
                            );
                          }}
                        >
                          Efek 3D: {homeLayout.spatialTiltEnabled ? 'Aktif' : 'Mati'}
                        </button>

                        {gyroState === 'needs_permission' ? (
                          <button
                            type="button"
                            className="dh-btn"
                            onClick={() => {
                              fireTaptic('tap');
                              void requestIosGyroscopePermission();
                            }}
                          >
                            Aktifkan Gyroscope HP
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className="dh-btn"
                          onClick={() => {
                            fireTaptic('toggle');
                            const reset = createDefaultHomeLayout();
                            commitHomeLayout(reset, true);
                            void resetCloudHomeLayout();
                            setShowHiddenWidgetsTray(false);
                          }}
                        >
                          Reset Default
                        </button>

                        <button
                          type="button"
                          className="dh-btn dh-btn-primary"
                          onClick={() => {
                            fireTaptic('success');
                            flushCloudHomeLayout();
                            setIsJiggleMode(false);
                            setShowHiddenWidgetsTray(false);
                          }}
                        >
                          Selesai
                        </button>
                      </div>
                    </div>

                    {homeLayout.hidden.length > 0 ? (
                      <div className="ios-disclosure" hidden={!showHiddenWidgetsTray}>
                        <div className="ios-jiggle-hidden-tray">
                          {homeLayout.hidden.map((hid) => (
                            <button
                              key={hid}
                              type="button"
                              className="dh-pill-chip"
                              onClick={() => {
                                fireTaptic('success');
                                commitHomeLayout(setHomeWidgetHidden(homeLayout, hid, false), true);
                              }}
                            >
                              + Tampilkan {HOME_WIDGET_CATALOG[hid].title}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div
                  className="ios-home-spatial-grid"
                  data-jiggle={isJiggleMode ? 'true' : 'false'}
                  aria-label="Grid Widget Beranda"
                >
                  {visibleHomeWidgetIds.map((widgetId, idx) => {
                    const size = homeLayout.sizes[widgetId] || HOME_WIDGET_CATALOG[widgetId].defaultSize;
                    let widgetNode: React.ReactNode = null;

                    if (widgetId === 'shift') {
                      widgetNode = (
                        <ShiftHeroWidget
                          todayIso={jakartaNow.isoDate}
                          ownerGroup={OWNER_GROUP}
                          totalPeopleCount={dataset.people.length}
                          todayCode={todayShiftInfo.code}
                          todayMeta={todayMeta}
                          tomorrowCode={todayStreakInfo.tomorrowShift}
                          tomorrowMeta={todayTomorrowMeta}
                          headline={buildOwnerHeadline(todayShiftInfo.code, todayStreakInfo.tomorrowShift)}
                          streakIndex={todayStreakInfo.streakIndex}
                          streakTotal={todayStreakInfo.streakTotal}
                          daysUntilNextOff={todayStreakInfo.daysUntilNextOff}
                          nextOffIso={todayStreakInfo.nextOffIso}
                          activeDutyShift={activeDutyShiftToday}
                          colleagues={todayColleagueSummary.colleagues}
                          totalColleagues={todayColleagueSummary.totalCount}
                          nextAgenda={nextUpcomingAgenda}
                          onOpenShiftView={() => navigateToView('shift', 'forward')}
                          onOpenShareDialog={() => setShareDialogOpen(true)}
                          onTriggerTaptic={fireTaptic}
                        />
                      );
                    } else if (widgetId === 'finance' || widgetId === 'quran' || widgetId === 'tools') {
                      widgetNode = (
                        <EcosystemSingleWidget
                          widgetId={widgetId}
                          size={size}
                          financeSummary={financeSummary}
                          hasFinanceConfig={Boolean(financeConfig)}
                          isStealth={isStealth}
                          safeToSpend={safeToSpend}
                          onOpenQuickTransaction={() => openQuickTransaction('')}
                          todayQuranRecord={todayQuranRecord}
                          quranStreakDays={quranStreakDays}
                          externalQuranUrl={externalQuranUrl}
                          uptimeItems={uptimeItems}
                          onOpenHubView={(view) => navigateToView(view, 'forward')}
                          onTriggerTaptic={fireTaptic}
                        />
                      );
                    } else {
                      widgetNode = (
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
                        />
                      );
                    }

                    return (
                      <SpatialTiltCard
                        key={widgetId}
                        widgetId={widgetId}
                        title={HOME_WIDGET_CATALOG[widgetId].title}
                        size={size}
                        index={idx}
                        totalVisible={visibleHomeWidgetIds.length}
                        jiggleMode={isJiggleMode}
                        tiltEnabled={homeLayout.spatialTiltEnabled}
                        gyroTargetRef={gyroTargetRef}
                        isDragged={draggedWidgetId === widgetId}
                        isDragOver={dragOverWidgetId === widgetId && draggedWidgetId !== widgetId}
                        onDragStart={(id) => {
                          setDraggedWidgetId(id);
                        }}
                        onDragOver={(id) => {
                          setDragOverWidgetId(id);
                        }}
                        onDragLeave={(id) => {
                          setDragOverWidgetId((prev) => (prev === id ? null : prev));
                        }}
                        onDrop={(targetId) => {
                          if (draggedWidgetId && draggedWidgetId !== targetId) {
                            fireTaptic('success');
                            commitHomeLayout(reorderHomeWidgets(homeLayout, draggedWidgetId, targetId), true);
                          }
                          setDraggedWidgetId(null);
                          setDragOverWidgetId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedWidgetId(null);
                          setDragOverWidgetId(null);
                        }}
                        onMoveStep={(id, delta) => {
                          commitHomeLayout(moveHomeWidgetByStep(homeLayout, id, delta), true);
                        }}
                        onToggleSize={(id) => {
                          commitHomeLayout(toggleHomeWidgetSize(homeLayout, id), true);
                        }}
                        onHideWidget={(id) => {
                          commitHomeLayout(setHomeWidgetHidden(homeLayout, id, true), true);
                        }}
                        onRequestJiggleMode={() => setIsJiggleMode(true)}
                        onTriggerTaptic={fireTaptic}
                      >
                        {widgetNode}
                      </SpatialTiltCard>
                    );
                  })}
                </div>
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

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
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
                      onClick={() => {
                        fireTaptic('tap');
                        setShareDialogOpen(true);
                      }}
                      className="dh-btn"
                    >
                      Bagikan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic('tap');
                        setShiftActionsMenuOpen((prev) => !prev);
                      }}
                      aria-expanded={shiftActionsMenuOpen}
                      className={`dh-btn ${shiftActionsMenuOpen ? 'dh-btn-primary' : ''}`}
                    >
                      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <circle cx="4.5" cy="10" r="1.6" fill="currentColor" />
                        <circle cx="10" cy="10" r="1.6" fill="currentColor" />
                        <circle cx="15.5" cy="10" r="1.6" fill="currentColor" />
                      </svg>
                      <span>{shiftActionsMenuOpen ? 'Tutup' : 'Menu'}</span>
                    </button>
                  </div>
                </div>

                <div className="ios-disclosure" hidden={!shiftActionsMenuOpen}>
                  <div className="ios-shift-action-tray" role="group" aria-label="Menu aksi jadwal kerja">
                    <button
                      type="button"
                      className="ios-shift-action-tile"
                      onClick={() => {
                        fireTaptic('tap');
                        setShiftActionsMenuOpen(false);
                        setOverlapDialogOpen(true);
                      }}
                    >
                      <span className="ios-shift-action-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                          <circle cx="7" cy="7.5" r="2.7" stroke="currentColor" strokeWidth="1.6" />
                          <circle cx="13.5" cy="7.5" r="2.4" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M2.8 15.8C3.5 13 5.2 11.8 7 11.8C8.8 11.8 10.5 13 11.2 15.8M11.6 12.2C13.5 11.9 15.8 12.8 16.8 15.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="ios-shift-action-label">Cek Libur Bareng</span>
                    </button>

                    <button
                      type="button"
                      className="ios-shift-action-tile"
                      onClick={() => {
                        fireTaptic('tap');
                        setShiftActionsMenuOpen(false);
                        setImportDialogOpen(true);
                      }}
                    >
                      <span className="ios-shift-action-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                          <path d="M10 13V4M10 4L6.5 7.5M10 4L13.5 7.5M3.5 13.5V15.2C3.5 16 4.2 16.7 5 16.7H15C15.8 16.7 16.5 16 16.5 15.2V13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="ios-shift-action-label">Unggah Excel Baru</span>
                    </button>

                    <a
                      href={PUBLIC_PORTAL_PATH}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ios-shift-action-tile"
                      onClick={() => setShiftActionsMenuOpen(false)}
                    >
                      <span className="ios-shift-action-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                          <path d="M11.5 4.2H15.8V8.5M15.8 4.2L9.4 10.6M8.2 5.4H5.6C4.7 5.4 4 6.1 4 7V14.4C4 15.3 4.7 16 5.6 16H13C13.9 16 14.6 15.3 14.6 14.4V11.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="ios-shift-action-label">Buka Portal /jadwal-wh</span>
                    </a>

                    <button
                      type="button"
                      className="ios-shift-action-tile"
                      onClick={() => {
                        fireTaptic('success');
                        const target = `${window.location.origin}${PUBLIC_PORTAL_PATH}`;
                        void navigator.clipboard?.writeText(target).catch(() => {});
                        setPortalLinkCopied(true);
                        window.setTimeout(() => setPortalLinkCopied(false), 2000);
                      }}
                    >
                      <span className="ios-shift-action-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                          <rect x="6.5" y="6.5" width="9" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M13.5 6.5V5.2C13.5 4.3 12.8 3.6 11.9 3.6H6.1C5.2 3.6 4.5 4.3 4.5 5.2V12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="ios-shift-action-label">
                        {portalLinkCopied ? 'Link WH Disalin' : 'Salin Link Portal WH'}
                      </span>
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

                {shiftSubTab === 'my_rhythm' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div className="ios-rhythm-week-card stagger-in" style={{ '--i': 3 } as React.CSSProperties}>
                      <div className="ios-rhythm-week-head">
                        <div>
                          <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                            Ritme 7 Hari Anda
                          </strong>
                          <span style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                            Ketuk hari untuk pindah jadwal; kalender bulanan penuh ada di tab Personel Gudang.
                          </span>
                        </div>
                        <div style={{ display: 'inline-flex', gap: '0.35rem', flexShrink: 0 }}>
                          <button
                            type="button"
                            className="dh-btn"
                            style={{ minBlockSize: '36px', minInlineSize: '36px', paddingInline: '0.45rem' }}
                            aria-label="Geser mundur 7 hari"
                            onClick={() => {
                              fireTaptic('tap');
                              handleSelectDate(addDaysIso(selectedDate, -7));
                            }}
                          >
                            &lt;
                          </button>
                          <button
                            type="button"
                            className="dh-btn"
                            style={{ minBlockSize: '36px', minInlineSize: '36px', paddingInline: '0.45rem' }}
                            aria-label="Geser maju 7 hari"
                            onClick={() => {
                              fireTaptic('tap');
                              handleSelectDate(addDaysIso(selectedDate, 7));
                            }}
                          >
                            &gt;
                          </button>
                        </div>
                      </div>

                      <div className="ios-rhythm-week-strip" role="group" aria-label="Pilih tanggal 7 hari" data-no-tab-swipe="true">
                        {rhythmWeekStrip.map((slot) => {
                          const slotMeta = getShiftMeta(slot.code);
                          const badgeTone =
                            slot.code === '1'
                              ? 'badge-cobalt'
                              : slot.code === '2'
                              ? 'badge-indigo'
                              : slot.code === '3'
                              ? 'badge-violet'
                              : slot.code === 'OFF'
                              ? 'badge-emerald'
                              : slot.code === 'MID' || slot.code === 'BACKUP'
                              ? 'badge-amber'
                              : 'badge-neutral';
                          return (
                            <button
                              key={slot.isoDate}
                              type="button"
                              aria-pressed={slot.isSelected}
                              className="ios-rhythm-day-pill"
                              onClick={() => {
                                fireTaptic('tap');
                                handleSelectDate(slot.isoDate);
                              }}
                            >
                              <span className="ios-rhythm-day-dow">{slot.dow}</span>
                              <span className="ios-rhythm-day-num tabular">{slot.dayNum}</span>
                              <span className={`dh-shift-mini ${badgeTone}`} style={{ fontSize: '0.68rem', padding: '0.1rem 0.42rem' }}>
                                {slotMeta.shortLabel || '-'}
                              </span>
                              {slot.isToday ? <span className="ios-rhythm-today-dot" aria-label="Hari ini" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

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

                    <ProductivityChecklistCard
                      store={productivityStore}
                      selectedDate={selectedDate}
                      selectedDateLabel={(() => {
                        const chip = formatDateChip(selectedDate);
                        return `${chip.dow}, ${chip.dayNum} ${chip.monthShort}`;
                      })()}
                      todayIso={jakartaNow.isoDate}
                      onToggleHabit={handleToggleProductivityHabit}
                      onAddCustomHabit={handleAddCustomProductivityHabit}
                      onRemoveCustomHabit={handleRemoveCustomProductivityHabit}
                      onTriggerTaptic={fireTaptic}
                    />
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <IosShiftMonthCalendar
                      dataset={dataset}
                      todayIso={jakartaNow.isoDate}
                      selectedDate={selectedDate}
                      agendas={calendarAgendas}
                      agendasLoading={agendasLoading}
                      onSelectDate={handleSelectDate}
                      onCreateAgenda={handleCreateAgenda}
                      onDeleteAgenda={handleDeleteAgenda}
                      chipScrollerRef={chipScrollerRef}
                      dateInputId={dateInputId}
                      onTriggerTaptic={fireTaptic}
                    />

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
                          { id: 'MID_BACKUP', label: `Non-Shift & MID`, count: shiftCountsOnDate.MID_BACKUP },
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

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic('tap');
                        openQuickTransaction('');
                      }}
                      className="dh-btn dh-btn-primary"
                    >
                      + Catat Cepat
                    </button>
                    <a
                      href={LAR_FINANCE_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn"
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
                      : 'Pantau sisa saldo, jatah aman harian, dan catat transaksi cepat langsung ke Lar Finance.'}
                  </p>
                </div>

                <div className="dh-card">
                  {!financeConfig || financeNeedsLogin ? (
                    <div className="dh-state-box">
                      <div className="dh-obsidian-tags" style={{ marginBottom: '0.65rem' }}>
                        <span className="dh-obsidian-tag">
                          {financeConfig ? 'Server Supabase Siap' : 'Supabase Sync'}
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
                      <div className="dh-finance-grid dh-finance-grid-3">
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
                        <div className="dh-stat-cell">
                          <div className="dh-stat-label">Pemasukan Hari Ini</div>
                          <div className="dh-stat-val tabular">
                            {formatRupiah(financeSummary.todayIncome ?? 0, isStealth)}
                          </div>
                        </div>
                      </div>

                      {safeToSpend ? (
                        <div className="dh-sts-card" data-pace={safeToSpend.paceStatus}>
                          <div className="dh-sts-head">
                            <div>
                              <div className="dh-stat-label">Jatah Aman Harian (Safe-to-Spend)</div>
                              <div className="dh-sts-val tabular" data-pace={safeToSpend.paceStatus}>
                                {safeToSpend.remainingToday < 0
                                  ? `Lebih ${formatRupiah(Math.abs(safeToSpend.remainingToday), isStealth)}`
                                  : formatRupiah(safeToSpend.remainingToday, isStealth)}
                              </div>
                            </div>
                            <span
                              className={`badge ${
                                safeToSpend.paceStatus === 'over'
                                  ? 'badge-danger'
                                  : safeToSpend.paceStatus === 'caution'
                                  ? 'badge-amber'
                                  : 'badge-emerald'
                              }`}
                            >
                              {safeToSpend.paceStatus === 'over'
                                ? 'Melewati Jatah'
                                : safeToSpend.paceStatus === 'caution'
                                ? 'Waspada'
                                : 'Aman'}
                            </span>
                          </div>

                          <div className="dh-sts-bar-track" role="progressbar" aria-valuenow={safeToSpend.usedPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Pemakaian jatah aman harian">
                            <div
                              className="dh-sts-bar-fill"
                              data-pace={safeToSpend.paceStatus}
                              style={{ transform: `scaleX(${Math.max(0.02, safeToSpend.usedPercent / 100)})` }}
                            />
                          </div>

                          <div className="dh-sts-meta tabular">
                            <span>
                              Batas: <strong>{formatRupiah(safeToSpend.dailyAllowance, isStealth)}</strong>/hari
                            </span>
                            <span>
                              H-{safeToSpend.daysRemaining} menuju gajian ({formatDateIdShort(safeToSpend.nextPaydayIso)})
                            </span>
                            {safeToSpend.config.protectedReserve > 0 ? (
                              <span>
                                Dana aman dikunci: {formatRupiah(safeToSpend.config.protectedReserve, isStealth)}
                              </span>
                            ) : null}
                            {safeToSpend.lockedBillsAmount > 0 ? (
                              <span>
                                Tagihan diamankan: {formatRupiah(safeToSpend.lockedBillsAmount, isStealth)}
                              </span>
                            ) : null}
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="dh-btn"
                              onClick={() => {
                                fireTaptic('tap');
                                setStsPaydayInput(String(safeToSpendConfig.paydayDay));
                                setStsReserveInput(String(safeToSpendConfig.protectedReserve));
                                setStsCapInput(String(safeToSpendConfig.monthlyBudgetCap));
                                setStsAutoLockBills(safeToSpendConfig.autoLockBills !== false);
                                setStsEditorOpen((prev) => !prev);
                              }}
                            >
                              {stsEditorOpen ? 'Tutup Pengaturan' : 'Atur Gajian & Dana Aman'}
                            </button>
                            {stsNotice ? (
                              <span className="dh-person-sub" role="status" style={{ color: 'var(--emerald-tint-text)', fontWeight: 650 }}>
                                {stsNotice}
                              </span>
                            ) : null}
                          </div>

                          {stsEditorOpen ? (
                            <form className="dh-sts-editor" onSubmit={(e) => void handleSaveSafeToSpendConfig(e)}>
                              <div className="dh-sts-editor-grid">
                                <label className="dh-quick-tx-field">
                                  <span className="dh-stat-label">Tanggal Gajian (1-31)</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={31}
                                    inputMode="numeric"
                                    value={stsPaydayInput}
                                    onChange={(e) => setStsPaydayInput(e.target.value)}
                                    className="dh-input dh-quick-tx-input tabular"
                                  />
                                </label>
                                <label className="dh-quick-tx-field">
                                  <span className="dh-stat-label">Dana Aman / Tabungan (Rp)</span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={stsReserveInput}
                                    onChange={(e) => setStsReserveInput(e.target.value.replace(/[^\d]/g, ''))}
                                    placeholder="0"
                                    className="dh-input dh-quick-tx-input tabular"
                                  />
                                </label>
                                <label className="dh-quick-tx-field">
                                  <span className="dh-stat-label">Target Belanja Siklus (0 = auto)</span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={stsCapInput}
                                    onChange={(e) => setStsCapInput(e.target.value.replace(/[^\d]/g, ''))}
                                    placeholder="0"
                                    className="dh-input dh-quick-tx-input tabular"
                                  />
                                </label>
                              </div>
                              <label className="dh-sts-toggle-row">
                                <input
                                  type="checkbox"
                                  className="dh-checkbox"
                                  checked={stsAutoLockBills}
                                  onChange={(e) => setStsAutoLockBills(e.target.checked)}
                                />
                                <span>
                                  Kunci otomatis nominal tagihan rutin belum lunas dari jatah aman
                                </span>
                              </label>
                              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <button type="submit" disabled={stsSaving} className="dh-btn dh-btn-primary">
                                  {stsSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                                </button>
                                <button type="button" className="dh-btn" onClick={() => setStsEditorOpen(false)}>
                                  Batal
                                </button>
                              </div>
                            </form>
                          ) : null}
                        </div>
                      ) : null}

                      {(financeSummary.subscriptions || []).length > 0 ? (
                        <div className="dh-bills-box" aria-label="Tagihan Rutin Bulan Ini">
                          <div className="dh-sts-head">
                            <div>
                              <div style={{ fontSize: '0.9rem', fontWeight: 740 }}>
                                Tagihan Rutin Bulan Ini ({(financeSummary.subscriptions || []).length})
                              </div>
                              <div className="dh-person-sub tabular">
                                Belum lunas: {formatRupiah(financeSummary.unpaidBillsTotal ?? 0, isStealth)}
                              </div>
                            </div>
                            <span
                              className={`badge ${
                                (financeSummary.unpaidBillsTotal ?? 0) > 0 ? 'badge-amber' : 'badge-emerald'
                              }`}
                            >
                              {(financeSummary.unpaidBillsTotal ?? 0) > 0 ? 'Dipantau' : 'Semua Lunas'}
                            </span>
                          </div>

                          {billPayNotice ? (
                            <div className="dh-person-sub" role="status" style={{ fontWeight: 650 }}>
                              {billPayNotice}
                            </div>
                          ) : null}

                          <div className="dh-bills-list">
                            {(financeSummary.subscriptions || []).map((sub) => {
                              const badgeClass =
                                sub.dueStatus === 'paid'
                                  ? 'badge-emerald'
                                  : sub.dueStatus === 'overdue'
                                  ? 'badge-danger'
                                  : sub.dueStatus === 'due_today' || sub.dueStatus === 'due_soon'
                                  ? 'badge-amber'
                                  : '';
                              const badgeLabel =
                                sub.dueStatus === 'paid'
                                  ? 'Lunas'
                                  : sub.dueStatus === 'overdue'
                                  ? `Telat ${Math.abs(sub.daysUntilDue)} hari`
                                  : sub.dueStatus === 'due_today'
                                  ? 'Hari ini'
                                  : sub.dueStatus === 'due_soon'
                                  ? `H-${sub.daysUntilDue}`
                                  : `Tgl ${sub.dueDate}`;
                              const isPaying = payingBillId === String(sub.id);
                              return (
                                <div key={String(sub.id)} className="dh-bill-row">
                                  <div className="dh-bill-main">
                                    <div className="dh-bill-name">{sub.name}</div>
                                    <div className="dh-person-sub">
                                      {sub.categoryName} • {sub.paymentMethod} • Jatuh tempo tgl {sub.dueDate}
                                    </div>
                                  </div>
                                  <div className="dh-bill-right">
                                    <span className="dh-bill-amount tabular">
                                      {formatRupiah(sub.amount, isStealth)}
                                    </span>
                                    <span className={`badge ${badgeClass}`}>{badgeLabel}</span>
                                    {!sub.isPaid ? (
                                      <button
                                        type="button"
                                        className="dh-btn dh-btn-primary dh-bill-pay-btn"
                                        disabled={payingBillId !== null}
                                        onClick={() => void handlePaySubscription(sub)}
                                      >
                                        {isPaying ? 'Mencatat...' : 'Bayar'}
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      <div className="dh-today-tx-box">
                        <div className="dh-sts-head">
                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 740 }}>
                              Transaksi Hari Ini ({(financeSummary.todayTransactions || []).length})
                            </div>
                            <div className="dh-person-sub">
                              Catatan terbaru langsung tersinkron dengan Telegram @DityaHub_Bot.
                            </div>
                          </div>
                          <button
                            type="button"
                            className="dh-btn"
                            onClick={() => {
                              fireTaptic('tap');
                              openQuickTransaction('');
                            }}
                          >
                            + Tambah
                          </button>
                        </div>

                        {(financeSummary.todayTransactions || []).length === 0 ? (
                          <div className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', alignItems: 'flex-start' }}>
                            <p className="dh-person-sub" style={{ margin: 0 }}>
                              Belum ada transaksi tercatat hari ini.
                            </p>
                            <button
                              type="button"
                              className="dh-btn dh-btn-primary"
                              onClick={() => {
                                fireTaptic('tap');
                                openQuickTransaction('');
                              }}
                            >
                              Catat Transaksi Hari Ini
                            </button>
                          </div>
                        ) : (
                          <div className="dh-today-tx-list">
                            {[...(financeSummary.todayTransactions || [])].reverse().map((tx) => (
                              <div key={tx.id} className="dh-today-tx-row">
                                <div style={{ minInlineSize: 0 }}>
                                  <div className="dh-today-tx-desc">
                                    {tx.description || tx.category}
                                  </div>
                                  <div className="dh-person-sub tabular">
                                    {[tx.category, tx.wallet, tx.timeWib].filter(Boolean).join(' · ')}
                                  </div>
                                </div>
                                <span className="dh-today-tx-amt tabular" data-type={tx.type}>
                                  {tx.type === 'income' ? '+' : '-'}
                                  {formatRupiah(tx.amount, isStealth)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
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
                      onClick={() => setEditingQuranUrl((v) => !v)}
                      className="dh-btn"
                    >
                      {editingQuranUrl ? 'Tutup URL' : 'Atur URL'}
                    </button>
                    <a
                      href={externalQuranUrl || DEFAULT_QURAN_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn dh-btn-primary"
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

                <div
                  className="dh-card dh-prayer-card stagger-in"
                  style={{ '--i': 2 } as React.CSSProperties}
                >
                  <div className="dh-prayer-head">
                    <div>
                      <div className="dh-prayer-eyebrow">JADWAL SHOLAT · KEMENAG RI</div>
                      <h2 className="dh-prayer-title">{prayerInfo.schedule.locationLabel}</h2>
                      <div className="dh-prayer-countdown tabular">
                        Menuju {prayerInfo.status.nextPrayer.label}
                        {prayerInfo.status.isTomorrowNext ? ' (besok)' : ''} •{' '}
                        {prayerInfo.status.nextPrayer.timeLabel} WIB ({formatDurationId(prayerInfo.status.minutesUntilNext)} lagi)
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dh-btn"
                      onClick={() => {
                        fireTaptic('tap');
                        setTasbihOpen(true);
                      }}
                    >
                      Tasbih Haptic
                    </button>
                  </div>

                  <div className="dh-prayer-grid" role="list" aria-label="Jadwal sholat 5 waktu Majalengka">
                    {prayerInfo.schedule.prayers.map((slot) => {
                      const isNext =
                        !prayerInfo.status.isTomorrowNext &&
                        prayerInfo.status.nextPrayer.key === slot.key;
                      return (
                        <div
                          key={slot.key}
                          role="listitem"
                          className="dh-prayer-slot"
                          data-next={isNext ? 'true' : 'false'}
                        >
                          <span className="dh-prayer-slot-label">{slot.label}</span>
                          <span className="dh-prayer-slot-time tabular">{slot.timeLabel}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dh-prayer-subline tabular">
                    Imsak {prayerInfo.schedule.imsakLabel} WIB • Syuruq {prayerInfo.schedule.syuruqLabel} WIB • Hitungan astronomis offline
                  </div>
                </div>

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
                      className="dh-btn"
                      onClick={() => {
                        fireTaptic('tap');
                        setShortcutsDialogOpen(true);
                      }}
                    >
                      Siri &amp; Back Tap
                    </button>
                    <a
                      href={DITYA_TOOLS_WEB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-btn dh-btn-primary"
                    >
                      Buka Web Ditya Tools Penuh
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
                    <a
                      key={tool.id}
                      href={tool.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dh-tool-card"
                    >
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
                      <span
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: 'var(--cobalt-tint-text)',
                        }}
                      >
                        Jalankan Tool
                      </span>
                    </a>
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
      <nav className="ios-dock" aria-label="Navigasi ruang utama">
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

      {/* Modals (lazy-loaded on demand for lean initial bundle) */}
      <Suspense fallback={null}>
        {importDialogOpen ? (
          <ScheduleImportDialog
            open={importDialogOpen}
            onClose={() => setImportDialogOpen(false)}
            currentLabel={dataset.label}
            activeDataset={dataset}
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
        ) : null}

        {financeDialogOpen ? (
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
        ) : null}

        {activeReaderRoutine ? (
          <QuranQuickReaderDialog
            routine={activeReaderRoutine}
            externalQuranUrl={externalQuranUrl}
            isCheckedToday={Boolean(todayQuranRecord[activeReaderRoutine.id])}
            onToggleCheckedToday={() => {
              if (activeReaderRoutine) toggleQuranRoutine(activeReaderRoutine.id, jakartaNow.isoDate);
            }}
            onClose={() => setActiveReaderRoutine(null)}
          />
        ) : null}

        {shareDialogOpen ? (
          <ScheduleShareDialog
            open={shareDialogOpen}
            onClose={() => setShareDialogOpen(false)}
            dataset={dataset}
            startDate={selectedDate}
          />
        ) : null}

        {overlapDialogOpen ? (
          <ShiftOverlapDialog
            open={overlapDialogOpen}
            onClose={() => setOverlapDialogOpen(false)}
            dataset={dataset}
            todayIso={jakartaNow.isoDate}
          />
        ) : null}

        {weatherDialogOpen ? (
          <WeatherRadarDialog
            open={weatherDialogOpen}
            onClose={() => setWeatherDialogOpen(false)}
            weather={commuteWeather}
            shiftTitle={todayMeta.title}
            loading={weatherLoading}
            onRefresh={() => void loadWeatherSummary(true)}
          />
        ) : null}

        {spotlightOpen ? (
          <SpotlightDialog
            open={spotlightOpen}
            onClose={() => setSpotlightOpen(false)}
            context={spotlightContext}
            onExecuteAction={handleExecuteSpotlightAction}
          />
        ) : null}

        {dropDialogOpen ? (
          <DityaDropDialog
            open={dropDialogOpen}
            activeView={activeView}
            isStealth={isStealth}
            onRemoteCommand={handleContinuityRemoteCommand}
            onTriggerTaptic={fireTaptic}
            onClose={() => {
              setDropDialogOpen(false);
              void loadDropCount();
            }}
          />
        ) : null}

        {tapticFocusDialogOpen ? (
          <TapticFocusDialog
            open={tapticFocusDialogOpen}
            onClose={() => setTapticFocusDialogOpen(false)}
            tapticMode={tapticMode}
            onChangeTapticMode={handleChangeTapticMode}
            focusTimer={focusTimer}
            onSelectFocusPreset={handleSelectFocusPreset}
            onSelectFocusLabel={handleSelectFocusLabel}
            onToggleFocusRunning={handleToggleFocusRunning}
            onResetFocusTimer={handleResetFocusTimer}
            onTriggerTaptic={fireTaptic}
          />
        ) : null}

        {telegramDialogOpen ? (
          <TelegramBotDialog
            open={telegramDialogOpen}
            onClose={() => setTelegramDialogOpen(false)}
            onSendBriefing={handleSendTelegramBriefing}
            briefingSending={telegramSending}
            briefingNotice={telegramNotice}
          />
        ) : null}

        {standbyOpen ? (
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
            prayerStatus={prayerInfo.status}
          />
        ) : null}

        {privacyLockDialogOpen ? (
          <PrivacyLockDialog
            open={privacyLockDialogOpen}
            onClose={() => setPrivacyLockDialogOpen(false)}
            config={privacyLockConfig}
            onSaveConfig={handleSavePrivacyConfig}
            onLockNow={handleLockAppNow}
            onTriggerTaptic={fireTaptic}
          />
        ) : null}
        {quickTxOpen ? (
          <QuickTransactionDialog
            open={quickTxOpen}
            onClose={() => setQuickTxOpen(false)}
            initialDraftText={quickTxDraft}
            financeConfig={financeConfig}
            financeSummary={financeSummary}
            safeToSpend={safeToSpend}
            isStealth={isStealth}
            todayIso={jakartaNow.isoDate}
            jakartaTimeLabel={jakartaNow.timeLabel}
            onOpenConnectFinance={() => setFinanceDialogOpen(true)}
            onTransactionSaved={async () => {
              await refreshFinanceSummary(financeConfig);
            }}
            onTriggerTaptic={fireTaptic}
          />
        ) : null}
        {tasbihOpen ? (
          <TasbihHapticDialog
            open={tasbihOpen}
            onClose={() => setTasbihOpen(false)}
            todayIso={jakartaNow.isoDate}
            onTriggerTaptic={fireTaptic}
          />
        ) : null}
        {shortcutsDialogOpen ? (
          <AppleShortcutsDialog
            open={shortcutsDialogOpen}
            onClose={() => setShortcutsDialogOpen(false)}
            onTriggerTaptic={fireTaptic}
            financeConfig={financeConfig}
            defaultEmail={financeSummary?.userEmail || ''}
          />
        ) : null}
      </Suspense>

      <ControlCenterDrawer
        open={controlCenterOpen}
        onClose={() => setControlCenterOpen(false)}
        isStealth={isStealth}
        onToggleStealth={toggleStealth}
        schemePref={schemePref}
        schemeLabel={cycleSchemeLabel}
        onCycleScheme={handleCycleScheme}
        tapticMode={tapticMode}
        onCycleTaptic={() => {
          const next =
            tapticMode === 'all' ? 'haptic_only' : tapticMode === 'haptic_only' ? 'off' : 'all';
          handleChangeTapticMode(next);
        }}
        privacyLockEnabled={Boolean(privacyLockConfig?.enabled)}
        onLockOrOpenPrivacy={() => {
          if (privacyLockConfig?.enabled) handleLockAppNow();
          else setPrivacyLockDialogOpen(true);
        }}
        onOpenStandby={() => setStandbyOpen(true)}
        onOpenDrop={() => setDropDialogOpen(true)}
        onOpenSpotlight={() => setSpotlightOpen(true)}
        onOpenFocusTimer={() => setTapticFocusDialogOpen(true)}
        onOpenPrivacySettings={() => setPrivacyLockDialogOpen(true)}
        onOpenTelegramBot={() => setTelegramDialogOpen(true)}
        onOpenQuickTransaction={() => openQuickTransaction('')}
        shiftTitle={todayMeta.title}
        shiftHours={todayMeta.hours}
        weatherSummary={
          commuteWeather
            ? `${Math.round(commuteWeather.current.tempC)}°C ${commuteWeather.current.condition}`
            : 'Cuaca Pilangsari'
        }
        onTriggerTaptic={fireTaptic}
        perfMode={perfMode}
        onChangePerfMode={handleChangePerfMode}
      />

      <PersonDetailDialog
        person={selectedPerson}
        dataset={dataset}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onClose={() => setSelectedPerson(null)}
      />
        </>
      ) : privacyLockConfig ? (
        <PrivacyLockScreen
          config={privacyLockConfig}
          widgets={lockScreenWidgets}
          onUnlocked={() => {
            sessionUnlockedRef.current = true;
            unlockedAtMsRef.current = Date.now();
            setIsAppLocked(false);
          }}
          onPasskeysUpdated={(nextPasskeys) => {
            setPrivacyLockConfig((prev) => {
              if (!prev) return prev;
              const updated = { ...prev, passkeys: nextPasskeys };
              savePrivacyLockConfig(updated);
              return updated;
            });
          }}
          onTriggerTaptic={fireTaptic}
        />
      ) : null}
    </>
  );
};

export default App;

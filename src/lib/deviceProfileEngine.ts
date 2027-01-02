export type PerfModePref = 'auto' | 'lite' | 'full';
export type EffectivePerfMode = 'lite' | 'full';
export type KeepAwakeMode = 'charging' | 'always' | 'off';

export const PERF_MODE_STORAGE_KEY = 'ditya-perf-mode-v1';
export const KEEP_AWAKE_STORAGE_KEY = 'ditya-keep-awake-v1';

export interface NativeServiceStatus {
  running: boolean;
  lastPollMs: number;
  keepAwakeMode: KeepAwakeMode;
  batteryOptIgnored: boolean;
  versionName: string;
}

export interface DityaNativeBridge {
  permission?: () => string;
  request?: () => void;
  show?: (title: string, body: string, tag: string, targetPath?: string) => void;
  checkUpdate?: () => void;
  getDeviceModel?: () => string;
  getKeepAwakeMode?: () => string;
  setKeepAwakeMode?: (mode: string) => void;
  setKeepScreenOn?: (active: boolean) => void;
  isBatteryOptIgnored?: () => boolean;
  requestIgnoreBatteryOpt?: () => void;
  getServiceStatus?: () => string;
  syncLocalContext?: (json: string) => void;
}

declare global {
  interface Window {
    DityaNative?: DityaNativeBridge;
    __onDityaRealtimeEvent?: (eventJson: string | Record<string, unknown>) => void;
  }
}

export interface HardwareProbeInput {
  userAgent?: string;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  hasNativeBridge?: boolean;
}

export function detectHardwareLiteDefault(probe?: HardwareProbeInput): boolean {
  const ua =
    probe?.userAgent !== undefined
      ? probe.userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent || ''
        : '';
  const mem =
    probe?.deviceMemory !== undefined
      ? probe.deviceMemory
      : typeof navigator !== 'undefined'
        ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0)
        : 0;
  const cores =
    probe?.hardwareConcurrency !== undefined
      ? probe.hardwareConcurrency
      : typeof navigator !== 'undefined'
        ? Number(navigator.hardwareConcurrency || 0)
        : 0;
  const hasNative =
    probe?.hasNativeBridge !== undefined
      ? probe.hasNativeBridge
      : typeof window !== 'undefined' && Boolean(window.DityaNative);

  if (hasNative) return true;
  if (/SM-J260|J2\s*Core|Android\s+[5678]\.|Android.*;\s*Go\b/i.test(ua)) return true;
  if (mem > 0 && mem <= 2) return true;
  if (/Android/i.test(ua) && cores > 0 && cores <= 4) return true;
  return false;
}

export function resolveEffectivePerfMode(
  pref: PerfModePref,
  probe?: HardwareProbeInput
): EffectivePerfMode {
  if (pref === 'lite') return 'lite';
  if (pref === 'full') return 'full';
  return detectHardwareLiteDefault(probe) ? 'lite' : 'full';
}

export function loadPerfModePref(): PerfModePref {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = window.localStorage.getItem(PERF_MODE_STORAGE_KEY);
    if (saved === 'lite' || saved === 'full' || saved === 'auto') return saved;
  } catch {
    // Ignore storage access failure
  }
  return 'auto';
}

export function savePerfModePref(pref: PerfModePref): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERF_MODE_STORAGE_KEY, pref);
  } catch {
    // Ignore storage access failure
  }
}

export function applyPerfModeToDom(mode: EffectivePerfMode): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.setAttribute('data-perf', mode);
}

export function isLitePerfActive(): boolean {
  if (typeof document === 'undefined' || !document.documentElement) return false;
  return document.documentElement.getAttribute('data-perf') === 'lite';
}

export function isEmbeddedDashboardApk(): boolean {
  return typeof window !== 'undefined' && Boolean(window.DityaNative);
}

export function getNativeDeviceModel(): string {
  if (typeof window === 'undefined') return 'Web Browser';
  try {
    const model = window.DityaNative?.getDeviceModel?.();
    if (model && model.trim()) return model.trim();
  } catch {
    // Fallback below
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/SM-J260|J2\s*Core/i.test(ua)) return 'Samsung Galaxy J2 Core';
  return isEmbeddedDashboardApk() ? 'Android Dashboard' : 'Web Browser';
}

export function getKeepAwakeMode(): KeepAwakeMode {
  if (typeof window === 'undefined') return 'charging';
  try {
    const nativeMode = window.DityaNative?.getKeepAwakeMode?.();
    if (nativeMode === 'charging' || nativeMode === 'always' || nativeMode === 'off') {
      return nativeMode;
    }
  } catch {
    // Ignore bridge error
  }
  try {
    const saved = window.localStorage.getItem(KEEP_AWAKE_STORAGE_KEY);
    if (saved === 'charging' || saved === 'always' || saved === 'off') return saved;
  } catch {
    // Ignore storage error
  }
  return 'charging';
}

export function setKeepAwakeMode(mode: KeepAwakeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEEP_AWAKE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage error
  }
  try {
    window.DityaNative?.setKeepAwakeMode?.(mode);
  } catch {
    // Ignore bridge error
  }
}

export function setTemporaryKeepScreenOn(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.DityaNative?.setKeepScreenOn?.(active);
  } catch {
    // Ignore bridge error
  }
}

export function isBatteryOptimizationIgnored(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.DityaNative?.isBatteryOptIgnored?.());
  } catch {
    return false;
  }
}

export function requestIgnoreBatteryOptimizations(): void {
  if (typeof window === 'undefined') return;
  try {
    window.DityaNative?.requestIgnoreBatteryOpt?.();
  } catch {
    // Ignore bridge error
  }
}

export function getNativeServiceStatus(): NativeServiceStatus | null {
  if (typeof window === 'undefined' || !window.DityaNative?.getServiceStatus) return null;
  try {
    const raw = window.DityaNative.getServiceStatus();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NativeServiceStatus>;
    const keepMode: KeepAwakeMode =
      parsed.keepAwakeMode === 'always' ||
      parsed.keepAwakeMode === 'off' ||
      parsed.keepAwakeMode === 'charging'
        ? parsed.keepAwakeMode
        : 'charging';
    return {
      running: Boolean(parsed.running),
      lastPollMs: Number(parsed.lastPollMs) || 0,
      keepAwakeMode: keepMode,
      batteryOptIgnored: Boolean(parsed.batteryOptIgnored),
      versionName: typeof parsed.versionName === 'string' ? parsed.versionName : '',
    };
  } catch {
    return null;
  }
}

export function triggerNativeApkUpdateCheck(): void {
  if (typeof window === 'undefined') return;
  try {
    window.DityaNative?.checkUpdate?.();
  } catch {
    // Ignore bridge error
  }
}

export function syncNativeLocalContext(ctx: {
  todayShift: string;
  tomorrowShift: string;
  remindersEnabled: boolean;
  quranToday: Record<string, boolean>;
}): void {
  if (typeof window === 'undefined' || !window.DityaNative?.syncLocalContext) return;
  try {
    window.DityaNative.syncLocalContext(JSON.stringify(ctx));
  } catch {
    // Ignore bridge error
  }
}

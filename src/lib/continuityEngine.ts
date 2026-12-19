import type { P2pDeviceType } from './p2pRadarEngine';

export type ContinuityHubTab = 'home' | 'shift' | 'finance' | 'quran' | 'tools';

export type ContinuityEnhanceMode = 'original' | 'document';

export type ContinuityRemoteAction =
  | { action: 'navigate_tab'; tab: ContinuityHubTab }
  | { action: 'toggle_stealth' }
  | { action: 'lock_screen' }
  | { action: 'toggle_standby' }
  | { action: 'open_spotlight' }
  | { action: 'refresh_all' };

export interface ContinuityTelemetrySnapshot {
  deviceName: string;
  deviceType: P2pDeviceType;
  batteryLevel: number | null;
  charging: boolean | null;
  batterySupported: boolean;
  activeView: string;
  isStealth: boolean;
  online: boolean;
  connectionType: string;
  updatedAt: number;
}

export type ContinuityControlMessage =
  | {
      type: 'continuity_cmd';
      cmdId: string;
      command: ContinuityRemoteAction;
    }
  | {
      type: 'continuity_cmd_ack';
      cmdId: string;
      ok: boolean;
      label: string;
    }
  | {
      type: 'continuity_telemetry';
      telemetry: ContinuityTelemetrySnapshot;
    }
  | {
      type: 'continuity_camera_request';
      requestId: string;
      enhanceMode: ContinuityEnhanceMode;
    }
  | {
      type: 'continuity_photo_meta';
      photoId: string;
      name: string;
      mime: string;
      size: number;
      width: number;
      height: number;
      enhanced: boolean;
      capturedAt: number;
    }
  | {
      type: 'continuity_photo_done';
      photoId: string;
    };

export interface ContinuityDeckButtonDef {
  id: string;
  group: 'nav' | 'action';
  label: string;
  sublabel: string;
  command: ContinuityRemoteAction;
  icon:
    | 'home'
    | 'calendar'
    | 'wallet'
    | 'book'
    | 'grid'
    | 'eye'
    | 'lock'
    | 'moon'
    | 'search'
    | 'refresh';
}

export const CONTINUITY_DECK_BUTTONS: readonly ContinuityDeckButtonDef[] = [
  {
    id: 'nav-home',
    group: 'nav',
    label: 'Beranda',
    sublabel: 'Ringkasan',
    command: { action: 'navigate_tab', tab: 'home' },
    icon: 'home',
  },
  {
    id: 'nav-shift',
    group: 'nav',
    label: 'Jadwal',
    sublabel: 'Shift & Target',
    command: { action: 'navigate_tab', tab: 'shift' },
    icon: 'calendar',
  },
  {
    id: 'nav-finance',
    group: 'nav',
    label: 'Finance',
    sublabel: 'Arus Kas',
    command: { action: 'navigate_tab', tab: 'finance' },
    icon: 'wallet',
  },
  {
    id: 'nav-quran',
    group: 'nav',
    label: 'Quran',
    sublabel: 'Target Baca',
    command: { action: 'navigate_tab', tab: 'quran' },
    icon: 'book',
  },
  {
    id: 'nav-tools',
    group: 'nav',
    label: 'Tools',
    sublabel: 'Utilitas',
    command: { action: 'navigate_tab', tab: 'tools' },
    icon: 'grid',
  },
  {
    id: 'act-stealth',
    group: 'action',
    label: 'Stealth Mode',
    sublabel: 'Sensor Saldo',
    command: { action: 'toggle_stealth' },
    icon: 'eye',
  },
  {
    id: 'act-lock',
    group: 'action',
    label: 'Kunci Layar',
    sublabel: 'Privasi PIN',
    command: { action: 'lock_screen' },
    icon: 'lock',
  },
  {
    id: 'act-standby',
    group: 'action',
    label: 'StandBy',
    sublabel: 'Mode Meja',
    command: { action: 'toggle_standby' },
    icon: 'moon',
  },
  {
    id: 'act-spotlight',
    group: 'action',
    label: 'Spotlight',
    sublabel: 'Cari Cepat',
    command: { action: 'open_spotlight' },
    icon: 'search',
  },
  {
    id: 'act-refresh',
    group: 'action',
    label: 'Segarkan Data',
    sublabel: 'Sinkronisasi',
    command: { action: 'refresh_all' },
    icon: 'refresh',
  },
];

const VALID_TABS = new Set<ContinuityHubTab>(['home', 'shift', 'finance', 'quran', 'tools']);
const VALID_DEVICE_TYPES = new Set<P2pDeviceType>([
  'iphone',
  'ipad',
  'android',
  'windows',
  'mac',
  'other',
]);

const TAB_LABELS: Record<ContinuityHubTab, string> = {
  home: 'Beranda',
  shift: 'Jadwal',
  finance: 'Finance',
  quran: 'Quran',
  tools: 'Tools',
};

export function getContinuityTabLabel(view: string): string {
  if (VALID_TABS.has(view as ContinuityHubTab)) {
    return TAB_LABELS[view as ContinuityHubTab];
  }
  return view || 'Beranda';
}

export function describeRemoteAction(command: ContinuityRemoteAction): string {
  switch (command.action) {
    case 'navigate_tab':
      return `Pindah ke tab ${TAB_LABELS[command.tab] || command.tab}`;
    case 'toggle_stealth':
      return 'Stealth Mode diubah';
    case 'lock_screen':
      return 'Layar dikunci';
    case 'toggle_standby':
      return 'Mode StandBy diubah';
    case 'open_spotlight':
      return 'Spotlight dibuka';
    case 'refresh_all':
      return 'Menyegarkan data Ditya Hub';
    default:
      return 'Perintah dikirim';
  }
}

function isValidRemoteAction(raw: unknown): raw is ContinuityRemoteAction {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (obj.action === 'navigate_tab') {
    return typeof obj.tab === 'string' && VALID_TABS.has(obj.tab as ContinuityHubTab);
  }
  return (
    obj.action === 'toggle_stealth' ||
    obj.action === 'lock_screen' ||
    obj.action === 'toggle_standby' ||
    obj.action === 'open_spotlight' ||
    obj.action === 'refresh_all'
  );
}

/**
 * Strictly parses and validates incoming WebRTC Continuity DataChannel JSON messages.
 */
export function parseContinuityMessage(raw: string): ContinuityControlMessage | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    if (parsed.type === 'continuity_cmd') {
      if (typeof parsed.cmdId !== 'string' || !parsed.cmdId) return null;
      if (!isValidRemoteAction(parsed.command)) return null;
      return {
        type: 'continuity_cmd',
        cmdId: parsed.cmdId.slice(0, 48),
        command: parsed.command,
      };
    }

    if (parsed.type === 'continuity_cmd_ack') {
      if (typeof parsed.cmdId !== 'string' || !parsed.cmdId) return null;
      return {
        type: 'continuity_cmd_ack',
        cmdId: parsed.cmdId.slice(0, 48),
        ok: Boolean(parsed.ok),
        label: typeof parsed.label === 'string' ? parsed.label.slice(0, 80) : 'Selesai',
      };
    }

    if (parsed.type === 'continuity_telemetry') {
      const tel = parsed.telemetry as Record<string, unknown> | undefined;
      if (!tel || typeof tel !== 'object' || Array.isArray(tel)) return null;
      const deviceType = VALID_DEVICE_TYPES.has(tel.deviceType as P2pDeviceType)
        ? (tel.deviceType as P2pDeviceType)
        : 'other';
      const batteryLevel =
        typeof tel.batteryLevel === 'number' && Number.isFinite(tel.batteryLevel)
          ? Math.max(0, Math.min(100, Math.round(tel.batteryLevel)))
          : null;
      return {
        type: 'continuity_telemetry',
        telemetry: {
          deviceName: typeof tel.deviceName === 'string' ? tel.deviceName.slice(0, 36) : 'Perangkat',
          deviceType,
          batteryLevel,
          charging: typeof tel.charging === 'boolean' ? tel.charging : null,
          batterySupported: Boolean(tel.batterySupported) && batteryLevel !== null,
          activeView: typeof tel.activeView === 'string' ? tel.activeView.slice(0, 24) : 'home',
          isStealth: Boolean(tel.isStealth),
          online: tel.online !== false,
          connectionType:
            typeof tel.connectionType === 'string' ? tel.connectionType.slice(0, 24) : 'P2P',
          updatedAt:
            typeof tel.updatedAt === 'number' && Number.isFinite(tel.updatedAt)
              ? tel.updatedAt
              : Date.now(),
        },
      };
    }

    if (parsed.type === 'continuity_camera_request') {
      if (typeof parsed.requestId !== 'string' || !parsed.requestId) return null;
      const enhanceMode: ContinuityEnhanceMode =
        parsed.enhanceMode === 'document' ? 'document' : 'original';
      return {
        type: 'continuity_camera_request',
        requestId: parsed.requestId.slice(0, 48),
        enhanceMode,
      };
    }

    if (parsed.type === 'continuity_photo_meta') {
      if (typeof parsed.photoId !== 'string' || !parsed.photoId) return null;
      const size = Number(parsed.size);
      const width = Number(parsed.width);
      const height = Number(parsed.height);
      if (!Number.isFinite(size) || size < 0) return null;
      return {
        type: 'continuity_photo_meta',
        photoId: parsed.photoId.slice(0, 48),
        name: typeof parsed.name === 'string' ? parsed.name.slice(0, 80) : 'continuity-photo.jpg',
        mime: typeof parsed.mime === 'string' ? parsed.mime.slice(0, 48) : 'image/jpeg',
        size: Math.floor(size),
        width: Number.isFinite(width) && width > 0 ? Math.floor(width) : 0,
        height: Number.isFinite(height) && height > 0 ? Math.floor(height) : 0,
        enhanced: Boolean(parsed.enhanced),
        capturedAt:
          typeof parsed.capturedAt === 'number' && Number.isFinite(parsed.capturedAt)
            ? parsed.capturedAt
            : Date.now(),
      };
    }

    if (parsed.type === 'continuity_photo_done') {
      if (typeof parsed.photoId !== 'string' || !parsed.photoId) return null;
      return {
        type: 'continuity_photo_done',
        photoId: parsed.photoId.slice(0, 48),
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Formats battery telemetry honestly, returning an explicit unsupported label
 * when a browser (such as iOS Safari) does not expose Battery Status API.
 */
export function formatBatteryTelemetry(telemetry: ContinuityTelemetrySnapshot | null): {
  label: string;
  pct: number | null;
  tone: 'emerald' | 'amber' | 'danger' | 'neutral';
  chargingLabel: string;
} {
  if (!telemetry) {
    return {
      label: 'Menunggu koneksi',
      pct: null,
      tone: 'neutral',
      chargingLabel: 'Belum terhubung',
    };
  }
  if (!telemetry.batterySupported || telemetry.batteryLevel === null) {
    return {
      label: 'Dibatasi browser',
      pct: null,
      tone: 'neutral',
      chargingLabel: 'Sensor baterai tidak dibuka Safari/browser ini',
    };
  }
  const pct = Math.max(0, Math.min(100, Math.round(telemetry.batteryLevel)));
  const tone: 'emerald' | 'amber' | 'danger' =
    pct <= 20 ? 'danger' : pct <= 45 ? 'amber' : 'emerald';
  const chargingLabel =
    telemetry.charging === true
      ? 'Sedang mengisi daya'
      : telemetry.charging === false
      ? 'Menggunakan baterai'
      : 'Status daya tidak tersedia';

  return {
    label: `${pct}%`,
    pct,
    tone,
    chargingLabel,
  };
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

/**
 * Reads live device battery and connection state using browser APIs only.
 * Never fabricates battery readings when unsupported.
 */
export async function readLocalDeviceTelemetry(base: {
  deviceName: string;
  deviceType: P2pDeviceType;
  activeView: string;
  isStealth: boolean;
}): Promise<ContinuityTelemetrySnapshot> {
  let batteryLevel: number | null = null;
  let charging: boolean | null = null;
  let batterySupported = false;

  if (typeof navigator !== 'undefined') {
    const navWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof navWithBattery.getBattery === 'function') {
      try {
        const bm = await navWithBattery.getBattery();
        if (typeof bm.level === 'number' && Number.isFinite(bm.level)) {
          batteryLevel = Math.max(0, Math.min(100, Math.round(bm.level * 100)));
          charging = typeof bm.charging === 'boolean' ? bm.charging : null;
          batterySupported = true;
        }
      } catch {
        batterySupported = false;
      }
    }
  }

  let connectionType = 'Online';
  if (typeof navigator !== 'undefined') {
    const navConn = (
      navigator as Navigator & {
        connection?: { effectiveType?: string; type?: string };
      }
    ).connection;
    if (navConn?.effectiveType) {
      connectionType = navConn.effectiveType.toUpperCase();
    } else if (navConn?.type) {
      connectionType = navConn.type;
    } else if (navigator.onLine === false) {
      connectionType = 'Offline';
    }
  }

  return {
    deviceName: base.deviceName,
    deviceType: base.deviceType,
    batteryLevel,
    charging,
    batterySupported,
    activeView: base.activeView,
    isStealth: base.isStealth,
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    connectionType,
    updatedAt: Date.now(),
  };
}

/**
 * Enhances a captured canvas for readable document scanning (auto contrast,
 * gentle grayscale brightness boost) when mode is 'document'.
 */
export function enhanceCapturedImageCanvas(
  canvas: HTMLCanvasElement,
  mode: ContinuityEnhanceMode
): void {
  if (mode !== 'document') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height } = canvas;
  if (width <= 0 || height <= 0) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Estimate bright paper white point using a fast strided sample.
  let sumLuma = 0;
  let sampleCount = 0;
  const stride = Math.max(4, Math.floor(data.length / 4000) * 4);
  for (let i = 0; i < data.length; i += stride) {
    sumLuma += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sampleCount += 1;
  }
  const avgLuma = sampleCount > 0 ? sumLuma / sampleCount : 140;
  const contrast = 1.48;
  const lift = Math.max(12, Math.min(48, 178 - avgLuma));

  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    let adjusted = (luma - 128) * contrast + 128 + lift;
    if (adjusted > 218) adjusted = 255;
    else if (adjusted < 42) adjusted = adjusted * 0.72;
    const clamped = Math.max(0, Math.min(255, Math.round(adjusted)));
    data[i] = clamped;
    data[i + 1] = clamped;
    data[i + 2] = clamped;
  }

  ctx.putImageData(imgData, 0, 0);
}

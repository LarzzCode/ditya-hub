export type HomeWidgetId = 'shift' | 'finance' | 'quran' | 'tools' | 'utility';
export type HomeWidgetSize = 'compact' | 'wide';

export interface HomeLayoutConfig {
  order: HomeWidgetId[];
  sizes: Record<HomeWidgetId, HomeWidgetSize>;
  hidden: HomeWidgetId[];
  spatialTiltEnabled: boolean;
  updatedAt?: string;
}

export interface SpatialTiltVector {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
}

export const NEUTRAL_TILT_VECTOR: SpatialTiltVector = {
  rotateX: 0,
  rotateY: 0,
  glareX: 50,
  glareY: 50,
};

export const HOME_LAYOUT_STORAGE_KEY = 'ditya-hub-home-layout-v1';

export const DEFAULT_HOME_WIDGET_IDS: readonly HomeWidgetId[] = [
  'shift',
  'finance',
  'quran',
  'tools',
  'utility',
];

export const HOME_WIDGET_CATALOG: Record<
  HomeWidgetId,
  { title: string; subtitle: string; defaultSize: HomeWidgetSize }
> = {
  shift: {
    title: 'Jadwal Kerja WH-A',
    subtitle: 'Ritme kerja, rekan satu shift, dan agenda terdekat',
    defaultSize: 'wide',
  },
  finance: {
    title: 'Lar Finance',
    subtitle: 'Saldo kas, arus pengeluaran, dan dompet',
    defaultSize: 'compact',
  },
  quran: {
    title: 'Quran PWA',
    subtitle: 'Cincin target bacaan dan streak harian',
    defaultSize: 'compact',
  },
  tools: {
    title: 'Ditya Tools',
    subtitle: 'Pintasan cepat utilitas kerja bebas iklan',
    defaultSize: 'wide',
  },
  utility: {
    title: 'Monitor & Utilitas',
    subtitle: 'Uptime situs, antrean handoff, dan link cepat',
    defaultSize: 'wide',
  },
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(min, value));
}

function roundTwo(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Creates the canonical default iOS 27 Home Screen layout configuration.
 */
export function createDefaultHomeLayout(): HomeLayoutConfig {
  return {
    order: [...DEFAULT_HOME_WIDGET_IDS],
    sizes: {
      shift: 'wide',
      finance: 'compact',
      quran: 'compact',
      tools: 'wide',
      utility: 'wide',
    },
    hidden: [],
    spatialTiltEnabled: true,
    updatedAt: '',
  };
}

/**
 * Normalizes untrusted or partial layout data into a valid HomeLayoutConfig,
 * preserving every widget ID and ensuring at least one widget stays visible.
 */
export function normalizeHomeLayout(raw: unknown): HomeLayoutConfig {
  const defaults = createDefaultHomeLayout();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const obj = raw as Record<string, unknown>;
  const validSet = new Set<string>(DEFAULT_HOME_WIDGET_IDS);

  const order: HomeWidgetId[] = [];
  const seenOrder = new Set<HomeWidgetId>();
  if (Array.isArray(obj.order)) {
    for (const candidate of obj.order) {
      if (typeof candidate === 'string' && validSet.has(candidate)) {
        const typed = candidate as HomeWidgetId;
        if (!seenOrder.has(typed)) {
          seenOrder.add(typed);
          order.push(typed);
        }
      }
    }
  }
  for (const id of DEFAULT_HOME_WIDGET_IDS) {
    if (!seenOrder.has(id)) {
      seenOrder.add(id);
      order.push(id);
    }
  }

  const rawSizes =
    obj.sizes && typeof obj.sizes === 'object' && !Array.isArray(obj.sizes)
      ? (obj.sizes as Record<string, unknown>)
      : {};
  const sizes = { ...defaults.sizes };
  for (const id of DEFAULT_HOME_WIDGET_IDS) {
    const val = rawSizes[id];
    if (val === 'compact' || val === 'wide') {
      sizes[id] = val;
    }
  }

  const hidden: HomeWidgetId[] = [];
  const seenHidden = new Set<HomeWidgetId>();
  if (Array.isArray(obj.hidden)) {
    for (const candidate of obj.hidden) {
      if (typeof candidate === 'string' && validSet.has(candidate)) {
        const typed = candidate as HomeWidgetId;
        if (!seenHidden.has(typed)) {
          seenHidden.add(typed);
          hidden.push(typed);
        }
      }
    }
  }
  if (hidden.length >= DEFAULT_HOME_WIDGET_IDS.length) {
    hidden.length = 0;
  }

  return {
    order,
    sizes,
    hidden,
    spatialTiltEnabled: obj.spatialTiltEnabled !== false,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
  };
}

/**
 * Moves a widget from its current slot to the target slot index while keeping
 * every other widget in stable relative order.
 */
export function reorderHomeWidgets(
  layout: HomeLayoutConfig,
  fromId: HomeWidgetId,
  toId: HomeWidgetId
): HomeLayoutConfig {
  if (fromId === toId) return layout;
  const fromIdx = layout.order.indexOf(fromId);
  const toIdx = layout.order.indexOf(toId);
  if (fromIdx < 0 || toIdx < 0) return layout;

  const nextOrder = [...layout.order];
  const [moved] = nextOrder.splice(fromIdx, 1);
  nextOrder.splice(toIdx, 0, moved);
  return {
    ...layout,
    order: nextOrder,
  };
}

/**
 * Moves a visible widget one position earlier (-1) or later (+1) among visible
 * widgets so keyboard and touch users can reorder without drag-and-drop.
 */
export function moveHomeWidgetByStep(
  layout: HomeLayoutConfig,
  id: HomeWidgetId,
  delta: -1 | 1
): HomeLayoutConfig {
  const hiddenSet = new Set(layout.hidden);
  const visible = layout.order.filter((item) => !hiddenSet.has(item));
  const visIdx = visible.indexOf(id);
  const targetVisIdx = visIdx + delta;
  if (visIdx < 0 || targetVisIdx < 0 || targetVisIdx >= visible.length) {
    return layout;
  }
  return reorderHomeWidgets(layout, id, visible[targetVisIdx]);
}

/**
 * Toggles a widget between compact (1-column) and wide (full-row) span.
 */
export function toggleHomeWidgetSize(
  layout: HomeLayoutConfig,
  id: HomeWidgetId
): HomeLayoutConfig {
  const current = layout.sizes[id] || 'compact';
  const next: HomeWidgetSize = current === 'wide' ? 'compact' : 'wide';
  return {
    ...layout,
    sizes: {
      ...layout.sizes,
      [id]: next,
    },
  };
}

/**
 * Hides or restores a widget, refusing to hide the last visible widget so the
 * Home Screen never becomes empty.
 */
export function setHomeWidgetHidden(
  layout: HomeLayoutConfig,
  id: HomeWidgetId,
  hide: boolean
): HomeLayoutConfig {
  const currentSet = new Set(layout.hidden);
  if (hide) {
    const visibleCount = layout.order.filter((item) => !currentSet.has(item)).length;
    if (visibleCount <= 1 && !currentSet.has(id)) {
      return layout;
    }
    currentSet.add(id);
  } else {
    currentSet.delete(id);
  }

  return {
    ...layout,
    hidden: Array.from(currentSet),
  };
}

/**
 * Maps normalized pointer coordinates in [-1, 1] onto bounded 3D card
 * rotation and specular glare percentages.
 */
export function computePointerTilt(
  normX: number,
  normY: number,
  maxDeg = 5.5
): SpatialTiltVector {
  const nx = clampNumber(normX, -1, 1);
  const ny = clampNumber(normY, -1, 1);
  return {
    rotateX: roundTwo(clampNumber(-ny * maxDeg, -maxDeg, maxDeg)),
    rotateY: roundTwo(clampNumber(nx * maxDeg, -maxDeg, maxDeg)),
    glareX: roundTwo(clampNumber(50 + nx * 36, 10, 90)),
    glareY: roundTwo(clampNumber(50 + ny * 36, 10, 90)),
  };
}

export type ScreenRightAngle = 0 | 90 | 180 | 270;

/**
 * Normalizes any screen orientation angle (including iOS -90) to one of the
 * four canonical right angles: 0, 90, 180, or 270 degrees.
 */
export function normalizeScreenAngle(angle?: number | null): ScreenRightAngle {
  if (typeof angle !== 'number' || !Number.isFinite(angle)) return 0;
  const wrapped = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  if (wrapped === 90 || wrapped === 180 || wrapped === 270) return wrapped;
  return 0;
}

/**
 * Remaps device orientation beta/gamma axes into screen-relative pitch and roll
 * so tilting a phone in landscape matches portrait 3D card direction.
 */
export function remapGyroToScreen(
  beta: number,
  gamma: number,
  screenAngle: ScreenRightAngle
): { pitch: number; roll: number } {
  switch (screenAngle) {
    case 90:
      return { pitch: -gamma, roll: beta };
    case 270:
      return { pitch: gamma, roll: -beta };
    case 180:
      return { pitch: -beta, roll: -gamma };
    default:
      return { pitch: beta, roll: gamma };
  }
}

/**
 * Maps mobile gyroscope orientation angles (beta/gamma) onto bounded 3D
 * card tilt calibrated for portrait and landscape screen orientations.
 */
export function computeGyroTilt(
  beta: number | null,
  gamma: number | null,
  maxDeg = 6,
  screenAngle = 0,
  neutralPitch?: number
): SpatialTiltVector {
  const angle = normalizeScreenAngle(screenAngle);
  const isLandscape = angle === 90 || angle === 270;
  const defaultPitch = isLandscape ? 35 : 42;
  const hasNeutral =
    typeof neutralPitch === 'number' && Number.isFinite(neutralPitch);
  const targetNeutral = hasNeutral ? clampNumber(neutralPitch, 10, 75) : defaultPitch;

  const safeBeta = typeof beta === 'number' && Number.isFinite(beta) ? beta : defaultPitch;
  const safeGamma = typeof gamma === 'number' && Number.isFinite(gamma) ? gamma : 0;

  // Guard against iOS Safari landscape gimbal-lock spikes when |gamma| approaches 90 deg.
  const dampedBeta =
    isLandscape && Math.abs(safeGamma) > 82
      ? clampNumber(safeBeta, -28, 28) * Math.max(0, 1 - (Math.abs(safeGamma) - 82) / 10)
      : safeBeta;
  const clampedGamma = isLandscape ? clampNumber(safeGamma, -85, 85) : safeGamma;

  const { pitch, roll } = remapGyroToScreen(dampedBeta, clampedGamma, angle);
  const pitchRange = isLandscape ? 28 : 32;
  const rollRange = isLandscape ? 28 : 32;

  const normY = clampNumber((pitch - targetNeutral) / pitchRange, -1, 1);
  const normX = clampNumber(roll / rollRange, -1, 1);
  return {
    rotateX: roundTwo(clampNumber(-normY * maxDeg, -maxDeg, maxDeg)),
    rotateY: roundTwo(clampNumber(normX * maxDeg, -maxDeg, maxDeg)),
    glareX: roundTwo(clampNumber(50 + normX * 34, 12, 88)),
    glareY: roundTwo(clampNumber(50 + normY * 34, 12, 88)),
  };
}

/**
 * Advances a current 3D tilt vector toward its target with exponential spring
 * damping for 60-120Hz frame interpolation, returning whether motion settled.
 */
export function stepTiltSpring(
  current: SpatialTiltVector,
  target: SpatialTiltVector,
  factor = 0.16
): { next: SpatialTiltVector; settled: boolean } {
  const f = clampNumber(factor, 0.02, 1);
  const rx = current.rotateX + (target.rotateX - current.rotateX) * f;
  const ry = current.rotateY + (target.rotateY - current.rotateY) * f;
  const gx = current.glareX + (target.glareX - current.glareX) * f;
  const gy = current.glareY + (target.glareY - current.glareY) * f;

  const isClose =
    Math.abs(target.rotateX - rx) < 0.02 &&
    Math.abs(target.rotateY - ry) < 0.02 &&
    Math.abs(target.glareX - gx) < 0.15 &&
    Math.abs(target.glareY - gy) < 0.15;

  if (isClose) {
    return {
      next: {
        rotateX: roundTwo(target.rotateX),
        rotateY: roundTwo(target.rotateY),
        glareX: roundTwo(target.glareX),
        glareY: roundTwo(target.glareY),
      },
      settled: true,
    };
  }

  return {
    next: {
      rotateX: roundTwo(rx),
      rotateY: roundTwo(ry),
      glareX: roundTwo(gx),
      glareY: roundTwo(gy),
    },
    settled: false,
  };
}

export function loadLocalHomeLayout(): HomeLayoutConfig {
  try {
    if (typeof localStorage === 'undefined') return createDefaultHomeLayout();
    const raw = localStorage.getItem(HOME_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultHomeLayout();
    return normalizeHomeLayout(JSON.parse(raw));
  } catch {
    return createDefaultHomeLayout();
  }
}

export function saveLocalHomeLayout(layout: HomeLayoutConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(HOME_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCloudHomeLayout(): Promise<HomeLayoutConfig | null> {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), 5000)
      : null;

  try {
    const res = await fetch('/api/home-layout', {
      method: 'GET',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { layout?: unknown };
    if (!data?.layout) return null;
    return normalizeHomeLayout(data.layout);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function saveCloudHomeLayout(
  layout: HomeLayoutConfig
): Promise<HomeLayoutConfig | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/api/home-layout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(layout),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { layout?: unknown };
    return data?.layout ? normalizeHomeLayout(data.layout) : null;
  } catch {
    return null;
  }
}

export async function resetCloudHomeLayout(): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  try {
    const res = await fetch('/api/home-layout', { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

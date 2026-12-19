import { parseJsonResponseSafe } from './ecosystemData';

export const PRODUCTIVITY_STORAGE_KEY = 'ditya-hub-productivity-v1';
export const MAX_CUSTOM_HABITS = 7;
export const MAX_HISTORY_DAYS = 180;

export type ProductivityTone = 'cobalt' | 'indigo' | 'violet' | 'emerald' | 'amber';

export interface ProductivityHabit {
  id: string;
  title: string;
  detail: string;
  category: string;
  tone: ProductivityTone;
  isDefault: boolean;
}

export interface ProductivityStore {
  habits: ProductivityHabit[];
  completions: Record<string, string[]>;
  updatedAt?: string;
}

export interface ProductivityStreakSummary {
  currentStreak: number;
  bestStreak: number;
  activeDaysTotal: number;
  perfectDaysTotal: number;
  completedTodayCount: number;
  totalHabitsCount: number;
  isActiveToday: boolean;
}

export interface ActivityRankingItem {
  habit: ProductivityHabit;
  count: number;
  pctOfTop: number;
  consistencyPct: number;
  isTop: boolean;
}

export interface ActivityRankingResult {
  items: ActivityRankingItem[];
  totalCompletionsInWindow: number;
  windowDays: number;
}

export interface WeeklyActivityBar {
  isoDate: string;
  dayLabel: string;
  doneCount: number;
  totalCount: number;
  pct: number;
  isToday: boolean;
}

export const DEFAULT_PRODUCTIVITY_HABITS: readonly ProductivityHabit[] = [
  {
    id: 'read-15m',
    title: 'Membaca 15 menit',
    detail: 'Buku, artikel bisnis, atau pengembangan diri',
    category: 'Wawasan',
    tone: 'cobalt',
    isDefault: true,
  },
  {
    id: 'podcast-1',
    title: 'Menonton 1 Podcast',
    detail: 'Minimal 1 episode topik bisnis, finansial, atau edukasi',
    category: 'Wawasan',
    tone: 'indigo',
    isDefault: true,
  },
  {
    id: 'english',
    title: 'Belajar Bahasa Inggris',
    detail: 'Kosakata, listening, atau latihan speaking harian',
    category: 'Skill',
    tone: 'violet',
    isDefault: true,
  },
  {
    id: 'lar-finance',
    title: 'Catat Pengeluaran di Lar Finance',
    detail: 'Catat transaksi harian agar arus kas modal usaha rapi',
    category: 'Keuangan',
    tone: 'emerald',
    isDefault: true,
  },
  {
    id: 'stretch-15m',
    title: 'Olahraga Ringan / Stretching 15 menit',
    detail: 'Peregangan dan gerak aktif setelah kerja shift atau perjalanan',
    category: 'Fisik',
    tone: 'amber',
    isDefault: true,
  },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TONES = new Set<ProductivityTone>(['cobalt', 'indigo', 'violet', 'emerald', 'amber']);
const CUSTOM_TONES: readonly ProductivityTone[] = ['cobalt', 'emerald', 'amber', 'indigo', 'violet'];
const DEFAULT_ID_SET = new Set(DEFAULT_PRODUCTIVITY_HABITS.map((h) => h.id));
const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isoDateToEpochDay(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function addDaysToIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function pruneOldCompletions(
  completions: Record<string, string[]>,
  referenceIso?: string
): Record<string, string[]> {
  const keys = Object.keys(completions).filter((k) => isValidIsoDate(k)).sort();
  if (keys.length === 0) return {};

  const anchorIso =
    referenceIso && isValidIsoDate(referenceIso) ? referenceIso : keys[keys.length - 1];
  const minEpoch = isoDateToEpochDay(anchorIso) - MAX_HISTORY_DAYS;

  const pruned: Record<string, string[]> = {};
  for (const key of keys) {
    if (isoDateToEpochDay(key) < minEpoch) continue;
    if (completions[key].length > 0) {
      pruned[key] = completions[key];
    }
  }
  return pruned;
}

/**
 * Returns the canonical default store with all 5 core productivity habits.
 */
export function createDefaultProductivityStore(): ProductivityStore {
  return {
    habits: DEFAULT_PRODUCTIVITY_HABITS.map((habit) => ({ ...habit })),
    completions: {},
    updatedAt: '',
  };
}

/**
 * Normalizes untrusted or partial productivity store data while always
 * keeping the 5 core habits, up to 7 custom habits, and valid ISO dates.
 */
export function normalizeProductivityStore(
  raw: unknown,
  referenceIso?: string
): ProductivityStore {
  const defaults = createDefaultProductivityStore();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const obj = raw as Record<string, unknown>;
  const customHabits: ProductivityHabit[] = [];
  const seenIds = new Set<string>(DEFAULT_ID_SET);

  if (Array.isArray(obj.habits)) {
    for (const entry of obj.habits) {
      if (customHabits.length >= MAX_CUSTOM_HABITS) break;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const item = entry as Record<string, unknown>;
      const rawId = cleanText(item.id, 48).replace(/[^a-zA-Z0-9_-]/g, '');
      if (!rawId || seenIds.has(rawId)) continue;
      const title = cleanText(item.title, 64);
      if (!title) continue;
      const detail = cleanText(item.detail, 120) || 'Target produktivitas pribadi';
      const category = cleanText(item.category, 24) || 'Custom';
      const toneCandidate = typeof item.tone === 'string' ? (item.tone as ProductivityTone) : 'cobalt';
      const tone: ProductivityTone = VALID_TONES.has(toneCandidate) ? toneCandidate : 'cobalt';
      seenIds.add(rawId);
      customHabits.push({
        id: rawId,
        title,
        detail,
        category,
        tone,
        isDefault: false,
      });
    }
  }

  const habits = [...defaults.habits, ...customHabits];
  const validHabitIds = new Set(habits.map((h) => h.id));

  const completions: Record<string, string[]> = {};
  if (obj.completions && typeof obj.completions === 'object' && !Array.isArray(obj.completions)) {
    const rawMap = obj.completions as Record<string, unknown>;
    for (const [dateKey, value] of Object.entries(rawMap)) {
      if (!isValidIsoDate(dateKey) || !Array.isArray(value)) continue;
      const uniqueIds: string[] = [];
      const seenDone = new Set<string>();
      for (const candidate of value) {
        if (typeof candidate !== 'string') continue;
        if (!validHabitIds.has(candidate) || seenDone.has(candidate)) continue;
        seenDone.add(candidate);
        uniqueIds.push(candidate);
      }
      if (uniqueIds.length > 0) {
        completions[dateKey] = uniqueIds;
      }
    }
  }

  return {
    habits,
    completions: pruneOldCompletions(completions, referenceIso),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
  };
}

/**
 * Toggles a single habit completion for a specific ISO date.
 */
export function toggleHabitForDate(
  store: ProductivityStore,
  isoDate: string,
  habitId: string
): ProductivityStore {
  if (!isValidIsoDate(isoDate)) return store;
  const exists = store.habits.some((h) => h.id === habitId);
  if (!exists) return store;

  const currentDone = store.completions[isoDate] || [];
  const nextSet = new Set(currentDone);
  if (nextSet.has(habitId)) {
    nextSet.delete(habitId);
  } else {
    nextSet.add(habitId);
  }

  const nextCompletions = { ...store.completions };
  if (nextSet.size === 0) {
    delete nextCompletions[isoDate];
  } else {
    nextCompletions[isoDate] = Array.from(nextSet);
  }

  return {
    ...store,
    completions: pruneOldCompletions(nextCompletions, isoDate),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Adds a custom productivity habit (up to MAX_CUSTOM_HABITS).
 */
export function addCustomHabit(
  store: ProductivityStore,
  rawTitle: string,
  rawDetail = ''
): ProductivityStore {
  const title = cleanText(rawTitle, 64);
  if (!title) return store;
  const customCount = store.habits.filter((h) => !h.isDefault).length;
  if (customCount >= MAX_CUSTOM_HABITS) return store;

  const detail = cleanText(rawDetail, 120) || 'Target produktivitas pribadi';
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 22);
  const id = `custom-${slug || 'target'}-${Date.now().toString(36).slice(-4)}`;
  const tone = CUSTOM_TONES[customCount % CUSTOM_TONES.length];

  return {
    ...store,
    habits: [
      ...store.habits,
      {
        id,
        title,
        detail,
        category: 'Custom',
        tone,
        isDefault: false,
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Removes a custom habit and strips its ID from completion history.
 * Core default habits cannot be removed.
 */
export function removeCustomHabit(
  store: ProductivityStore,
  habitId: string
): ProductivityStore {
  const target = store.habits.find((h) => h.id === habitId);
  if (!target || target.isDefault) return store;

  const nextHabits = store.habits.filter((h) => h.id !== habitId);
  const nextCompletions: Record<string, string[]> = {};
  for (const [dateKey, list] of Object.entries(store.completions)) {
    const filtered = list.filter((id) => id !== habitId);
    if (filtered.length > 0) {
      nextCompletions[dateKey] = filtered;
    }
  }

  return {
    ...store,
    habits: nextHabits,
    completions: nextCompletions,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Unions local and remote productivity records so checkmarks from phone and
 * laptop never overwrite each other.
 */
export function mergeProductivityStores(
  local: ProductivityStore,
  remote: ProductivityStore,
  referenceIso?: string
): ProductivityStore {
  const normLocal = normalizeProductivityStore(local, referenceIso);
  const normRemote = normalizeProductivityStore(remote, referenceIso);

  const customMap = new Map<string, ProductivityHabit>();
  for (const h of normRemote.habits) {
    if (!h.isDefault) customMap.set(h.id, h);
  }
  for (const h of normLocal.habits) {
    if (!h.isDefault) customMap.set(h.id, h);
  }

  const habits = [
    ...DEFAULT_PRODUCTIVITY_HABITS.map((h) => ({ ...h })),
    ...Array.from(customMap.values()).slice(0, MAX_CUSTOM_HABITS),
  ];
  const validHabitIds = new Set(habits.map((h) => h.id));

  const mergedCompletions: Record<string, string[]> = {};
  const allDates = new Set([
    ...Object.keys(normRemote.completions),
    ...Object.keys(normLocal.completions),
  ]);
  for (const dateKey of allDates) {
    const union = new Set<string>();
    for (const id of normRemote.completions[dateKey] || []) {
      if (validHabitIds.has(id)) union.add(id);
    }
    for (const id of normLocal.completions[dateKey] || []) {
      if (validHabitIds.has(id)) union.add(id);
    }
    if (union.size > 0) {
      mergedCompletions[dateKey] = Array.from(union);
    }
  }

  const latestUpdatedAt =
    (normLocal.updatedAt || '') >= (normRemote.updatedAt || '')
      ? normLocal.updatedAt || ''
      : normRemote.updatedAt || '';

  return {
    habits,
    completions: pruneOldCompletions(mergedCompletions, referenceIso),
    updatedAt: latestUpdatedAt,
  };
}

/**
 * Computes current streak (with yesterday grace period before today is checked),
 * best historical streak, total active days, and perfect days.
 */
export function computeProductivityStreak(
  store: ProductivityStore,
  todayIso: string
): ProductivityStreakSummary {
  const totalHabitsCount = store.habits.length;
  const validHabitIds = new Set(store.habits.map((h) => h.id));

  const activeDaySet = new Set<string>();
  let perfectDaysTotal = 0;

  for (const [dateKey, list] of Object.entries(store.completions)) {
    if (!isValidIsoDate(dateKey)) continue;
    const validDoneCount = list.filter((id) => validHabitIds.has(id)).length;
    if (validDoneCount > 0) {
      activeDaySet.add(dateKey);
      if (totalHabitsCount > 0 && validDoneCount >= totalHabitsCount) {
        perfectDaysTotal += 1;
      }
    }
  }

  const completedTodayCount = isValidIsoDate(todayIso)
    ? (store.completions[todayIso] || []).filter((id) => validHabitIds.has(id)).length
    : 0;
  const isActiveToday = completedTodayCount > 0;

  // Current streak with grace period for today if not yet checked.
  let currentStreak = 0;
  if (isValidIsoDate(todayIso)) {
    let cursor = isActiveToday ? todayIso : addDaysToIso(todayIso, -1);
    while (activeDaySet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToIso(cursor, -1);
    }
  }

  // Best consecutive streak across all stored history.
  const sortedEpochDays = Array.from(activeDaySet)
    .map(isoDateToEpochDay)
    .sort((a, b) => a - b);

  let bestStreak = 0;
  let running = 0;
  let prevDay: number | null = null;
  for (const day of sortedEpochDays) {
    if (prevDay !== null && day === prevDay + 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDay = day;
  }

  return {
    currentStreak,
    bestStreak,
    activeDaysTotal: activeDaySet.size,
    perfectDaysTotal,
    completedTodayCount,
    totalHabitsCount,
    isActiveToday,
  };
}

/**
 * Ranks habits by completion count within the trailing windowDays ending todayIso.
 */
export function computeActivityRankings(
  store: ProductivityStore,
  todayIso: string,
  windowDays = 30
): ActivityRankingResult {
  const safeWindow = Math.max(1, Math.min(MAX_HISTORY_DAYS, Math.round(windowDays)));
  const counts = new Map<string, number>();
  for (const habit of store.habits) {
    counts.set(habit.id, 0);
  }

  let totalCompletionsInWindow = 0;
  if (isValidIsoDate(todayIso)) {
    const endEpoch = isoDateToEpochDay(todayIso);
    const startEpoch = endEpoch - (safeWindow - 1);
    for (const [dateKey, list] of Object.entries(store.completions)) {
      if (!isValidIsoDate(dateKey)) continue;
      const epoch = isoDateToEpochDay(dateKey);
      if (epoch < startEpoch || epoch > endEpoch) continue;
      for (const id of list) {
        if (!counts.has(id)) continue;
        counts.set(id, (counts.get(id) || 0) + 1);
        totalCompletionsInWindow += 1;
      }
    }
  }

  const orderIndex = new Map<string, number>();
  store.habits.forEach((h, idx) => orderIndex.set(h.id, idx));

  const maxCount = Math.max(0, ...Array.from(counts.values()));

  const items: ActivityRankingItem[] = store.habits
    .map((habit) => {
      const count = counts.get(habit.id) || 0;
      const pctOfTop = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;
      const consistencyPct = Math.round((count / safeWindow) * 100);
      return {
        habit,
        count,
        pctOfTop,
        consistencyPct,
        isTop: maxCount > 0 && count === maxCount,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (orderIndex.get(a.habit.id) || 0) - (orderIndex.get(b.habit.id) || 0);
    });

  return {
    items,
    totalCompletionsInWindow,
    windowDays: safeWindow,
  };
}

/**
 * Returns the trailing 7-day completion bars ending on todayIso.
 */
export function computeWeeklyActivityBars(
  store: ProductivityStore,
  todayIso: string
): WeeklyActivityBar[] {
  const totalCount = store.habits.length;
  const validHabitIds = new Set(store.habits.map((h) => h.id));
  const bars: WeeklyActivityBar[] = [];

  if (!isValidIsoDate(todayIso)) return bars;

  for (let offset = -6; offset <= 0; offset += 1) {
    const isoDate = addDaysToIso(todayIso, offset);
    const [y, m, d] = isoDate.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const doneCount = (store.completions[isoDate] || []).filter((id) =>
      validHabitIds.has(id)
    ).length;
    const pct = totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;
    bars.push({
      isoDate,
      dayLabel: DAY_SHORT_ID[dow],
      doneCount,
      totalCount,
      pct,
      isToday: offset === 0,
    });
  }

  return bars;
}

export function loadLocalProductivityStore(referenceIso?: string): ProductivityStore {
  try {
    if (typeof localStorage === 'undefined') return createDefaultProductivityStore();
    const raw = localStorage.getItem(PRODUCTIVITY_STORAGE_KEY);
    if (!raw) return createDefaultProductivityStore();
    return normalizeProductivityStore(JSON.parse(raw), referenceIso);
  } catch {
    return createDefaultProductivityStore();
  }
}

export function saveLocalProductivityStore(store: ProductivityStore): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PRODUCTIVITY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCloudProductivityStore(
  referenceIso?: string
): Promise<ProductivityStore | null> {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), 5000)
      : null;

  try {
    const res = await fetch('/api/productivity', {
      method: 'GET',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;
    const data = await parseJsonResponseSafe<{ store?: unknown }>(
      res,
      'Gagal memuat data produktivitas.'
    );
    if (!data?.store) return null;
    return normalizeProductivityStore(data.store, referenceIso);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function saveCloudProductivityStore(
  store: ProductivityStore
): Promise<ProductivityStore | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/api/productivity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(store),
    });
    if (!res.ok) return null;
    const data = await parseJsonResponseSafe<{ store?: unknown }>(
      res,
      'Gagal menyimpan data produktivitas.'
    );
    return data?.store ? normalizeProductivityStore(data.store) : null;
  } catch {
    return null;
  }
}

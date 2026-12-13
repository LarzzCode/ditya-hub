import {
  QURAN_ROUTINES,
  type DityaToolShortcut,
  type UptimeMonitorItem,
} from './ecosystemData';

export const WEB_WIDGET_RING_RADIUS = 22;
const WEB_WIDGET_RING_CIRCUMFERENCE = Number((2 * Math.PI * WEB_WIDGET_RING_RADIUS).toFixed(2));

export interface WebHealthBadge {
  state: 'online' | 'down' | 'idle';
  label: string;
}

export interface QuranWidgetRoutineRow {
  id: 'waqiah' | 'mulk' | 'baqarah_last3';
  shortTitle: string;
  done: boolean;
}

export interface QuranWidgetProgress {
  rows: QuranWidgetRoutineRow[];
  doneCount: number;
  totalCount: number;
  ratioLabel: string;
  allDone: boolean;
  ringCircumference: number;
  ringDashOffset: number;
  streakLabel: string;
}

export interface FeaturedDityaToolItem {
  id: string;
  shortLabel: string;
  category: DityaToolShortcut['category'];
  url: string;
}

function normalizeHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export function resolveWebHealthBadge(
  uptimeItems: UptimeMonitorItem[],
  targetUrl: string,
  fallbackLabel: string
): WebHealthBadge {
  const targetHost = normalizeHost(targetUrl);
  const matched = uptimeItems.find((item) => normalizeHost(item.url) === targetHost);
  if (matched?.latest) {
    if (matched.latest.ok) {
      return {
        state: 'online',
        label: `Online • ${matched.latest.ms} ms`,
      };
    }
    return {
      state: 'down',
      label: matched.latest.status > 0 ? `HTTP ${matched.latest.status}` : 'Gangguan',
    };
  }
  return {
    state: 'idle',
    label: fallbackLabel,
  };
}

export function buildQuranWidgetProgress(
  todayRecord: Record<string, boolean>,
  streakDays: number
): QuranWidgetProgress {
  const rows: QuranWidgetRoutineRow[] = QURAN_ROUTINES.map((routine) => {
    const shortTitle =
      routine.id === 'waqiah'
        ? "Al-Waqi'ah"
        : routine.id === 'mulk'
        ? 'Al-Mulk'
        : 'Al-Baqarah 284-286';
    return {
      id: routine.id,
      shortTitle,
      done: Boolean(todayRecord?.[routine.id]),
    };
  });

  const totalCount = rows.length || 3;
  const doneCount = rows.filter((row) => row.done).length;
  const allDone = doneCount >= totalCount;
  const ratio = Math.max(0, Math.min(1, doneCount / totalCount));
  const ringDashOffset = Number((WEB_WIDGET_RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2));

  return {
    rows,
    doneCount,
    totalCount,
    ratioLabel: `${doneCount}/${totalCount}`,
    allDone,
    ringCircumference: WEB_WIDGET_RING_CIRCUMFERENCE,
    ringDashOffset,
    streakLabel: streakDays > 0 ? `Streak ${streakDays} hari` : 'Target harian 3 surat',
  };
}

const SHORT_TOOL_LABELS: Record<string, string> = {
  'image-to-pdf': 'Foto ke PDF',
  'image-compressor': 'Kompres Foto',
  'pdf-merge': 'Gabung PDF',
};

export function pickFeaturedDityaTools(
  shortcuts: DityaToolShortcut[]
): FeaturedDityaToolItem[] {
  const preferredIds = ['image-to-pdf', 'image-compressor', 'pdf-merge'];
  const picked: DityaToolShortcut[] = [];

  for (const id of preferredIds) {
    const found = shortcuts.find((item) => item.id === id);
    if (found) picked.push(found);
  }

  for (const item of shortcuts) {
    if (picked.length >= 3) break;
    if (!picked.some((existing) => existing.id === item.id)) {
      picked.push(item);
    }
  }

  return picked.slice(0, 3).map((item) => ({
    id: item.id,
    shortLabel: SHORT_TOOL_LABELS[item.id] || item.name,
    category: item.category,
    url: item.url,
  }));
}

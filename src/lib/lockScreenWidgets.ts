import type { CommuteWeatherSummary, WeatherSceneKind } from './commuteWeather';
import {
  formatDurationId,
  type NextUpAgenda,
  type ShiftCode,
} from './shiftEngine';

export const QURAN_RING_RADIUS = 15;
const QURAN_RING_CIRCUMFERENCE = Number((2 * Math.PI * QURAN_RING_RADIUS).toFixed(2));

export interface LockScreenWidgetsInput {
  timeLabel: string;
  dateLongLabel: string;
  skyLabel: string;
  shiftCode: ShiftCode;
  shiftTitle: string;
  shiftHours: string;
  nextUp: NextUpAgenda;
  commuteWeather: CommuteWeatherSummary | null;
  weatherLoading: boolean;
  quranDoneCount: number;
  quranTotalCount: number;
  quranStreakDays: number;
}

export interface LockScreenWidgetsModel {
  clockDisplay: string;
  dateHeader: string;
  atmosphereTag: string;
  shiftWidget: {
    badge: string;
    tone: 'cobalt' | 'violet' | 'emerald' | 'amber';
    headline: string;
    countdownText: string;
    progressPercent: number;
  };
  weatherWidget: {
    state: 'ready' | 'loading' | 'unavailable';
    scene: WeatherSceneKind;
    tempAndCond: string;
    advisory: string;
    tone: 'amber' | 'cobalt' | 'emerald';
  };
  quranWidget: {
    doneCount: number;
    totalCount: number;
    ratioLabel: string;
    headline: string;
    sublabel: string;
    ringCircumference: number;
    ringDashOffset: number;
    allDone: boolean;
  };
}

function clampPercent(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeClockDisplay(timeLabel: string): string {
  const match = timeLabel.match(/(\d{1,2}:\d{2})/);
  if (!match) return timeLabel.trim() || '--:--';
  const [h, m] = match[1].split(':');
  return `${h.padStart(2, '0')}:${m}`;
}

export function buildLockScreenWidgetsModel(
  input: LockScreenWidgetsInput
): LockScreenWidgetsModel {
  const {
    timeLabel,
    dateLongLabel,
    skyLabel,
    shiftCode,
    shiftTitle,
    shiftHours,
    nextUp,
    commuteWeather,
    weatherLoading,
    quranDoneCount,
    quranTotalCount,
    quranStreakDays,
  } = input;

  // 1. Primary Shift & Agenda Countdown Widget
  const shiftTone: 'cobalt' | 'violet' | 'emerald' | 'amber' =
    shiftCode === '3'
      ? 'violet'
      : shiftCode === 'OFF'
      ? 'emerald'
      : shiftCode === 'MID' || shiftCode === 'BACKUP'
      ? 'amber'
      : 'cobalt';

  const shiftBadge =
    shiftCode === 'OFF'
      ? 'OFF'
      : shiftCode === '1' || shiftCode === '2' || shiftCode === '3'
      ? `S${shiftCode}`
      : shiftTitle;

  const shiftHeadline =
    shiftCode === 'OFF' ? 'Hari Libur Kerja • Pemulihan' : `${shiftTitle} • ${shiftHours}`;

  const active = nextUp.activeBlock;
  const next = nextUp.nextBlock;
  let countdownText = '';
  let progressPercent = 24;

  if (active?.category === 'work') {
    const remaining = Math.max(0, nextUp.activeRemainingMin);
    const totalWorkMin = 480;
    const elapsed = Math.max(0, totalWorkMin - remaining);
    progressPercent = clampPercent((elapsed / totalWorkMin) * 100, 4, 100);
    countdownText = `Sisa dinas ${formatDurationId(remaining)} • Berikutnya: ${next.title}`;
  } else if (
    (next.category === 'commute' || next.category === 'work') &&
    nextUp.minutesUntilNext <= 150
  ) {
    const until = Math.max(0, nextUp.minutesUntilNext);
    progressPercent = clampPercent(((150 - until) / 150) * 100, 8, 98);
    countdownText = `${next.title} dalam ${formatDurationId(until)}`;
  } else {
    const durMin = active ? nextUp.activeRemainingMin : nextUp.minutesUntilNext;
    const blockName = active ? active.title : next.title;
    progressPercent = active ? 55 : 22;
    countdownText = `${blockName} • ${formatDurationId(durMin)}`;
  }

  // 2. Weather Route Glance Widget
  let weatherWidget: LockScreenWidgetsModel['weatherWidget'];
  if (commuteWeather) {
    const roundedTemp = Math.round(commuteWeather.current.tempC);
    const rainProb = clampPercent(commuteWeather.current.rainProb, 0, 100);
    weatherWidget = {
      state: 'ready',
      scene: commuteWeather.current.scene,
      tempAndCond: `${roundedTemp}°C • ${commuteWeather.current.condition}`,
      advisory: commuteWeather.needsRaincoat
        ? `${rainProb}% hujan • Siapkan jas hujan`
        : `Peluang hujan ${rainProb}% • Aman`,
      tone: commuteWeather.needsRaincoat ? 'amber' : 'emerald',
    };
  } else if (weatherLoading) {
    weatherWidget = {
      state: 'loading',
      scene: 'partly-cloudy-day',
      tempAndCond: 'Memuat cuaca...',
      advisory: 'Menyinkronkan radar Pilangsari',
      tone: 'cobalt',
    };
  } else {
    weatherWidget = {
      state: 'unavailable',
      scene: 'clear-night',
      tempAndCond: 'Pilangsari WH-A',
      advisory: 'Buka kunci untuk muat ulang',
      tone: 'cobalt',
    };
  }

  // 3. Quran Ring Glance Widget
  const safeTotal = Math.max(1, quranTotalCount || 3);
  const safeDone = Math.max(0, Math.min(safeTotal, quranDoneCount));
  const allDone = safeDone >= safeTotal;
  const ratio = Math.max(0, Math.min(1, safeDone / safeTotal));
  const ringDashOffset = Number((QURAN_RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2));
  const quranSublabel = allDone
    ? quranStreakDays > 0
      ? `Streak ${quranStreakDays} hari terjaga`
      : 'Semua bacaan selesai'
    : `${safeTotal - safeDone} surat belum ditandai`;

  return {
    clockDisplay: normalizeClockDisplay(timeLabel),
    dateHeader: dateLongLabel,
    atmosphereTag: `${skyLabel} • Pilangsari`,
    shiftWidget: {
      badge: shiftBadge,
      tone: shiftTone,
      headline: shiftHeadline,
      countdownText,
      progressPercent,
    },
    weatherWidget,
    quranWidget: {
      doneCount: safeDone,
      totalCount: safeTotal,
      ratioLabel: `${safeDone}/${safeTotal}`,
      headline: allDone ? 'Wirid Tuntas' : 'Wirid Harian',
      sublabel: quranSublabel,
      ringCircumference: QURAN_RING_CIRCUMFERENCE,
      ringDashOffset,
      allDone,
    },
  };
}

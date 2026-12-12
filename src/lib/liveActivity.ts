import type { CommuteWeatherSummary } from './commuteWeather';
import {
  formatDurationId,
  type NextUpAgenda,
  type ShiftCode,
} from './shiftEngine';

export type LiveActivityKind = 'shift_countdown' | 'rain_alert' | 'quran_progress';
export type LiveActivityTone = 'cobalt' | 'amber' | 'violet' | 'emerald';
export type LiveActivityCtaTarget = 'shift' | 'weather' | 'quran';

export interface LiveActivityItem {
  id: LiveActivityKind;
  shortTabLabel: string;
  tone: LiveActivityTone;
  pillLabel: string;
  pillBadge: string;
  headline: string;
  detail: string;
  progressPercent: number;
  ctaLabel: string;
  ctaTarget: LiveActivityCtaTarget;
  priority: number;
}

export interface BuildLiveActivitiesInput {
  shiftCode: ShiftCode;
  shiftTitle: string;
  shiftHours: string;
  nextUp: NextUpAgenda;
  minuteOfDay: number;
  commuteWeather: CommuteWeatherSummary | null;
  quranDoneCount: number;
  quranTotalCount: number;
}

function clampPercent(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function buildLiveActivities(input: BuildLiveActivitiesInput): LiveActivityItem[] {
  const {
    shiftCode,
    shiftTitle,
    shiftHours,
    nextUp,
    minuteOfDay,
    commuteWeather,
    quranDoneCount,
    quranTotalCount,
  } = input;

  // 1. Shift & Agenda Countdown Activity
  const active = nextUp.activeBlock;
  const next = nextUp.nextBlock;
  let shiftPillLabel = '';
  let shiftHeadline = '';
  let shiftDetail = '';
  let shiftProgress = 25;
  let shiftPriority = 72;
  let shiftTone: LiveActivityTone = shiftCode === '3' ? 'violet' : shiftCode === 'OFF' ? 'emerald' : 'cobalt';

  const shiftBadge =
    shiftCode === 'OFF' ? 'OFF' : shiftCode === '1' || shiftCode === '2' || shiftCode === '3' ? `S${shiftCode}` : shiftTitle;

  if (active?.category === 'work') {
    const remaining = Math.max(0, nextUp.activeRemainingMin);
    const totalWorkMin = 480;
    const elapsed = Math.max(0, totalWorkMin - remaining);
    shiftProgress = clampPercent((elapsed / totalWorkMin) * 100, 4, 100);
    shiftPillLabel = `Sisa ${shiftTitle} • ${formatDurationId(remaining)}`;
    shiftHeadline = `${shiftTitle} (${shiftHours})`;
    shiftDetail = `Sisa ${formatDurationId(remaining)} menuju pulang • Berikutnya: ${next.title}`;
    shiftPriority = 92;
  } else if (
    (next.category === 'commute' || next.category === 'work') &&
    nextUp.minutesUntilNext <= 150
  ) {
    const until = Math.max(0, nextUp.minutesUntilNext);
    shiftProgress = clampPercent(((150 - until) / 150) * 100, 8, 98);
    shiftPillLabel = `${next.title} • ${formatDurationId(until)}`;
    shiftHeadline = `${shiftTitle} (${shiftHours})`;
    shiftDetail = `${next.title} dimulai dalam ${formatDurationId(until)} (${next.timeRange} WIB).`;
    shiftPriority = 95;
  } else {
    const labelBlock = active ? active.title : next.title;
    const durMin = active ? nextUp.activeRemainingMin : nextUp.minutesUntilNext;
    shiftProgress = active ? 55 : 22;
    shiftPillLabel = `${labelBlock} • ${formatDurationId(durMin)}`;
    shiftHeadline = `${shiftTitle} (${shiftHours})`;
    shiftDetail = active
      ? `Sedang berjalan: ${active.title} (sisa ${formatDurationId(nextUp.activeRemainingMin)}).`
      : `${nextUp.isTomorrowNext ? 'Besok ' : ''}${next.timeRange} WIB • ${next.title}`;
    shiftPriority = 72;
  }

  const shiftActivity: LiveActivityItem = {
    id: 'shift_countdown',
    shortTabLabel: 'Shift',
    tone: shiftTone,
    pillLabel: shiftPillLabel,
    pillBadge: shiftBadge,
    headline: shiftHeadline,
    detail: shiftDetail,
    progressPercent: shiftProgress,
    ctaLabel: 'Lihat Jadwal',
    ctaTarget: 'shift',
    priority: shiftPriority,
  };

  // 2. Commute Weather & Rain Alert Activity
  let weatherActivity: LiveActivityItem;
  if (commuteWeather?.needsRaincoat) {
    const maxRainSlot = commuteWeather.slots.reduce((best, slot) =>
      slot.rainProb > best.rainProb ? slot : best
    , commuteWeather.slots[0] || {
      label: 'Perjalanan',
      timeLabel: '',
      tempC: commuteWeather.current.tempC,
      rainProb: commuteWeather.current.rainProb,
      condition: commuteWeather.current.condition,
    });
    const maxProb = clampPercent(maxRainSlot.rainProb, 10, 100);
    weatherActivity = {
      id: 'rain_alert',
      shortTabLabel: 'Cuaca',
      tone: 'amber',
      pillLabel: `Siaga Hujan • ${maxRainSlot.label}`,
      pillBadge: `${maxProb}%`,
      headline: `Potensi hujan ${maxProb}% (${maxRainSlot.condition})`,
      detail: `${commuteWeather.advice}. Suhu saat ini ${Math.round(commuteWeather.current.tempC)}°C di Pilangsari menuju WH-A.`,
      progressPercent: maxProb,
      ctaLabel: 'Buka Radar Hujan',
      ctaTarget: 'weather',
      priority: 100,
    };
  } else if (commuteWeather) {
    const rainProb = clampPercent(commuteWeather.current.rainProb, 0, 100);
    weatherActivity = {
      id: 'rain_alert',
      shortTabLabel: 'Cuaca',
      tone: 'cobalt',
      pillLabel: `${commuteWeather.current.condition} ${Math.round(commuteWeather.current.tempC)}°C • Pilangsari`,
      pillBadge: `${rainProb}%`,
      headline: `Jalur Pilangsari menuju WH-A (${commuteWeather.current.condition})`,
      detail: `${commuteWeather.advice}. Peluang hujan ${rainProb}%, angin ${commuteWeather.current.windKmh} km/j.`,
      progressPercent: Math.max(8, rainProb),
      ctaLabel: 'Buka Radar Hujan',
      ctaTarget: 'weather',
      priority: 45,
    };
  } else {
    weatherActivity = {
      id: 'rain_alert',
      shortTabLabel: 'Cuaca',
      tone: 'cobalt',
      pillLabel: 'Cuaca Jalur Pilangsari',
      pillBadge: 'Cek',
      headline: 'Pantauan Cuaca Jalur Pilangsari',
      detail: 'Buka Radar Hujan untuk memantau awan hujan 12 jam di rute Pilangsari dan Nabati.',
      progressPercent: 20,
      ctaLabel: 'Buka Radar Hujan',
      ctaTarget: 'weather',
      priority: 30,
    };
  }

  // 3. Quran Daily Target Progress Activity
  const safeTotal = Math.max(0, quranTotalCount);
  const safeDone = Math.max(0, Math.min(safeTotal || 3, quranDoneCount));
  const allDone = safeTotal > 0 && safeDone >= safeTotal;
  const quranPercent = safeTotal > 0 ? clampPercent((safeDone / safeTotal) * 100, 0, 100) : 0;
  const quranPriority = !allDone && (minuteOfDay < 600 || minuteOfDay >= 1080) ? 84 : 55;

  const quranActivity: LiveActivityItem = {
    id: 'quran_progress',
    shortTabLabel: 'Quran',
    tone: allDone ? 'emerald' : 'violet',
    pillLabel: allDone
      ? `Target Quran ${safeDone}/${safeTotal} selesai`
      : `Target Quran ${safeDone}/${safeTotal || 3} hari ini`,
    pillBadge: `${safeDone}/${safeTotal || 3}`,
    headline: allDone ? 'Target wirid harian lengkap' : `Progres wirid harian ${safeDone} dari ${safeTotal || 3}`,
    detail: allDone
      ? 'Al-Waqi\'ah, Al-Mulk, dan 3 Ayat Terakhir Al-Baqarah sudah tercentang dan tersinkron.'
      : 'Al-Waqi\'ah (pagi), Al-Mulk, dan 3 Ayat Terakhir Al-Baqarah (malam) siap ditandai.',
    progressPercent: quranPercent,
    ctaLabel: 'Buka Ceklis Quran',
    ctaTarget: 'quran',
    priority: quranPriority,
  };

  return [shiftActivity, weatherActivity, quranActivity].sort((a, b) => b.priority - a.priority);
}

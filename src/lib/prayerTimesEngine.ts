export interface PrayerCoordinates {
  lat: number;
  lon: number;
  tzOffsetHours: number;
  label: string;
}

export const MAJALENGKA_COORDS: PrayerCoordinates = {
  lat: -6.6150747,
  lon: 108.2124651,
  tzOffsetHours: 7,
  label: 'Pilangsari, Majalengka',
};

export type PrayerKey = 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';

export interface PrayerSlot {
  key: PrayerKey;
  label: string;
  minuteOfDay: number;
  timeLabel: string;
}

export interface PrayerScheduleDay {
  dateIso: string;
  locationLabel: string;
  imsakMin: number;
  imsakLabel: string;
  syuruqMin: number;
  syuruqLabel: string;
  prayers: PrayerSlot[];
}

export interface NextPrayerStatus {
  currentPrayer: PrayerSlot | null;
  nextPrayer: PrayerSlot;
  minutesUntilNext: number;
  isTomorrowNext: boolean;
  isPreAdzanWindow: boolean;
  progressPercent: number;
}

export const TASBIH_STORAGE_KEY = 'ditya-hub-tasbih-v1';

export const TASBIH_PRESETS = [
  'Subhanallah',
  'Alhamdulillah',
  'Allahu Akbar',
  'Istighfar',
  'Shalawat',
] as const;

export interface TasbihState {
  dateIso: string;
  preset: string;
  count: number;
  target: 33 | 99 | 0;
  totalToday: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function sinD(deg: number): number {
  return Math.sin(deg * DEG2RAD);
}

function cosD(deg: number): number {
  return Math.cos(deg * DEG2RAD);
}

function tanD(deg: number): number {
  return Math.tan(deg * DEG2RAD);
}

function asinD(val: number): number {
  return Math.asin(Math.max(-1, Math.min(1, val))) * RAD2DEG;
}

function acosD(val: number): number {
  return Math.acos(Math.max(-1, Math.min(1, val))) * RAD2DEG;
}

function atanD(val: number): number {
  return Math.atan(val) * RAD2DEG;
}

function atan2D(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}

function fixAngle(angle: number): number {
  const res = angle % 360;
  return res < 0 ? res + 360 : res;
}

function fixHour(hour: number): number {
  const res = hour % 24;
  return res < 0 ? res + 24 : res;
}

function toJulianDayUtc(year: number, month: number, day: number, hourUtc = 0): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    hourUtc / 24 +
    b -
    1524.5
  );
}

function hourAngleForAltitude(altDeg: number, latDeg: number, declDeg: number): number {
  const denom = cosD(latDeg) * cosD(declDeg);
  if (Math.abs(denom) < 1e-8) return 0;
  const cosH = (sinD(altDeg) - sinD(latDeg) * sinD(declDeg)) / denom;
  return acosD(Math.max(-1, Math.min(1, cosH))) / 15;
}

export function formatMinuteClock(minuteOfDay: number): string {
  const safe = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(safe / 60)).padStart(2, '0');
  const mm = String(safe % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseIsoPartsSafe(dateIso: string): { year: number; month: number; day: number } {
  const match = String(dateIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { year: 2026, month: 12, day: 25 };
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function nextIsoDateUtc(dateIso: string): string {
  const { year, month, day } = parseIsoPartsSafe(dateIso);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export function computeMajalengkaPrayerTimes(
  dateIso: string,
  coords: PrayerCoordinates = MAJALENGKA_COORDS
): PrayerScheduleDay {
  const { year, month, day } = parseIsoPartsSafe(dateIso);
  // Evaluate solar coordinates near local noon (12:00 WIB = 05:00 UTC)
  const jd = toJulianDayUtc(year, month, day, 12 - coords.tzOffsetHours);
  const d = jd - 2451545.0;

  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const lSun = fixAngle(q + 1.915 * sinD(g) + 0.02 * sinD(2 * g));
  const obliquity = 23.439 - 0.00000036 * d;

  const raHours = atan2D(cosD(obliquity) * sinD(lSun), cosD(lSun)) / 15;
  let eqt = q / 15 - fixHour(raHours);
  if (eqt > 12) eqt -= 24;
  if (eqt < -12) eqt += 24;

  const decl = asinD(sinD(obliquity) * sinD(lSun));
  const noon = 12 + coords.tzOffsetHours - coords.lon / 15 - eqt;

  // Kemenag RI parameters: Subuh -20 deg, Isya -18 deg, Shafi'i Asr (1), ihtiyat +2m (-2m Syuruq)
  const subuhMin = Math.round((noon - hourAngleForAltitude(-20, coords.lat, decl)) * 60) + 2;
  const syuruqMin = Math.round((noon - hourAngleForAltitude(-0.833, coords.lat, decl)) * 60) - 2;
  const dzuhurMin = Math.round(noon * 60) + 2;
  const asrAlt = atanD(1 / (1 + tanD(Math.abs(coords.lat - decl))));
  const asharMin = Math.round((noon + hourAngleForAltitude(asrAlt, coords.lat, decl)) * 60) + 2;
  const maghribMin = Math.round((noon + hourAngleForAltitude(-0.833, coords.lat, decl)) * 60) + 2;
  const isyaMin = Math.round((noon + hourAngleForAltitude(-18, coords.lat, decl)) * 60) + 2;
  const imsakMin = subuhMin - 10;

  const prayers: PrayerSlot[] = [
    { key: 'subuh', label: 'Subuh', minuteOfDay: subuhMin, timeLabel: formatMinuteClock(subuhMin) },
    { key: 'dzuhur', label: 'Dzuhur', minuteOfDay: dzuhurMin, timeLabel: formatMinuteClock(dzuhurMin) },
    { key: 'ashar', label: 'Ashar', minuteOfDay: asharMin, timeLabel: formatMinuteClock(asharMin) },
    { key: 'maghrib', label: 'Maghrib', minuteOfDay: maghribMin, timeLabel: formatMinuteClock(maghribMin) },
    { key: 'isya', label: 'Isya', minuteOfDay: isyaMin, timeLabel: formatMinuteClock(isyaMin) },
  ];

  return {
    dateIso,
    locationLabel: coords.label,
    imsakMin,
    imsakLabel: formatMinuteClock(imsakMin),
    syuruqMin,
    syuruqLabel: formatMinuteClock(syuruqMin),
    prayers,
  };
}

export function getPrayerStatusAtMinute(
  todayIso: string,
  minuteOfDay: number,
  tomorrowIso?: string
): { schedule: PrayerScheduleDay; status: NextPrayerStatus } {
  const schedule = computeMajalengkaPrayerTimes(todayIso);
  const safeMin = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const list = schedule.prayers;

  let currentPrayer: PrayerSlot | null = null;
  let nextPrayer: PrayerSlot | null = null;
  let isTomorrowNext = false;
  let minutesUntilNext = 0;
  let spanMinutes = 180;
  let elapsedMinutes = 0;

  for (let i = 0; i < list.length; i += 1) {
    if (safeMin < list[i].minuteOfDay) {
      nextPrayer = list[i];
      currentPrayer = i > 0 ? list[i - 1] : null;
      minutesUntilNext = Math.max(0, nextPrayer.minuteOfDay - safeMin);
      if (currentPrayer) {
        spanMinutes = Math.max(1, nextPrayer.minuteOfDay - currentPrayer.minuteOfDay);
        elapsedMinutes = Math.max(0, safeMin - currentPrayer.minuteOfDay);
      } else {
        // Between midnight and Subuh: anchor span from 00:00 or prev Isya (~19:20)
        const prevIsya = list[list.length - 1].minuteOfDay - 1440;
        spanMinutes = Math.max(1, nextPrayer.minuteOfDay - prevIsya);
        elapsedMinutes = Math.max(0, safeMin - prevIsya);
      }
      break;
    }
  }

  if (!nextPrayer) {
    const nextIso = tomorrowIso || nextIsoDateUtc(todayIso);
    const tomorrowSchedule = computeMajalengkaPrayerTimes(nextIso);
    const tomorrowSubuh = tomorrowSchedule.prayers[0];
    currentPrayer = list[list.length - 1];
    nextPrayer = tomorrowSubuh;
    isTomorrowNext = true;
    minutesUntilNext = Math.max(0, 1440 - safeMin + tomorrowSubuh.minuteOfDay);
    spanMinutes = Math.max(1, 1440 - currentPrayer.minuteOfDay + tomorrowSubuh.minuteOfDay);
    elapsedMinutes = Math.max(0, safeMin - currentPrayer.minuteOfDay);
  }

  const progressPercent = Math.max(0, Math.min(100, Math.round((elapsedMinutes / spanMinutes) * 100)));

  return {
    schedule,
    status: {
      currentPrayer,
      nextPrayer,
      minutesUntilNext,
      isTomorrowNext,
      isPreAdzanWindow: minutesUntilNext >= 0 && minutesUntilNext <= 30,
      progressPercent,
    },
  };
}

export function loadLocalTasbihState(todayIso: string): TasbihState {
  const fallback: TasbihState = {
    dateIso: todayIso,
    preset: TASBIH_PRESETS[0],
    count: 0,
    target: 33,
    totalToday: 0,
  };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(TASBIH_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TasbihState>;
    const target = parsed.target === 99 || parsed.target === 0 ? parsed.target : 33;
    const preset =
      typeof parsed.preset === 'string' && parsed.preset.trim()
        ? parsed.preset.trim().slice(0, 40)
        : TASBIH_PRESETS[0];
    if (parsed.dateIso !== todayIso) {
      return {
        dateIso: todayIso,
        preset,
        count: 0,
        target,
        totalToday: 0,
      };
    }
    return {
      dateIso: todayIso,
      preset,
      count: Math.max(0, Math.floor(Number(parsed.count) || 0)),
      target,
      totalToday: Math.max(0, Math.floor(Number(parsed.totalToday) || 0)),
    };
  } catch {
    return fallback;
  }
}

export function saveLocalTasbihState(state: TasbihState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TASBIH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

import type { ShiftCode } from './shiftEngine';

export const PILANGSARI_LAT = -6.715;
export const PILANGSARI_LON = 108.235;
const WEATHER_CACHE_STORAGE_KEY = 'ditya-hub-weather-cache-v1';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

export interface WeatherSlot {
  label: string;
  timeLabel: string;
  tempC: number;
  rainProb: number;
  weatherCode: number;
  condition: string;
  needsRaincoat: boolean;
}

export interface CommuteWeatherSummary {
  locationLabel: string;
  slots: WeatherSlot[];
  needsRaincoat: boolean;
  advice: string;
  fetchedAt: string;
}

export interface OpenMeteoHourlyPayload {
  time: string[];
  temperature_2m: number[];
  precipitation_probability: number[];
  weather_code: number[];
}

export function describeWmoCode(code: number): string {
  if (code === 0) return 'Cerah';
  if (code === 1) return 'Cerah berawan';
  if (code === 2) return 'Berawan sebagian';
  if (code === 3) return 'Mendung';
  if (code === 45 || code === 48) return 'Berkabut';
  if (code >= 51 && code <= 55) return 'Gerimis';
  if (code === 56 || code === 57) return 'Gerimis dingin';
  if (code >= 61 && code <= 65) return 'Hujan';
  if (code === 66 || code === 67) return 'Hujan dingin';
  if (code >= 71 && code <= 77) return 'Hujan es ringan';
  if (code >= 80 && code <= 82) return 'Hujan deras';
  if (code === 85 || code === 86) return 'Hujan lebat';
  if (code >= 95 && code <= 99) return 'Hujan petir';
  return 'Berawan';
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function extractSlotAtKey(
  hourly: OpenMeteoHourlyPayload,
  targetIsoHourKey: string,
  label: string,
  timeLabel: string
): WeatherSlot | null {
  const idx = hourly.time.findIndex((t) => t === targetIsoHourKey);
  if (idx === -1) return null;

  const tempC = Math.round(Number(hourly.temperature_2m[idx] ?? 0));
  const rainProb = Math.round(Number(hourly.precipitation_probability[idx] ?? 0));
  const weatherCode = Number(hourly.weather_code[idx] ?? 3);
  const condition = describeWmoCode(weatherCode);
  const needsRaincoat = rainProb >= 45 || weatherCode >= 51;

  return {
    label,
    timeLabel,
    tempC,
    rainProb,
    weatherCode,
    condition,
    needsRaincoat,
  };
}

export function pickCommuteSlotsForShift(
  shiftCode: ShiftCode,
  todayIso: string,
  tomorrowIso: string,
  currentHour: number,
  hourly: OpenMeteoHourlyPayload,
  fetchedAt = ''
): CommuteWeatherSummary {
  const safeHour = Math.max(0, Math.min(23, Math.floor(currentHour)));

  let targets: Array<{ label: string; timeLabel: string; key: string }>;
  if (shiftCode === '1') {
    targets = [
      { label: 'Berangkat S1', timeLabel: '05:00 WIB', key: `${todayIso}T05:00` },
      { label: 'Pulang S1', timeLabel: '14:00 WIB', key: `${todayIso}T14:00` },
    ];
  } else if (shiftCode === '2') {
    targets = [
      { label: 'Berangkat S2', timeLabel: '13:00 WIB', key: `${todayIso}T13:00` },
      { label: 'Pulang S2', timeLabel: '22:00 WIB', key: `${todayIso}T22:00` },
    ];
  } else if (shiftCode === '3') {
    targets = [
      { label: 'Berangkat S3', timeLabel: '21:00 WIB', key: `${todayIso}T21:00` },
      { label: 'Pulang S3', timeLabel: '06:00 Besok', key: `${tomorrowIso}T06:00` },
    ];
  } else {
    targets = [
      { label: 'Saat Ini', timeLabel: `${pad2(safeHour)}:00 WIB`, key: `${todayIso}T${pad2(safeHour)}:00` },
      { label: 'Sore', timeLabel: '16:00 WIB', key: `${todayIso}T16:00` },
    ];
  }

  const slots: WeatherSlot[] = [];
  for (const item of targets) {
    const slot = extractSlotAtKey(hourly, item.key, item.label, item.timeLabel);
    if (slot) slots.push(slot);
  }

  const needsRaincoat = slots.some((slot) => slot.needsRaincoat);
  const advice = needsRaincoat
    ? 'Siapkan jas hujan sebelum berangkat'
    : 'Cuaca rute cenderung aman';

  return {
    locationLabel: 'Pilangsari - WH-A',
    slots,
    needsRaincoat,
    advice,
    fetchedAt,
  };
}

interface CachedHourlyRecord {
  dateIso: string;
  savedAt: number;
  hourly: OpenMeteoHourlyPayload;
}

function readCachedHourly(todayIso: string): OpenMeteoHourlyPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedHourlyRecord;
    if (
      parsed &&
      parsed.dateIso === todayIso &&
      Date.now() - parsed.savedAt < WEATHER_CACHE_TTL_MS &&
      Array.isArray(parsed.hourly?.time)
    ) {
      return parsed.hourly;
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function writeCachedHourly(todayIso: string, hourly: OpenMeteoHourlyPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedHourlyRecord = {
      dateIso: todayIso,
      savedAt: Date.now(),
      hourly,
    };
    window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage error
  }
}

export async function fetchPilangsariWeather(
  shiftCode: ShiftCode,
  todayIso: string,
  tomorrowIso: string,
  currentHour: number
): Promise<CommuteWeatherSummary | null> {
  const nowLabel = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  const cachedHourly = readCachedHourly(todayIso);
  if (cachedHourly) {
    return pickCommuteSlotsForShift(
      shiftCode,
      todayIso,
      tomorrowIso,
      currentHour,
      cachedHourly,
      nowLabel
    );
  }

  if (typeof fetch !== 'function') return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), 7000)
      : null;

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${PILANGSARI_LAT}&longitude=${PILANGSARI_LON}` +
      `&hourly=temperature_2m,precipitation_probability,weather_code` +
      `&timezone=Asia%2FJakarta&forecast_days=2`;

    const res = await fetch(url, {
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { hourly?: OpenMeteoHourlyPayload };
    if (
      !json?.hourly ||
      !Array.isArray(json.hourly.time) ||
      !Array.isArray(json.hourly.temperature_2m) ||
      !Array.isArray(json.hourly.precipitation_probability) ||
      !Array.isArray(json.hourly.weather_code)
    ) {
      return null;
    }

    writeCachedHourly(todayIso, json.hourly);
    return pickCommuteSlotsForShift(
      shiftCode,
      todayIso,
      tomorrowIso,
      currentHour,
      json.hourly,
      nowLabel
    );
  } catch {
    return null;
  } finally {
    if (timeoutId != null && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
  }
}

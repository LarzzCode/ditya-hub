import type { ShiftCode } from './shiftEngine';

export const PILANGSARI_LAT = -6.6150747;
export const PILANGSARI_LON = 108.2124651;
export const PILANGSARI_HOME_NAME = 'CV. Gilar Buana Permai';
export const PILANGSARI_HOME_ADDRESS = 'Pilangsari, Kec. Jatitujuh, Majalengka';
const WEATHER_CACHE_STORAGE_KEY = 'ditya-hub-weather-cache-v3';
const LEGACY_WEATHER_CACHE_STORAGE_KEY = 'ditya-hub-weather-cache-v2';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

export type WeatherSceneKind =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'thunderstorm';

export interface WeatherSlot {
  label: string;
  timeLabel: string;
  tempC: number;
  rainProb: number;
  windKmh: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  scene: WeatherSceneKind;
  needsRaincoat: boolean;
}

export interface CurrentWeatherSnapshot {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  rainProb: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  scene: WeatherSceneKind;
}

export interface WeatherHourPoint {
  isoTime: string;
  hourLabel: string;
  tempC: number;
  rainProb: number;
  windKmh: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  scene: WeatherSceneKind;
}

export interface CommuteWeatherSummary {
  locationLabel: string;
  current: CurrentWeatherSnapshot;
  slots: WeatherSlot[];
  hourlyForecast: WeatherHourPoint[];
  needsRaincoat: boolean;
  advice: string;
  ridingTips: string[];
  fetchedAt: string;
}

export interface OpenMeteoCurrentPayload {
  temperature_2m?: number;
  apparent_temperature?: number;
  relative_humidity_2m?: number;
  wind_speed_10m?: number;
  weather_code?: number;
  is_day?: number;
}

export interface OpenMeteoHourlyPayload {
  time: string[];
  temperature_2m: number[];
  precipitation_probability: number[];
  weather_code: number[];
  wind_speed_10m?: number[];
}

export function isDayHour(hour: number): boolean {
  return hour >= 6 && hour < 18;
}

export function classifyWeatherScene(code: number, isDay: boolean): WeatherSceneKind {
  if (code === 0) return isDay ? 'clear-day' : 'clear-night';
  if (code === 1 || code === 2) return isDay ? 'partly-cloudy-day' : 'partly-cloudy-night';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code >= 95 && code <= 99) return 'thunderstorm';
  if (code >= 61 && code <= 86) return 'rain';
  return 'cloudy';
}

export function describeWmoCode(code: number): string {
  if (code === 0) return 'Cerah';
  if (code === 1) return 'Cerah berawan';
  if (code === 2) return 'Berawan sebagian';
  if (code === 3) return 'Mendung';
  if (code === 45 || code === 48) return 'Berkabut';
  if (code >= 51 && code <= 55) return 'Gerimis';
  if (code >= 56 && code <= 57) return 'Gerimis dingin';
  if (code >= 61 && code <= 65) return 'Hujan';
  if (code >= 66 || code === 67) return 'Hujan dingin';
  if (code >= 71 && code <= 77) return 'Hujan es ringan';
  if (code >= 80 && code <= 82) return 'Hujan deras';
  if (code >= 85 || code === 86) return 'Hujan lebat';
  if (code >= 95 && code <= 99) return 'Hujan petir';
  return 'Berawan';
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function parseHourFromIso(isoHour: string): number {
  const hourStr = isoHour.slice(11, 13);
  const parsed = Number(hourStr);
  return Number.isFinite(parsed) ? parsed : 12;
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
  const windKmh = Math.round(Number(hourly.wind_speed_10m?.[idx] ?? 0));
  const weatherCode = Number(hourly.weather_code[idx] ?? 3);
  const hour = parseHourFromIso(targetIsoHourKey);
  const isDay = isDayHour(hour);
  const condition = describeWmoCode(weatherCode);
  const scene = classifyWeatherScene(weatherCode, isDay);
  const needsRaincoat = rainProb >= 45 || weatherCode >= 51;

  return {
    label,
    timeLabel,
    tempC,
    rainProb,
    windKmh,
    weatherCode,
    condition,
    isDay,
    scene,
    needsRaincoat,
  };
}

export function buildRidingAdvice(
  current: CurrentWeatherSnapshot,
  slots: WeatherSlot[],
  needsRaincoat: boolean
): string[] {
  const tips: string[] = [];
  const hasStorm =
    current.scene === 'thunderstorm' || slots.some((s) => s.scene === 'thunderstorm');
  const maxWind = Math.max(current.windKmh, ...slots.map((s) => s.windKmh));
  const maxTemp = Math.max(current.tempC, ...slots.map((s) => s.tempC));
  const hasFogOrNight =
    current.scene === 'fog' ||
    !current.isDay ||
    slots.some((s) => s.scene === 'fog' || !s.isDay);

  if (hasStorm) {
    tips.push(
      'Berpotensi hujan petir di jalur Pilangsari menuju gudang. Pertimbangkan berangkat lebih awal dan hindari berteduh di bawah pohon tinggi.'
    );
  } else if (needsRaincoat) {
    tips.push(
      'Siapkan jas hujan model setelan di bagasi dan cek kondisi visor helm agar pandangan tetap jelas.'
    );
  } else {
    tips.push('Peluang hujan rendah di jam perjalanan. Tetap jaga jarak aman pengereman di jalur antar-kota.');
  }

  if (maxWind >= 25) {
    tips.push(
      `Kecepatan angin mencapai ${maxWind} km/j. Pegang setang lebih mantap terutama saat melewati area persawahan terbuka.`
    );
  }

  if (maxTemp >= 33) {
    tips.push(
      `Suhu puncak mencapai ${maxTemp}°C. Bawa air minum agar tidak dehidrasi selama perjalanan 1 jam.`
    );
  }

  if (hasFogOrNight) {
    tips.push(
      'Perjalanan melewati jam gelap atau berembun. Pastikan lampu utama dan lampu rem belakang menyala optimal.'
    );
  }

  return tips.slice(0, 3);
}

export function pickCommuteSlotsForShift(
  shiftCode: ShiftCode,
  todayIso: string,
  tomorrowIso: string,
  currentHour: number,
  hourly: OpenMeteoHourlyPayload,
  fetchedAt = '',
  currentPayload?: OpenMeteoCurrentPayload | null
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

  const currentHourKey = `${todayIso}T${pad2(safeHour)}:00`;
  const currentHourIdx = hourly.time.findIndex((t) => t === currentHourKey);
  const fallbackIdx = currentHourIdx !== -1 ? currentHourIdx : 0;

  const currentTemp = Math.round(
    Number(currentPayload?.temperature_2m ?? hourly.temperature_2m[fallbackIdx] ?? 28)
  );
  const currentFeelsLike = Math.round(
    Number(currentPayload?.apparent_temperature ?? currentTemp)
  );
  const currentHumidity = Math.round(
    Number(currentPayload?.relative_humidity_2m ?? 75)
  );
  const currentWind = Math.round(
    Number(currentPayload?.wind_speed_10m ?? hourly.wind_speed_10m?.[fallbackIdx] ?? 10)
  );
  const currentRainProb = Math.round(
    Number(hourly.precipitation_probability[fallbackIdx] ?? 0)
  );
  const currentCode = Number(
    currentPayload?.weather_code ?? hourly.weather_code[fallbackIdx] ?? 2
  );
  const currentIsDay =
    currentPayload?.is_day !== undefined ? currentPayload.is_day === 1 : isDayHour(safeHour);
  const currentScene = classifyWeatherScene(currentCode, currentIsDay);

  const current: CurrentWeatherSnapshot = {
    tempC: currentTemp,
    feelsLikeC: currentFeelsLike,
    humidity: currentHumidity,
    windKmh: currentWind,
    rainProb: currentRainProb,
    weatherCode: currentCode,
    condition: describeWmoCode(currentCode),
    isDay: currentIsDay,
    scene: currentScene,
  };

  // Build up to 12-hour forecast starting from currentHour
  const startSliceIdx = currentHourIdx !== -1 ? currentHourIdx : 0;
  const hourlyForecast: WeatherHourPoint[] = [];
  const endSliceIdx = Math.min(hourly.time.length, startSliceIdx + 12);
  for (let i = startSliceIdx; i < endSliceIdx; i += 1) {
    const isoTime = hourly.time[i];
    const h = parseHourFromIso(isoTime);
    const code = Number(hourly.weather_code[i] ?? 2);
    const dayFlag = isDayHour(h);
    hourlyForecast.push({
      isoTime,
      hourLabel: `${pad2(h)}:00`,
      tempC: Math.round(Number(hourly.temperature_2m[i] ?? 0)),
      rainProb: Math.round(Number(hourly.precipitation_probability[i] ?? 0)),
      windKmh: Math.round(Number(hourly.wind_speed_10m?.[i] ?? 0)),
      weatherCode: code,
      condition: describeWmoCode(code),
      isDay: dayFlag,
      scene: classifyWeatherScene(code, dayFlag),
    });
  }

  const needsRaincoat =
    current.rainProb >= 45 ||
    current.weatherCode >= 51 ||
    slots.some((slot) => slot.needsRaincoat);
  const advice = needsRaincoat
    ? 'Siapkan jas hujan sebelum berangkat'
    : 'Cuaca rute cenderung aman';

  const ridingTips = buildRidingAdvice(current, slots, needsRaincoat);

  return {
    locationLabel: 'Pilangsari - WH-A',
    current,
    slots,
    hourlyForecast,
    needsRaincoat,
    advice,
    ridingTips,
    fetchedAt,
  };
}

interface CachedWeatherRecord {
  dateIso: string;
  savedAt: number;
  current?: OpenMeteoCurrentPayload;
  hourly: OpenMeteoHourlyPayload;
}

function readCachedWeather(todayIso: string): CachedWeatherRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeatherRecord;
    if (
      parsed &&
      parsed.dateIso === todayIso &&
      Date.now() - parsed.savedAt < WEATHER_CACHE_TTL_MS &&
      Array.isArray(parsed.hourly?.time)
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function writeCachedWeather(
  todayIso: string,
  hourly: OpenMeteoHourlyPayload,
  current?: OpenMeteoCurrentPayload
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedWeatherRecord = {
      dateIso: todayIso,
      savedAt: Date.now(),
      current,
      hourly,
    };
    window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage error
  }
}

export function clearPilangsariWeatherCache(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(WEATHER_CACHE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_WEATHER_CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

export async function fetchPilangsariWeather(
  shiftCode: ShiftCode,
  todayIso: string,
  tomorrowIso: string,
  currentHour: number,
  forceRefresh = false
): Promise<CommuteWeatherSummary | null> {
  const nowLabel = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  if (!forceRefresh) {
    const cached = readCachedWeather(todayIso);
    if (cached) {
      return pickCommuteSlotsForShift(
        shiftCode,
        todayIso,
        tomorrowIso,
        currentHour,
        cached.hourly,
        nowLabel,
        cached.current
      );
    }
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
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
      `&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m` +
      `&timezone=Asia%2FJakarta&forecast_days=2`;

    const res = await fetch(url, {
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      current?: OpenMeteoCurrentPayload;
      hourly?: OpenMeteoHourlyPayload;
    };
    if (
      !json?.hourly ||
      !Array.isArray(json.hourly.time) ||
      !Array.isArray(json.hourly.temperature_2m) ||
      !Array.isArray(json.hourly.precipitation_probability) ||
      !Array.isArray(json.hourly.weather_code)
    ) {
      return null;
    }

    writeCachedWeather(todayIso, json.hourly, json.current);
    return pickCommuteSlotsForShift(
      shiftCode,
      todayIso,
      tomorrowIso,
      currentHour,
      json.hourly,
      nowLabel,
      json.current
    );
  } catch {
    return null;
  } finally {
    if (timeoutId != null && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
  }
}

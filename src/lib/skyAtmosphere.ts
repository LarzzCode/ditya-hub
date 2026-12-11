import type { WeatherSceneKind } from './commuteWeather';

export const SKY_ATMOSPHERE_STORAGE_KEY = 'ditya-hub-sky-atmosphere-v1';

export type SkyAtmosphereMode =
  | 'auto'
  | 'dawn'
  | 'day'
  | 'sunset'
  | 'night'
  | 'rain'
  | 'storm'
  | 'off';

export type ResolvedSkyMood =
  | 'dawn'
  | 'day'
  | 'sunset'
  | 'night'
  | 'cloudy'
  | 'rain'
  | 'storm';

export interface SkyAtmosphereState {
  active: boolean;
  mode: SkyAtmosphereMode;
  mood: ResolvedSkyMood;
  label: string;
  detail: string;
  hasStars: boolean;
  hasRain: boolean;
  hasStorm: boolean;
  hasClouds: boolean;
  hasSunHalo: boolean;
}

export const SKY_MODE_OPTIONS: ReadonlyArray<{ mode: SkyAtmosphereMode; label: string }> = [
  { mode: 'auto', label: 'Otomatis' },
  { mode: 'dawn', label: 'Pagi' },
  { mode: 'day', label: 'Siang' },
  { mode: 'sunset', label: 'Senja' },
  { mode: 'night', label: 'Malam' },
  { mode: 'rain', label: 'Hujan' },
  { mode: 'storm', label: 'Badai' },
  { mode: 'off', label: 'Matikan' },
];

const MOOD_LABELS: Record<ResolvedSkyMood, string> = {
  dawn: 'Pagi Hangat',
  day: 'Siang Cerah',
  sunset: 'Senja Majalengka',
  night: 'Malam Berbintang',
  cloudy: 'Berawan Sejuk',
  rain: 'Hujan Pilangsari',
  storm: 'Hujan Petir',
};

const VALID_MODES = new Set<SkyAtmosphereMode>([
  'auto',
  'dawn',
  'day',
  'sunset',
  'night',
  'rain',
  'storm',
  'off',
]);

export function parseSkyAtmosphereMode(raw: string | null | undefined): SkyAtmosphereMode {
  if (raw && VALID_MODES.has(raw as SkyAtmosphereMode)) {
    return raw as SkyAtmosphereMode;
  }
  return 'auto';
}

function resolveMoodFromClockAndWeather(
  minuteOfDay: number,
  weatherScene: WeatherSceneKind | null
): ResolvedSkyMood {
  if (weatherScene === 'thunderstorm') return 'storm';
  if (weatherScene === 'rain' || weatherScene === 'drizzle') return 'rain';
  if (weatherScene === 'cloudy' || weatherScene === 'fog') return 'cloudy';

  const normalizedMinute = ((minuteOfDay % 1440) + 1440) % 1440;
  if (normalizedMinute >= 300 && normalizedMinute < 450) return 'dawn';
  if (normalizedMinute >= 450 && normalizedMinute < 990) return 'day';
  if (normalizedMinute >= 990 && normalizedMinute < 1100) return 'sunset';
  return 'night';
}

export function resolveSkyAtmosphere(
  minuteOfDay: number,
  weatherScene: WeatherSceneKind | null,
  mode: SkyAtmosphereMode
): SkyAtmosphereState {
  if (mode === 'off') {
    return {
      active: false,
      mode: 'off',
      mood: 'night',
      label: 'Atmosfer Nonaktif',
      detail: 'Latar standar statis',
      hasStars: false,
      hasRain: false,
      hasStorm: false,
      hasClouds: false,
      hasSunHalo: false,
    };
  }

  const mood: ResolvedSkyMood =
    mode === 'auto'
      ? resolveMoodFromClockAndWeather(minuteOfDay, weatherScene)
      : mode;

  return {
    active: true,
    mode,
    mood,
    label: MOOD_LABELS[mood],
    detail: mode === 'auto' ? 'Mengikuti jam WIB & cuaca Pilangsari' : 'Pratinjau manual',
    hasStars: mood === 'night',
    hasRain: mood === 'rain' || mood === 'storm',
    hasStorm: mood === 'storm',
    hasClouds:
      mood === 'dawn' ||
      mood === 'day' ||
      mood === 'sunset' ||
      mood === 'cloudy' ||
      mood === 'rain' ||
      mood === 'storm',
    hasSunHalo: mood === 'dawn' || mood === 'day' || mood === 'sunset',
  };
}

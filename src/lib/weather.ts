/** Shared local formatting helpers. Forecasts are linked directly by Weather and Tides. */
import type { TideState } from './tide';

export interface WeatherNow {
  temperature: number;
  apparent: number;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  windDirection: number;
  gust: number;
  cloudCover: number;
  code: number;
  isDay: boolean;
}

export interface WeatherDay {
  date: string;
  weekday: number;
  code: number;
  tMax: number;
  tMin: number;
  precipSum: number;
  precipProb: number;
  uvMax: number;
  windMax: number;
  gustMax: number;
  sunrise: string;
  sunset: string;
}

export interface WeatherHour {
  time: string;
  hour: number;
  temperature: number;
  precipProb: number;
  precipitation: number;
  windSpeed: number;
  uv: number;
  visibility: number;
  code: number;
  isDay: boolean;
}

export type SeaLevel = 'calm' | 'slight' | 'moderate' | 'rough';

export interface SeaState {
  /** Highest significant wave height expected in the next 24 hours (metres). */
  waveMax: number;
  /** Dominant wave period (seconds). */
  wavePeriod: number;
  /** Sea surface temperature (°C), or null when unavailable. */
  seaTemp: number | null;
  level: SeaLevel;
}

export interface WeatherBundle {
  now: WeatherNow;
  today: WeatherDay;
  days: WeatherDay[];
  /** Hourly points covering several days, used to find the day's best window. */
  hours: WeatherHour[];
  sea: SeaState | null;
  /** Predicted high and low waters, from the same marine request as `sea`. */
  tide: TideState | null;
  updatedAt: string;
}

/** Condition buckets the UI knows how to render. */
export type Condition =
  | 'clear'
  | 'mainlyClear'
  | 'partlyCloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavyRain'
  | 'showers'
  | 'thunderstorm'
  | 'snow';

const WMO_TO_CONDITION: Record<number, Condition> = {
  0: 'clear',
  1: 'mainlyClear',
  2: 'partlyCloudy',
  3: 'overcast',
  45: 'fog',
  48: 'fog',
  51: 'drizzle',
  53: 'drizzle',
  55: 'drizzle',
  56: 'drizzle',
  57: 'drizzle',
  61: 'rain',
  63: 'rain',
  65: 'heavyRain',
  66: 'rain',
  67: 'heavyRain',
  71: 'snow',
  73: 'snow',
  75: 'snow',
  77: 'snow',
  80: 'showers',
  81: 'showers',
  82: 'heavyRain',
  85: 'snow',
  86: 'snow',
  95: 'thunderstorm',
  96: 'thunderstorm',
  99: 'thunderstorm',
};

export const CONDITION_ICON: Record<Condition, string> = {
  clear: '☀️',
  mainlyClear: '🌤️',
  partlyCloudy: '⛅',
  overcast: '☁️',
  fog: '🌫️',
  drizzle: '🌦️',
  rain: '🌧️',
  heavyRain: '🌧️',
  showers: '🌦️',
  thunderstorm: '⛈️',
  snow: '🌨️',
};

const NIGHT_ICON = '🌙';

export function conditionOf(code: number): Condition {
  return WMO_TO_CONDITION[code] ?? 'partlyCloudy';
}

export function iconOf(code: number, isDay = true): string {
  const condition = conditionOf(code);
  if (!isDay && (condition === 'clear' || condition === 'mainlyClear')) return NIGHT_ICON;
  return CONDITION_ICON[condition];
}

/** Wind direction in degrees to an eight-point compass key. */
export function compassOf(deg: number): string {
  const points = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
  return points[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Local time in Kep (Indochina Time, UTC+7) — used to align hourly slices. */
export const LOCAL_UTC_OFFSET_MINUTES = 7 * 60;

/** `YYYY-MM-DDTHH` for "now" on the ground at the market, matching upstream
 *  hourly timestamps so slices stay correct whatever the server clock says. */
export function localHourKey(at: number = Date.now()): string {
  return new Date(at + LOCAL_UTC_OFFSET_MINUTES * 60_000).toISOString().slice(0, 13);
}

/** `HH:MM` for a local wall-clock time derived from an absolute instant. */
export function localClock(iso: string): string {
  const shifted = new Date(new Date(iso).getTime() + LOCAL_UTC_OFFSET_MINUTES * 60_000);
  return `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`;
}

/** Rolling window of hourly points starting at the current local hour. */
export function nextHours(hours: WeatherHour[], count = 24, from = localHourKey()): WeatherHour[] {
  const start = hours.findIndex((h) => h.time.slice(0, 13) >= from);
  if (start < 0) return hours.slice(0, count);
  return hours.slice(start, start + count);
}

// --- Derived scales ---------------------------------------------------------

/** Beaufort upper bounds in km/h; index 0–12. */
const BEAUFORT_MAX_KMH = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];

/** Beaufort force for a sustained wind speed, so the copy can talk about
 *  "force 5–6" the way a shipping forecast would, not raw km/h. */
export function beaufortOf(kmh: number): number {
  for (let i = 0; i < BEAUFORT_MAX_KMH.length; i += 1) {
    if (kmh <= BEAUFORT_MAX_KMH[i]) return i;
  }
  return 12;
}

/** Sea state for a significant wave height in metres. */
export function seaLevelOf(waveHeight: number): SeaLevel {
  if (waveHeight >= 1.5) return 'rough';
  if (waveHeight >= 1.0) return 'moderate';
  if (waveHeight >= 0.5) return 'slight';
  return 'calm';
}

/** Legacy consumers get no readings. No remote weather or marine calls. */
export async function getWeather(): Promise<WeatherBundle | null> {
  return null;
}

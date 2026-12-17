import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import type {
  DailyForecastItem,
  GeoLocation,
  HourlyForecastItem,
  LocationCardSummary,
  TemperatureUnit,
  WeatherDashboardData,
  WeatherIconKey,
} from './src/types/weather.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getOpenWeatherKey(): string | null {
  const key = process.env.OPENWEATHER_API_KEY?.trim();
  if (!key || key === 'MY_OPENWEATHER_API_KEY') {
    return null;
  }
  return key;
}

function parseUnits(raw: unknown): TemperatureUnit {
  return raw === 'imperial' ? 'imperial' : 'metric';
}

function validateCityQuery(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (cleaned.length < 1 || cleaned.length > 100) return null;
  return cleaned;
}

function parseCoords(latRaw: unknown, lonRaw: unknown): {lat: number; lon: number} | null {
  if (latRaw === undefined || lonRaw === undefined) return null;
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {lat, lon};
}

function mapOpenWeatherCode(code: number, isDay: boolean): {iconKey: WeatherIconKey; headline: string} {
  if (code === 800) {
    return {
      iconKey: isDay ? 'clear-day' : 'clear-night',
      headline: isDay ? 'Clear Luminous Sky' : 'Calm Starlit Night',
    };
  }
  if (code === 801 || code === 802) {
    return {
      iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
      headline: 'Soft Scattered Clouds',
    };
  }
  if (code === 803 || code === 804) {
    return {
      iconKey: 'cloudy',
      headline: 'Gentle Overcast Veil',
    };
  }
  if (code >= 700 && code < 800) {
    return {
      iconKey: 'mist',
      headline: 'Tranquil Morning Mist',
    };
  }
  if (code >= 600 && code < 700) {
    return {
      iconKey: 'snow',
      headline: 'Crisp Alpine Snowfall',
    };
  }
  if (code >= 300 && code < 400) {
    return {
      iconKey: 'drizzle',
      headline: 'Light Passing Drizzle',
    };
  }
  if (code >= 500 && code < 600) {
    return {
      iconKey: 'rain',
      headline: 'Gentle Steady Rain',
    };
  }
  if (code >= 200 && code < 300) {
    return {
      iconKey: 'cloudy',
      headline: 'Deep Atmospheric Clouds',
    };
  }
  return {
    iconKey: 'cloudy',
    headline: 'Calm Atmospheric Sky',
  };
}

function mapWmoCode(
  code: number,
  isDay: boolean,
): {iconKey: WeatherIconKey; headline: string; description: string} {
  if (code === 0) {
    return {
      iconKey: isDay ? 'clear-day' : 'clear-night',
      headline: isDay ? 'Clear Luminous Sky' : 'Calm Starlit Night',
      description: 'Clear sky',
    };
  }
  if (code === 1 || code === 2) {
    return {
      iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
      headline: 'Soft Scattered Clouds',
      description: code === 1 ? 'Mainly clear' : 'Partly cloudy',
    };
  }
  if (code === 3) {
    return {
      iconKey: 'cloudy',
      headline: 'Gentle Overcast Veil',
      description: 'Overcast clouds',
    };
  }
  if (code === 45 || code === 48) {
    return {
      iconKey: 'mist',
      headline: 'Tranquil Valley Mist',
      description: 'Atmospheric mist',
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      iconKey: 'drizzle',
      headline: 'Light Passing Drizzle',
      description: 'Light drizzle',
    };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      iconKey: 'rain',
      headline: 'Gentle Steady Rain',
      description: 'Soft rainfall',
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      iconKey: 'snow',
      headline: 'Crisp Alpine Snowfall',
      description: 'Light snow',
    };
  }
  if (code >= 95) {
    return {
      iconKey: 'cloudy',
      headline: 'High Atmospheric Clouds',
      description: 'Dense cloud cover',
    };
  }
  return {
    iconKey: 'cloudy',
    headline: 'Calm Atmospheric Sky',
    description: 'Calm conditions',
  };
}

function formatOffsetTime(unixSeconds: number, offsetSeconds: number): string {
  const d = new Date((unixSeconds + offsetSeconds) * 1000);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes();
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

function formatOffsetDate(unixSeconds: number, offsetSeconds: number): string {
  const d = new Date((unixSeconds + offsetSeconds) * 1000);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getUTCDay()]}, ${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatHourShort(unixSeconds: number, offsetSeconds: number): string {
  const d = new Date((unixSeconds + offsetSeconds) * 1000);
  const hh = d.getUTCHours();
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12} ${period}`;
}

function formatDayAndDate(dateStr: string): {dayName: string; dateLabel: string} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    dayName: days[dt.getUTCDay()],
    dateLabel: `${months[dt.getUTCMonth()]} ${dt.getUTCDate()}`,
  };
}

async function geocodeWithOpenWeather(query: string, apiKey: string): Promise<GeoLocation[]> {
  const url = new URL('https://api.openweathermap.org/geo/1.0/direct');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '5');
  url.searchParams.set('appid', apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`OpenWeather geocode failed: ${res.status}`);
  }
  const rows = (await res.json()) as Array<{
    name: string;
    country: string;
    state?: string;
    lat: number;
    lon: number;
  }>;
  return rows.map((r) => ({
    name: r.name,
    country: r.country,
    state: r.state,
    lat: r.lat,
    lon: r.lon,
  }));
}

async function geocodeWithOpenMeteo(query: string): Promise<GeoLocation[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', query);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Open-Meteo geocode failed: ${res.status}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      name: string;
      country_code?: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    name: r.name,
    country: r.country_code || r.country || '',
    state: r.admin1,
    lat: r.latitude,
    lon: r.longitude,
  }));
}

async function fetchWeatherOpenWeather(
  lat: number,
  lon: number,
  units: TemperatureUnit,
  apiKey: string,
  overrideName?: string,
  overrideCountry?: string,
  overrideState?: string,
): Promise<WeatherDashboardData> {
  const curUrl = new URL('https://api.openweathermap.org/data/2.5/weather');
  curUrl.searchParams.set('lat', String(lat));
  curUrl.searchParams.set('lon', String(lon));
  curUrl.searchParams.set('units', units);
  curUrl.searchParams.set('appid', apiKey);

  const fcUrl = new URL('https://api.openweathermap.org/data/2.5/forecast');
  fcUrl.searchParams.set('lat', String(lat));
  fcUrl.searchParams.set('lon', String(lon));
  fcUrl.searchParams.set('units', units);
  fcUrl.searchParams.set('appid', apiKey);

  const [curRes, fcRes] = await Promise.all([fetch(curUrl.toString()), fetch(fcUrl.toString())]);
  if (!curRes.ok || !fcRes.ok) {
    throw new Error(`OpenWeather status ${curRes.status}/${fcRes.status}`);
  }

  const cur = (await curRes.json()) as {
    name: string;
    dt: number;
    timezone: number;
    sys: {country: string; sunrise: number; sunset: number};
    main: {temp: number; feels_like: number; temp_min: number; temp_max: number; humidity: number; pressure: number};
    wind: {speed: number; deg: number};
    visibility?: number;
    clouds?: {all: number};
    weather: Array<{id: number; main: string; description: string}>;
  };

  const fc = (await fcRes.json()) as {
    list: Array<{
      dt: number;
      main: {temp: number; temp_min: number; temp_max: number; humidity: number};
      wind: {speed: number};
      pop?: number;
      weather: Array<{id: number; description: string}>;
    }>;
  };

  const offset = cur.timezone ?? 0;
  const nowSec = cur.dt;
  const isDay = nowSec >= cur.sys.sunrise && nowSec <= cur.sys.sunset;
  const code = cur.weather?.[0]?.id ?? 800;
  const mapped = mapOpenWeatherCode(code, isDay);
  const windFactor = units === 'metric' ? 3.6 : 1; // convert m/s to km/h for metric

  const hourly: HourlyForecastItem[] = fc.list.slice(0, 10).map((item) => {
    const itemDate = new Date((item.dt + offset) * 1000);
    const hr = itemDate.getUTCHours();
    const itemDay = hr >= 6 && hr < 19;
    const m = mapOpenWeatherCode(item.weather?.[0]?.id ?? 800, itemDay);
    return {
      timeIso: new Date(item.dt * 1000).toISOString(),
      timeLabel: formatHourShort(item.dt, offset),
      temp: Math.round(item.main.temp),
      conditionText: item.weather?.[0]?.description || m.headline,
      iconKey: m.iconKey,
      popPct: Math.round((item.pop ?? 0) * 100),
      windSpeed: Math.round(item.wind.speed * windFactor),
      humidity: item.main.humidity,
    };
  });

  // Aggregate into 5 days
  const dayBuckets = new Map<
    string,
    {
      tempsMin: number[];
      tempsMax: number[];
      humidities: number[];
      winds: number[];
      pops: number[];
      codes: number[];
      descs: string[];
    }
  >();

  for (const item of fc.list) {
    const d = new Date((item.dt + offset) * 1000);
    const dateKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate(),
    ).padStart(2, '0')}`;
    const bucket = dayBuckets.get(dateKey) ?? {
      tempsMin: [],
      tempsMax: [],
      humidities: [],
      winds: [],
      pops: [],
      codes: [],
      descs: [],
    };
    bucket.tempsMin.push(item.main.temp_min);
    bucket.tempsMax.push(item.main.temp_max);
    bucket.humidities.push(item.main.humidity);
    bucket.winds.push(item.wind.speed * windFactor);
    bucket.pops.push((item.pop ?? 0) * 100);
    bucket.codes.push(item.weather?.[0]?.id ?? 800);
    bucket.descs.push(item.weather?.[0]?.description ?? 'Clear');
    dayBuckets.set(dateKey, bucket);
  }

  const daily: DailyForecastItem[] = Array.from(dayBuckets.entries())
    .slice(0, 5)
    .map(([dateKey, b]) => {
      const midIdx = Math.floor(b.codes.length / 2);
      const repCode = b.codes[midIdx] ?? 800;
      const m = mapOpenWeatherCode(repCode, true);
      const {dayName, dateLabel} = formatDayAndDate(dateKey);
      return {
        dateIso: dateKey,
        dayName,
        dateLabel,
        tempMin: Math.round(Math.min(...b.tempsMin)),
        tempMax: Math.round(Math.max(...b.tempsMax)),
        conditionText: b.descs[midIdx] || m.headline,
        iconKey: m.iconKey,
        popPct: Math.round(Math.max(...b.pops)),
        windSpeed: Math.round(b.winds.reduce((a, c) => a + c, 0) / b.winds.length),
        humidity: Math.round(b.humidities.reduce((a, c) => a + c, 0) / b.humidities.length),
      };
    });

  return {
    provider: 'openweather',
    units,
    location: {
      name: overrideName || cur.name,
      country: overrideCountry || cur.sys.country,
      state: overrideState,
      lat,
      lon,
      localTimeLabel: formatOffsetTime(nowSec, offset),
      localDateLabel: formatOffsetDate(nowSec, offset),
    },
    current: {
      temp: Math.round(cur.main.temp),
      feelsLike: Math.round(cur.main.feels_like),
      tempMin: Math.round(cur.main.temp_min),
      tempMax: Math.round(cur.main.temp_max),
      humidity: cur.main.humidity,
      windSpeed: Math.round(cur.wind.speed * windFactor),
      windDeg: cur.wind.deg ?? 0,
      pressure: cur.main.pressure,
      visibilityKm: Math.round(((cur.visibility ?? 10000) / 1000) * 10) / 10,
      cloudsPct: cur.clouds?.all ?? 0,
      uvi: null,
      conditionHeadline: mapped.headline,
      conditionDescription: cur.weather?.[0]?.description || mapped.headline,
      iconKey: mapped.iconKey,
      isDay,
      sunriseLabel: formatOffsetTime(cur.sys.sunrise, offset),
      sunsetLabel: formatOffsetTime(cur.sys.sunset, offset),
    },
    hourly,
    daily,
  };
}

async function fetchWeatherOpenMeteo(
  loc: GeoLocation,
  units: TemperatureUnit,
): Promise<WeatherDashboardData> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(loc.lat));
  url.searchParams.set('longitude', String(loc.lon));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,visibility',
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,is_day',
  );
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
  );
  url.searchParams.set('temperature_unit', units === 'imperial' ? 'fahrenheit' : 'celsius');
  url.searchParams.set('wind_speed_unit', units === 'imperial' ? 'mph' : 'kmh');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '6');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Open-Meteo forecast failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    utc_offset_seconds: number;
    current: {
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      is_day: number;
      weather_code: number;
      cloud_cover: number;
      surface_pressure: number;
      wind_speed_10m: number;
      wind_direction_10m: number;
      visibility?: number;
    };
    hourly: {
      time: string[];
      temperature_2m: number[];
      relative_humidity_2m: number[];
      precipitation_probability: number[];
      weather_code: number[];
      wind_speed_10m: number[];
      is_day: number[];
    };
    daily: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      sunrise: string[];
      sunset: string[];
      precipitation_probability_max: number[];
      wind_speed_10m_max: number[];
      uv_index_max?: number[];
    };
  };

  const curIsDay = data.current.is_day === 1;
  const curMapped = mapWmoCode(data.current.weather_code, curIsDay);

  // Local time formatting from ISO string returned in city's timezone (e.g. "2026-12-17T16:45")
  const [curDatePart, curTimePart] = data.current.time.split('T');
  const [curH, curM] = curTimePart.split(':').map(Number);
  const curPeriod = curH >= 12 ? 'PM' : 'AM';
  const curH12 = curH % 12 === 0 ? 12 : curH % 12;
  const localTimeLabel = `${curH12}:${String(curM).padStart(2, '0')} ${curPeriod}`;
  const {dayName: fullDayShort, dateLabel: curDateLbl} = formatDayAndDate(curDatePart);
  const fullDaysMap: Record<string, string> = {
    Sun: 'Sunday',
    Mon: 'Monday',
    Tue: 'Tuesday',
    Wed: 'Wednesday',
    Thu: 'Thursday',
    Fri: 'Friday',
    Sat: 'Saturday',
  };
  const localDateLabel = `${fullDaysMap[fullDayShort] || fullDayShort}, ${curDateLbl}`;

  // Format sunrise & sunset
  const formatSun = (iso: string | undefined) => {
    if (!iso || !iso.includes('T')) return '--:--';
    const [, tp] = iso.split('T');
    const [hh, mm] = tp.split(':').map(Number);
    const p = hh >= 12 ? 'PM' : 'AM';
    const h = hh % 12 === 0 ? 12 : hh % 12;
    return `${h}:${String(mm).padStart(2, '0')} ${p}`;
  };

  // Find current hour index in hourly.time
  const curHourPrefix = data.current.time.slice(0, 13);
  let startIdx = data.hourly.time.findIndex((t) => t.startsWith(curHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const hourly: HourlyForecastItem[] = [];
  for (let i = startIdx; i < Math.min(startIdx + 12, data.hourly.time.length); i++) {
    const tStr = data.hourly.time[i];
    const [, tp] = tStr.split('T');
    const hh = Number(tp.split(':')[0]);
    const period = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    const label = i === startIdx ? 'Now' : `${h12} ${period}`;
    const m = mapWmoCode(data.hourly.weather_code[i], data.hourly.is_day[i] === 1);
    hourly.push({
      timeIso: tStr,
      timeLabel: label,
      temp: Math.round(data.hourly.temperature_2m[i]),
      conditionText: m.description,
      iconKey: m.iconKey,
      popPct: Math.round(data.hourly.precipitation_probability[i] ?? 0),
      windSpeed: Math.round(data.hourly.wind_speed_10m[i]),
      humidity: Math.round(data.hourly.relative_humidity_2m[i]),
    });
  }

  // 5-day forecast (starting today or next 5 days)
  const daily: DailyForecastItem[] = data.daily.time.slice(0, 5).map((dateKey, idx) => {
    const {dayName, dateLabel} = formatDayAndDate(dateKey);
    const m = mapWmoCode(data.daily.weather_code[idx], true);
    // Estimate daily humidity from hourly slice for that day
    const dayHours = data.hourly.time
      .map((t, hIdx) => (t.startsWith(dateKey) ? data.hourly.relative_humidity_2m[hIdx] : null))
      .filter((v): v is number => v !== null);
    const avgHumidity =
      dayHours.length > 0
        ? Math.round(dayHours.reduce((a, b) => a + b, 0) / dayHours.length)
        : data.current.relative_humidity_2m;

    return {
      dateIso: dateKey,
      dayName: idx === 0 ? 'Today' : dayName,
      dateLabel,
      tempMin: Math.round(data.daily.temperature_2m_min[idx]),
      tempMax: Math.round(data.daily.temperature_2m_max[idx]),
      conditionText: m.description,
      iconKey: m.iconKey,
      popPct: Math.round(data.daily.precipitation_probability_max[idx] ?? 0),
      windSpeed: Math.round(data.daily.wind_speed_10m_max[idx]),
      humidity: avgHumidity,
    };
  });

  const visMeters = data.current.visibility ?? 16000;
  const visibilityKm = Math.round((visMeters / 1000) * 10) / 10;

  return {
    provider: 'open-meteo',
    units,
    location: {
      name: loc.name,
      country: loc.country,
      state: loc.state,
      lat: loc.lat,
      lon: loc.lon,
      localTimeLabel,
      localDateLabel,
    },
    current: {
      temp: Math.round(data.current.temperature_2m),
      feelsLike: Math.round(data.current.apparent_temperature),
      tempMin: Math.round(data.daily.temperature_2m_min[0]),
      tempMax: Math.round(data.daily.temperature_2m_max[0]),
      humidity: Math.round(data.current.relative_humidity_2m),
      windSpeed: Math.round(data.current.wind_speed_10m),
      windDeg: Math.round(data.current.wind_direction_10m),
      pressure: Math.round(data.current.surface_pressure),
      visibilityKm,
      cloudsPct: Math.round(data.current.cloud_cover),
      uvi:
        data.daily.uv_index_max && data.daily.uv_index_max[0] !== undefined
          ? Math.round(data.daily.uv_index_max[0] * 10) / 10
          : null,
      conditionHeadline: curMapped.headline,
      conditionDescription: curMapped.description,
      iconKey: curMapped.iconKey,
      isDay: curIsDay,
      sunriseLabel: formatSun(data.daily.sunrise[0]),
      sunsetLabel: formatSun(data.daily.sunset[0]),
    },
    hourly,
    daily,
  };
}

async function resolveAndFetchWeather(
  params: {city?: string; coords?: {lat: number; lon: number}; name?: string; country?: string; state?: string},
  units: TemperatureUnit,
): Promise<WeatherDashboardData> {
  const owKey = getOpenWeatherKey();

  if (owKey) {
    try {
      if (params.coords) {
        return await fetchWeatherOpenWeather(
          params.coords.lat,
          params.coords.lon,
          units,
          owKey,
          params.name,
          params.country,
          params.state,
        );
      }
      if (params.city) {
        const matches = await geocodeWithOpenWeather(params.city, owKey);
        if (matches.length === 0) {
          throw new Error('CITY_NOT_FOUND');
        }
        const top = matches[0];
        return await fetchWeatherOpenWeather(
          top.lat,
          top.lon,
          units,
          owKey,
          top.name,
          top.country,
          top.state,
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'CITY_NOT_FOUND') {
        throw err;
      }
      // Fall through to Open-Meteo if OpenWeather key is invalid or rate-limited
    }
  }

  // Open-Meteo live real-time weather
  if (params.coords) {
    const loc: GeoLocation = {
      name: params.name || 'Selected Location',
      country: params.country || '',
      state: params.state,
      lat: params.coords.lat,
      lon: params.coords.lon,
    };
    return await fetchWeatherOpenMeteo(loc, units);
  }

  if (params.city) {
    const matches = await geocodeWithOpenMeteo(params.city);
    if (matches.length === 0) {
      throw new Error('CITY_NOT_FOUND');
    }
    return await fetchWeatherOpenMeteo(matches[0], units);
  }

  throw new Error('INVALID_REQUEST');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Geocode / live city search
  app.get('/api/geocode', async (req, res) => {
    const q = validateCityQuery(req.query.q);
    if (!q || q.length < 2) {
      res.status(400).json({error: 'Please enter at least 2 characters to search a city.'});
      return;
    }

    const owKey = getOpenWeatherKey();
    try {
      if (owKey) {
        try {
          const results = await geocodeWithOpenWeather(q, owKey);
          res.json({results});
          return;
        } catch {
          // fallback to Open-Meteo geocoding
        }
      }
      const results = await geocodeWithOpenMeteo(q);
      res.json({results});
    } catch {
      res.status(502).json({error: 'Unable to reach location directory right now.'});
    }
  });

  // Main city weather endpoint
  app.get('/api/weather', async (req, res) => {
    const units = parseUnits(req.query.units);
    const coords = parseCoords(req.query.lat, req.query.lon);
    const city = validateCityQuery(req.query.city);
    const name = validateCityQuery(req.query.name) ?? undefined;
    const country = validateCityQuery(req.query.country) ?? undefined;
    const state = validateCityQuery(req.query.state) ?? undefined;

    if (!coords && !city) {
      res.status(400).json({error: 'Provide a valid city name or geographic coordinates.'});
      return;
    }

    try {
      const payload = await resolveAndFetchWeather(
        coords ? {coords, name, country, state} : {city: city ?? undefined},
        units,
      );
      res.json(payload);
    } catch (err) {
      if (err instanceof Error && err.message === 'CITY_NOT_FOUND') {
        res.status(404).json({error: `No weather station found for "${city}". Check spelling and try again.`});
        return;
      }
      res.status(502).json({error: 'Unable to retrieve live weather data right now.'});
    }
  });

  // Right-side saved locations batch summary
  app.get('/api/locations', async (req, res) => {
    const units = parseUnits(req.query.units);
    const rawCities = typeof req.query.cities === 'string' ? req.query.cities : '';
    const cityList = rawCities
      .split(',')
      .map((c) => c.trim())
      .filter((c) => c.length > 0 && c.length <= 80)
      .slice(0, 6);

    if (cityList.length === 0) {
      res.json({locations: []});
      return;
    }

    try {
      const settled = await Promise.allSettled(
        cityList.map((city) => resolveAndFetchWeather({city}, units)),
      );
      const locations: LocationCardSummary[] = [];
      for (const r of settled) {
        if (r.status === 'fulfilled') {
          const w = r.value;
          locations.push({
            name: w.location.name,
            country: w.location.country,
            lat: w.location.lat,
            lon: w.location.lon,
            temp: w.current.temp,
            tempMin: w.current.tempMin,
            tempMax: w.current.tempMax,
            humidity: w.current.humidity,
            windSpeed: w.current.windSpeed,
            conditionText: w.current.conditionDescription,
            iconKey: w.current.iconKey,
            localTimeLabel: w.location.localTimeLabel,
            units: w.units,
          });
        }
      }
      res.json({locations});
    } catch {
      res.status(502).json({error: 'Failed to load saved locations.'});
    }
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AETHER weather server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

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
  url.searchParams.set('forecast_days', '7');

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

  const formatSun = (iso: string | undefined) => {
    if (!iso || !iso.includes('T')) return '--:--';
    const [, tp] = iso.split('T');
    const [hh, mm] = tp.split(':').map(Number);
    const p = hh >= 12 ? 'PM' : 'AM';
    const h = hh % 12 === 0 ? 12 : hh % 12;
    return `${h}:${String(mm).padStart(2, '0')} ${p}`;
  };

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

  const daily: DailyForecastItem[] = data.daily.time.slice(0, 7).map((dateKey, idx) => {
    const {dayName, dateLabel} = formatDayAndDate(dateKey);
    const m = mapWmoCode(data.daily.weather_code[idx], true);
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
  if (params.coords) {
    const loc: GeoLocation = {
      name: params.name || 'Local Station',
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

  app.get('/api/geocode', async (req, res) => {
    const q = validateCityQuery(req.query.q);
    if (!q || q.length < 2) {
      res.status(400).json({error: 'Please enter at least 2 characters to search a city.'});
      return;
    }

    try {
      const results = await geocodeWithOpenMeteo(q);
      res.json({results});
    } catch {
      res.status(502).json({error: 'Unable to reach Open-Meteo location directory right now.'});
    }
  });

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
      res.status(502).json({error: 'Unable to retrieve live weather data from Open-Meteo.'});
    }
  });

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

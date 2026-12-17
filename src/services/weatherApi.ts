import type {
  GeoLocation,
  LocationCardSummary,
  TemperatureUnit,
  WeatherDashboardData,
} from '../types/weather.ts';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<GeoLocation[]> {
  const params = new URLSearchParams({q: query.trim()});
  const res = await fetch(`/api/geocode?${params.toString()}`, {signal});
  const data = await parseJsonOrThrow<{results: GeoLocation[]}>(res);
  return data.results;
}

export async function fetchCityWeather(
  city: string,
  units: TemperatureUnit,
  signal?: AbortSignal,
): Promise<WeatherDashboardData> {
  const params = new URLSearchParams({city: city.trim(), units});
  const res = await fetch(`/api/weather?${params.toString()}`, {signal});
  return parseJsonOrThrow<WeatherDashboardData>(res);
}

export async function fetchCoordsWeather(
  coords: {lat: number; lon: number; name?: string; country?: string; state?: string},
  units: TemperatureUnit,
  signal?: AbortSignal,
): Promise<WeatherDashboardData> {
  const params = new URLSearchParams({
    lat: String(coords.lat),
    lon: String(coords.lon),
    units,
  });
  if (coords.name) params.set('name', coords.name);
  if (coords.country) params.set('country', coords.country);
  if (coords.state) params.set('state', coords.state);
  const res = await fetch(`/api/weather?${params.toString()}`, {signal});
  return parseJsonOrThrow<WeatherDashboardData>(res);
}

export async function fetchLocationCards(
  cities: string[],
  units: TemperatureUnit,
  signal?: AbortSignal,
): Promise<LocationCardSummary[]> {
  if (cities.length === 0) return [];
  const params = new URLSearchParams({
    cities: cities.join(','),
    units,
  });
  const res = await fetch(`/api/locations?${params.toString()}`, {signal});
  const data = await parseJsonOrThrow<{locations: LocationCardSummary[]}>(res);
  return data.locations;
}

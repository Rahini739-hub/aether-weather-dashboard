import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Compass,
  Droplets,
  Eye,
  Gauge,
  LocateFixed,
  MapPin,
  Pin,
  Search,
  Sunrise,
  Sunset,
  Wind,
  X,
} from 'lucide-react';
import {FloatingNav, type NavSection} from './components/FloatingNav.tsx';
import {WeatherIcon} from './components/WeatherIcon.tsx';
import {
  fetchCityWeather,
  fetchCoordsWeather,
  fetchLocationCards,
  searchCities,
} from './services/weatherApi.ts';
import type {
  GeoLocation,
  LocationCardSummary,
  TemperatureUnit,
  WeatherDashboardData,
} from './types/weather.ts';

const DEFAULT_PINNED_CITIES = ['Zurich', 'Reykjavik', 'Tokyo', 'Vancouver'];
const STORAGE_PINNED_KEY = 'aether_pinned_cities_v1';
const STORAGE_UNIT_KEY = 'aether_units_v1';
const STORAGE_ACTIVE_CITY_KEY = 'aether_active_city_v1';

const BG_LANDSCAPE_URL = '/src/assets/images/aether_peaceful_hills_sky_1797525860401.jpg';

function loadInitialPinned(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_PINNED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.every((v) => typeof v === 'string')) {
        return parsed.slice(0, 5);
      }
    }
  } catch {
    // ignore storage read errors
  }
  return DEFAULT_PINNED_CITIES;
}

function loadInitialUnits(): TemperatureUnit {
  try {
    const raw = localStorage.getItem(STORAGE_UNIT_KEY);
    if (raw === 'imperial' || raw === 'metric') return raw;
  } catch {
    // ignore
  }
  return 'metric';
}

function loadInitialCity(): string {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_CITY_KEY);
    if (raw && raw.trim().length > 0) return raw.trim();
  } catch {
    // ignore
  }
  return 'Zurich';
}

function formatWindCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export default function App() {
  const [units, setUnits] = useState<TemperatureUnit>(loadInitialUnits);
  const [activeCity, setActiveCity] = useState<string>(loadInitialCity);
  const [pinnedCities, setPinnedCities] = useState<string[]>(loadInitialPinned);

  const [weather, setWeather] = useState<WeatherDashboardData | null>(null);
  const [locationCards, setLocationCards] = useState<LocationCardSummary[]>([]);

  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(true);
  const [isLoadingLocations, setIsLoadingLocations] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [forecastMode, setForecastMode] = useState<'hourly' | 'daily'>('hourly');
  const [selectedHourIdx, setSelectedHourIdx] = useState<number>(0);

  // Search state
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchValidationError, setSearchValidationError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GeoLocation[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [isSearchingSuggestions, setIsSearchingSuggestions] = useState<boolean>(false);
  const [isLocatingUser, setIsLocatingUser] = useState<boolean>(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const locationsSectionRef = useRef<HTMLElement | null>(null);
  const forecastSectionRef = useRef<HTMLElement | null>(null);

  const speedUnit = units === 'metric' ? 'km/h' : 'mph';

  const loadWeatherByCity = useCallback(
    async (cityName: string, unitChoice: TemperatureUnit) => {
      setIsLoadingWeather(true);
      setErrorMessage(null);
      try {
        const data = await fetchCityWeather(cityName, unitChoice);
        setWeather(data);
        setActiveCity(data.location.name);
        setSelectedHourIdx(0);
        try {
          localStorage.setItem(STORAGE_ACTIVE_CITY_KEY, data.location.name);
        } catch {
          // ignore
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch live weather.';
        setErrorMessage(msg);
      } finally {
        setIsLoadingWeather(false);
      }
    },
    [],
  );

  const loadWeatherByCoords = useCallback(
    async (
      coords: {lat: number; lon: number; name?: string; country?: string; state?: string},
      unitChoice: TemperatureUnit,
    ) => {
      setIsLoadingWeather(true);
      setErrorMessage(null);
      try {
        const data = await fetchCoordsWeather(coords, unitChoice);
        setWeather(data);
        setActiveCity(data.location.name);
        setSelectedHourIdx(0);
        try {
          localStorage.setItem(STORAGE_ACTIVE_CITY_KEY, data.location.name);
        } catch {
          // ignore
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch live weather.';
        setErrorMessage(msg);
      } finally {
        setIsLoadingWeather(false);
      }
    },
    [],
  );

  const loadPinnedSummaries = useCallback(
    async (cities: string[], unitChoice: TemperatureUnit) => {
      if (cities.length === 0) {
        setLocationCards([]);
        setIsLoadingLocations(false);
        return;
      }
      setIsLoadingLocations(true);
      try {
        const cards = await fetchLocationCards(cities, unitChoice);
        setLocationCards(cards);
      } catch {
        // keep previous cards if transient error
      } finally {
        setIsLoadingLocations(false);
      }
    },
    [],
  );

  // Initial load + unit changes
  useEffect(() => {
    void loadWeatherByCity(activeCity, units);
  }, [units]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void loadPinnedSummaries(pinnedCities, units);
  }, [pinnedCities, units, loadPinnedSummaries]);

  // Persist pinned cities & units
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PINNED_KEY, JSON.stringify(pinnedCities));
    } catch {
      // ignore
    }
  }, [pinnedCities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_UNIT_KEY, units);
    } catch {
      // ignore
    }
  }, [units]);

  // Autocomplete debounce
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearchingSuggestions(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingSuggestions(true);
      try {
        const res = await searchCities(trimmed, controller.signal);
        setSuggestions(res);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingSuggestions(false);
        }
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchInput]);

  // Close suggestions on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavSelect = (section: NavSection) => {
    setActiveSection(section);
    if (section === 'forecast') {
      setForecastMode('daily');
      forecastSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    } else if (section === 'overview') {
      setForecastMode('hourly');
    } else if (section === 'locations') {
      locationsSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  };

  const handleToggleUnits = () => {
    setUnits((prev) => (prev === 'metric' ? 'imperial' : 'metric'));
  };

  const handleRefresh = () => {
    if (weather) {
      void loadWeatherByCoords(
        {
          lat: weather.location.lat,
          lon: weather.location.lon,
          name: weather.location.name,
          country: weather.location.country,
          state: weather.location.state,
        },
        units,
      );
    } else {
      void loadWeatherByCity(activeCity, units);
    }
    void loadPinnedSummaries(pinnedCities, units);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) {
      setSearchValidationError('Please enter a city name to search.');
      return;
    }
    if (cleaned.length < 2) {
      setSearchValidationError('Enter at least 2 characters for city search.');
      return;
    }
    if (!/^[a-zA-ZÀ-ÿ0-9\s,.'-]+$/.test(cleaned)) {
      setSearchValidationError('City name contains unsupported characters.');
      return;
    }
    setSearchValidationError(null);
    setShowSuggestions(false);
    await loadWeatherByCity(cleaned, units);
  };

  const handlePickSuggestion = async (loc: GeoLocation) => {
    setSearchInput(`${loc.name}${loc.country ? `, ${loc.country}` : ''}`);
    setSearchValidationError(null);
    setShowSuggestions(false);
    await loadWeatherByCoords(
      {
        lat: loc.lat,
        lon: loc.lon,
        name: loc.name,
        country: loc.country,
        state: loc.state,
      },
      units,
    );
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage('Geolocation is not supported in this browser.');
      return;
    }
    setIsLocatingUser(true);
    setErrorMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await loadWeatherByCoords(
          {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            name: 'Local Station',
          },
          units,
        );
        setIsLocatingUser(false);
      },
      () => {
        setIsLocatingUser(false);
        setErrorMessage('Location permission declined. Search any city above instead.');
      },
      {timeout: 8000},
    );
  };

  const isCurrentCityPinned = useMemo(() => {
    if (!weather) return false;
    return pinnedCities.some(
      (c) => c.toLowerCase() === weather.location.name.toLowerCase(),
    );
  }, [pinnedCities, weather]);

  const handleTogglePinCurrent = () => {
    if (!weather) return;
    const cityName = weather.location.name;
    setPinnedCities((prev) => {
      const exists = prev.some((c) => c.toLowerCase() === cityName.toLowerCase());
      if (exists) {
        return prev.filter((c) => c.toLowerCase() !== cityName.toLowerCase());
      }
      return [cityName, ...prev].slice(0, 5);
    });
  };

  const handleRemovePinnedCity = (cityName: string) => {
    setPinnedCities((prev) => prev.filter((c) => c.toLowerCase() !== cityName.toLowerCase()));
  };

  // Compute 5-day min/max bounds for temperature range bars
  const weeklyRange = useMemo(() => {
    if (!weather || weather.daily.length === 0) return {min: 0, max: 30};
    const min = Math.min(...weather.daily.map((d) => d.tempMin));
    const max = Math.max(...weather.daily.map((d) => d.tempMax));
    return {min, max: max === min ? min + 1 : max};
  }, [weather]);

  const activeHour = weather?.hourly[selectedHourIdx] ?? weather?.hourly[0] ?? null;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#0c1c20] text-slate-50 selection:bg-slate-200 selection:text-slate-900">
      {/* Peaceful Cinematic Weather Landscape Backdrop (No Thunder / No Storm) */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#21454d] via-[#4a7482] to-[#1b3629]"
        />
        <img
          src={BG_LANDSCAPE_URL}
          alt="Peaceful rolling green hills under a soft cloudy blue sky"
          referrerPolicy="no-referrer"
          className="animate-cloud-slow w-full h-full object-cover object-center opacity-95"
        />
        {/* Subtle drifting atmospheric mist & cloud veil */}
        <div
          className="animate-cloud-mist absolute -inset-x-12 top-0 h-[55%] rounded-full blur-3xl opacity-30"
          style={{
            background:
              'radial-gradient(ellipse at 35% 30%, rgba(226, 238, 244, 0.48), rgba(143, 180, 196, 0.14) 55%, transparent 78%)',
          }}
        />
        {/* Measured contrast scrim for crisp Telma typography legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#071317]/62 via-[#09181d]/34 to-[#071317]/78" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071317]/55 via-transparent to-[#071317]/52" />
      </div>

      {/* Main Layout Container */}
      <div className="relative z-10 min-h-screen flex flex-col justify-between px-4 sm:px-6 lg:pl-28 lg:pr-8 py-5 sm:py-6 max-w-[1540px] mx-auto gap-5">
        {/* Floating Vertical Glass Navigation Bar */}
        <FloatingNav
          activeSection={activeSection}
          onSelectSection={handleNavSelect}
          units={units}
          onToggleUnits={handleToggleUnits}
          onRefresh={handleRefresh}
          isRefreshing={isLoadingWeather || isLoadingLocations}
        />

        {/* Top Header & Welcome Section + Live Search */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
          <div className="space-y-1 min-w-0">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-xl sm:text-2xl font-bold tracking-[0.2em] leading-none text-white whitespace-nowrap shrink-0">
                AETHER
              </span>
              <span className="text-xs sm:text-sm font-normal tracking-wide text-slate-200/75 truncate">
                Atmospheric Forecast
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-slate-100/90 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Welcome back</span>
              <span aria-hidden="true" className="text-slate-300/60">·</span>
              <span className="font-medium text-white">
                {weather ? `${weather.location.name}, ${weather.location.country}` : activeCity}
              </span>
              {weather && (
                <>
                  <span aria-hidden="true" className="text-slate-300/60">·</span>
                  <span className="text-slate-200/85 tabular-nums">
                    {weather.location.localDateLabel}
                  </span>
                  <span aria-hidden="true" className="text-slate-300/60">·</span>
                  <span className="text-slate-200/85 tabular-nums">
                    {weather.location.localTimeLabel}
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Search Bar & Liquid Metal Controls */}
          <div ref={searchContainerRef} className="relative w-full md:w-auto md:min-w-[430px] lg:min-w-[470px]">
            <form
              onSubmit={handleSearchSubmit}
              noValidate
              className="aether-glass-soft rounded-full p-1.5 pl-4 flex items-center gap-2"
            >
              <Search className="w-4 h-4 text-slate-300/80 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchValidationError(null);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Search city or region..."
                aria-label="Search city weather"
                className="w-full bg-transparent text-sm sm:text-[15px] text-white placeholder:text-slate-300/65 focus:outline-none min-w-0"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSuggestions([]);
                    setSearchValidationError(null);
                  }}
                  aria-label="Clear search"
                  className="p-1.5 rounded-full text-slate-300/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={isLocatingUser}
                title="Use current location"
                aria-label="Use current GPS location"
                className="liquid-metal-dark-btn px-3 py-2 rounded-full text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <LocateFixed className={`w-3.5 h-3.5 ${isLocatingUser ? 'animate-pulse' : ''}`} />
                <span className="hidden sm:inline">Locate</span>
              </button>

              <button
                type="submit"
                className="liquid-metal-btn px-4 py-2 rounded-full text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Search Validation Message */}
            {searchValidationError && (
              <p role="alert" className="mt-1.5 pl-4 text-xs text-amber-200 font-medium">
                {searchValidationError}
              </p>
            )}

            {/* Autocomplete Dropdown */}
            {showSuggestions && searchInput.trim().length >= 2 && (suggestions.length > 0 || isSearchingSuggestions) && (
              <div className="aether-glass absolute left-0 right-0 mt-2 rounded-2xl p-1.5 z-40 max-h-64 overflow-y-auto aether-scroll">
                {isSearchingSuggestions && suggestions.length === 0 ? (
                  <div className="px-3.5 py-2.5 text-xs text-slate-300">Searching locations...</div>
                ) : (
                  suggestions.map((loc) => (
                    <button
                      key={`${loc.name}-${loc.lat}-${loc.lon}`}
                      type="button"
                      onClick={() => void handlePickSuggestion(loc)}
                      className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-sky-200/85 shrink-0" />
                        <span className="text-sm text-white truncate">
                          {loc.name}
                          {loc.state ? `, ${loc.state}` : ''}
                        </span>
                      </span>
                      <span className="text-xs text-slate-300/80 shrink-0">{loc.country}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        {/* Live API Error Banner (Non-intrusive, dismissible) */}
        {errorMessage && (
          <div
            role="alert"
            className="aether-glass-soft rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border-amber-200/35"
          >
            <p className="text-sm text-amber-100">{errorMessage}</p>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="liquid-metal-dark-btn px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Center Main Grid: Left (Headline + Main Temperature Card) | Right (Location Weather Cards) */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch flex-1">
          {/* Left-Center Primary Weather Stage */}
          <section className="lg:col-span-8 flex flex-col justify-between gap-5">
            {/* Main Weather Headline Placement */}
            <div className="pt-1 sm:pt-2 space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-sky-100/85 tracking-wide">
                <MapPin className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                <span>
                  {weather
                    ? `${weather.location.name}${weather.location.state ? `, ${weather.location.state}` : ''}, ${weather.location.country}`
                    : 'Loading station...'}
                </span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="capitalize">
                  {weather?.current.conditionDescription ?? 'Fetching atmosphere'}
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.5rem] font-semibold leading-[1.06] tracking-[-0.025em] text-white text-balance drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)]">
                {isLoadingWeather && !weather
                  ? 'Reading Atmospheric Conditions'
                  : weather?.current.conditionHeadline ?? 'Calm Atmospheric Sky'}
              </h1>
            </div>

            {/* Main Temperature Glass Card */}
            <div className="aether-glass rounded-[30px] p-5 sm:p-7 flex flex-col justify-between gap-6">
              {isLoadingWeather && !weather ? (
                <div className="animate-pulse space-y-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="h-20 w-40 bg-white/10 rounded-2xl" />
                    <div className="h-16 w-16 bg-white/10 rounded-full" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10">
                    <div className="h-14 bg-white/10 rounded-xl" />
                    <div className="h-14 bg-white/10 rounded-xl" />
                    <div className="h-14 bg-white/10 rounded-xl" />
                    <div className="h-14 bg-white/10 rounded-xl" />
                  </div>
                </div>
              ) : weather ? (
                <>
                  {/* Top Temperature Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div className="flex items-center gap-5 sm:gap-7">
                      <div className="font-display text-[4.5rem] sm:text-[5.5rem] leading-none font-semibold tracking-[-0.03em] text-white tabular-nums">
                        {weather.current.temp}°
                      </div>

                      <div className="space-y-1">
                        <div className="text-base sm:text-lg font-medium text-white capitalize">
                          {weather.current.conditionDescription}
                        </div>
                        <div className="text-sm text-slate-200/85 tabular-nums flex flex-wrap items-center gap-x-2">
                          <span>Feels like {weather.current.feelsLike}°</span>
                          <span aria-hidden="true" className="text-white/40">·</span>
                          <span>High {weather.current.tempMax}°</span>
                          <span aria-hidden="true" className="text-white/40">·</span>
                          <span>Low {weather.current.tempMin}°</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-start sm:self-center">
                      <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/12">
                        <WeatherIcon iconKey={weather.current.iconKey} className="w-14 h-14 sm:w-16 sm:h-16" />
                      </div>
                    </div>
                  </div>

                  {/* Action Strip with Liquid Metal Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleTogglePinCurrent}
                        className="liquid-metal-btn px-4 py-2 rounded-full text-xs sm:text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span>{isCurrentCityPinned ? 'Pinned to Locations' : 'Pin City'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setForecastMode((m) => (m === 'hourly' ? 'daily' : 'hourly'))
                        }
                        className="liquid-metal-dark-btn px-4 py-2 rounded-full text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {forecastMode === 'hourly' ? 'View 7-Day Outlook' : 'View Hourly Timeline'}
                      </button>
                    </div>

                    <div className="text-xs text-slate-200/80 flex items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Sunrise className="w-3.5 h-3.5 text-amber-200/90" aria-hidden="true" />
                        {weather.current.sunriseLabel}
                      </span>
                      <span aria-hidden="true" className="text-white/35">/</span>
                      <span className="inline-flex items-center gap-1.5">
                        <Sunset className="w-3.5 h-3.5 text-sky-200/90" aria-hidden="true" />
                        {weather.current.sunsetLabel}
                      </span>
                    </div>
                  </div>

                  {/* Hairline Divider + Atmospheric Metrics Row */}
                  <div className="pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300/80">
                        <Droplets className="w-3.5 h-3.5 text-sky-200/90" aria-hidden="true" />
                        <span>Humidity</span>
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-medium tracking-[-0.015em] text-white tabular-nums">
                        {weather.current.humidity}%
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300/80">
                        <Wind className="w-3.5 h-3.5 text-sky-200/90" aria-hidden="true" />
                        <span>Wind Speed</span>
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-medium tracking-[-0.015em] text-white tabular-nums">
                        {weather.current.windSpeed}{' '}
                        <span className="font-body text-sm text-slate-300/85 font-normal">{speedUnit}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300/80">
                        <Eye className="w-3.5 h-3.5 text-sky-200/90" aria-hidden="true" />
                        <span>Visibility</span>
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-medium tracking-[-0.015em] text-white tabular-nums">
                        {weather.current.visibilityKm}{' '}
                        <span className="font-body text-sm text-slate-300/85 font-normal">km</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300/80">
                        <Gauge className="w-3.5 h-3.5 text-sky-200/90" aria-hidden="true" />
                        <span>Pressure</span>
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-medium tracking-[-0.015em] text-white tabular-nums">
                        {weather.current.pressure}{' '}
                        <span className="font-body text-sm text-slate-300/85 font-normal">hPa</span>
                      </div>
                    </div>
                  </div>

                  {/* Extended Atmosphere Telemetry Row when Atmosphere Nav Icon is active */}
                  {activeSection === 'atmosphere' && (
                    <div className="pt-4 border-t border-white/12 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10">
                        <span className="text-slate-300/85 flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                          Wind Bearing
                        </span>
                        <span className="text-white font-medium tabular-nums">
                          {formatWindCompass(weather.current.windDeg)} ({weather.current.windDeg}°)
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10">
                        <span className="text-slate-300/85">Cloud Cover</span>
                        <span className="text-white font-medium tabular-nums">
                          {weather.current.cloudsPct}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10 col-span-2 sm:col-span-1">
                        <span className="text-slate-300/85">Peak UV Index</span>
                        <span className="text-white font-medium tabular-nums">
                          {weather.current.uvi !== null ? weather.current.uvi : 'Moderate'}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </section>

          {/* Right-Side Location Weather Cards */}
          <aside
            ref={locationsSectionRef}
            aria-label="Saved Locations Weather"
            className="lg:col-span-4 flex flex-col justify-between gap-3.5"
          >
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold tracking-[-0.015em] text-white">
                  Other Locations
                </h2>
                <p className="text-xs text-slate-200/75">
                  Select a city to inspect live conditions
                </p>
              </div>
              {weather && !isCurrentCityPinned && (
                <button
                  type="button"
                  onClick={handleTogglePinCurrent}
                  className="liquid-metal-btn px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  + Pin {weather.location.name}
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3 flex-1 justify-between">
              {isLoadingLocations && locationCards.length === 0 ? (
                Array.from({length: 4}).map((_, idx) => (
                  <div
                    key={idx}
                    className="aether-glass-soft rounded-[24px] p-4 h-[88px] animate-pulse"
                  />
                ))
              ) : locationCards.length === 0 ? (
                <div className="aether-glass-soft rounded-[24px] p-6 text-center space-y-3 flex flex-col items-center justify-center flex-1">
                  <p className="text-sm text-slate-200/85">No pinned locations right now.</p>
                  <button
                    type="button"
                    onClick={() => setPinnedCities(DEFAULT_PINNED_CITIES)}
                    className="liquid-metal-btn px-4 py-2 rounded-full text-xs cursor-pointer"
                  >
                    Restore Featured Cities
                  </button>
                </div>
              ) : (
                locationCards.map((card) => {
                  const isSelected =
                    weather?.location.name.toLowerCase() === card.name.toLowerCase();
                  return (
                    <div
                      key={`${card.name}-${card.country}`}
                      className={`group relative aether-glass-soft rounded-[24px] p-4 transition-all duration-200 ${
                        isSelected
                          ? 'ring-1 ring-white/55 bg-white/[0.12]'
                          : 'hover:bg-white/[0.08] hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void loadWeatherByCoords(
                            {
                              lat: card.lat,
                              lon: card.lon,
                              name: card.name,
                              country: card.country,
                            },
                            units,
                          )
                        }
                        className="w-full text-left flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-xl"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-medium text-white truncate">
                              {card.name}
                            </span>
                            <span className="text-xs text-slate-300/75 shrink-0">
                              {card.country}
                            </span>
                          </div>
                          <div className="text-xs text-slate-200/80 flex items-center gap-1.5 truncate">
                            <span className="tabular-nums">{card.localTimeLabel}</span>
                            <span aria-hidden="true" className="text-white/40">·</span>
                            <span className="capitalize truncate">{card.conditionText}</span>
                          </div>
                          <div className="text-[11px] text-slate-300/75 tabular-nums pt-0.5 flex items-center gap-2.5">
                            <span>Humidity {card.humidity}%</span>
                            <span aria-hidden="true" className="text-white/30">·</span>
                            <span>Wind {card.windSpeed} {speedUnit}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 pr-3">
                          <WeatherIcon iconKey={card.iconKey} className="w-9 h-9" />
                          <span className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.02em] text-white tabular-nums">
                            {card.temp}°
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemovePinnedCity(card.name)}
                        aria-label={`Remove ${card.name} from pinned locations`}
                        title={`Remove ${card.name}`}
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/35 hover:bg-black/60 text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </main>

        {/* Bottom Hourly Forecast Arrangement (with 7-Day Forecast toggle) */}
        <section
          ref={forecastSectionRef}
          aria-label="Hourly and 7-Day Weather Forecast"
          className="aether-glass rounded-[28px] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-base sm:text-lg font-semibold tracking-[-0.015em] text-white">
                {forecastMode === 'hourly' ? 'Hourly Forecast' : 'Seven-Day Forecast'}
              </h2>
              {activeHour && forecastMode === 'hourly' && (
                <span className="hidden sm:inline text-xs text-slate-200/80 tabular-nums">
                  {activeHour.timeLabel} · {activeHour.conditionText} · Rain chance {activeHour.popPct}%
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-full bg-black/25 border border-white/12">
              <button
                type="button"
                onClick={() => {
                  setForecastMode('hourly');
                  setActiveSection('overview');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                  forecastMode === 'hourly'
                    ? 'liquid-metal-btn'
                    : 'text-slate-200/85 hover:text-white transition-colors'
                }`}
              >
                Hourly
              </button>
              <button
                type="button"
                onClick={() => {
                  setForecastMode('daily');
                  setActiveSection('forecast');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                  forecastMode === 'daily'
                    ? 'liquid-metal-btn'
                    : 'text-slate-200/85 hover:text-white transition-colors'
                }`}
              >
                7-Day
              </button>
            </div>
          </div>

          {/* Hourly Forecast Horizontal Strip */}
          {forecastMode === 'hourly' ? (
            <div className="flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto pb-1 aether-scroll">
              {isLoadingWeather && !weather
                ? Array.from({length: 8}).map((_, idx) => (
                    <div
                      key={idx}
                      className="min-w-[92px] flex-1 h-[126px] rounded-2xl bg-white/[0.06] animate-pulse"
                    />
                  ))
                : weather?.hourly.map((slot, idx) => {
                    const isActiveHour = idx === selectedHourIdx;
                    return (
                      <button
                        key={slot.timeIso}
                        type="button"
                        onClick={() => setSelectedHourIdx(idx)}
                        className={`min-w-[92px] sm:min-w-[100px] flex-1 rounded-2xl px-3 py-3 flex flex-col items-center justify-between gap-2 transition-all duration-200 cursor-pointer border ${
                          isActiveHour
                            ? 'bg-white/[0.15] border-white/45 shadow-[0_8px_20px_rgba(0,0,0,0.22)]'
                            : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10'
                        }`}
                      >
                        <span className="text-xs font-medium text-slate-200/90 tabular-nums whitespace-nowrap">
                          {slot.timeLabel}
                        </span>
                        <WeatherIcon iconKey={slot.iconKey} className="w-8 h-8" />
                        <span className="font-display text-lg font-semibold tracking-[-0.02em] text-white tabular-nums">
                          {slot.temp}°
                        </span>
                        <span className="text-[11px] text-sky-200/80 tabular-nums whitespace-nowrap">
                          {slot.popPct > 0 ? `${slot.popPct}% rain` : `${slot.windSpeed} ${speedUnit}`}
                        </span>
                      </button>
                    );
                  })}
            </div>
          ) : (
            /* 7-Day Extended Forecast Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {weather?.daily.map((day) => {
                const span = weeklyRange.max - weeklyRange.min;
                const leftPct = ((day.tempMin - weeklyRange.min) / span) * 100;
                const widthPct = Math.max(12, ((day.tempMax - day.tempMin) / span) * 100);
                return (
                  <div
                    key={day.dateIso}
                    className="rounded-2xl px-4 py-3.5 bg-white/[0.05] border border-white/12 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-white">{day.dayName}</div>
                        <div className="text-xs text-slate-300/80 tabular-nums">{day.dateLabel}</div>
                      </div>
                      <WeatherIcon iconKey={day.iconKey} className="w-9 h-9 shrink-0" />
                    </div>

                    <div className="text-xs text-slate-200/85 capitalize truncate">
                      {day.conditionText}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-display text-slate-300/90 font-medium">{day.tempMin}°</span>
                        <span className="font-display text-white font-semibold">{day.tempMax}°</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden relative">
                        <div
                          className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-300/85 via-slate-100 to-amber-200/90"
                          style={{
                            left: `${Math.max(0, Math.min(88, leftPct))}%`,
                            width: `${Math.min(100 - Math.max(0, leftPct), widthPct)}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300/75 tabular-nums pt-0.5">
                        <span>Rain {day.popPct}%</span>
                        <span>Wind {day.windSpeed} {speedUnit}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Quiet Footer with Open-Meteo Attribution */}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1 text-xs text-slate-200/70">
          <span>AETHER Atmospheric Dashboard</span>
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors underline underline-offset-4 decoration-white/30"
          >
            Weather data by Open-Meteo
          </a>
        </footer>
      </div>
    </div>
  );
}

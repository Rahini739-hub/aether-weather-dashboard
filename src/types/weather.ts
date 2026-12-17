export type TemperatureUnit = 'metric' | 'imperial';

export type WeatherIconKey =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'mist'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'breeze';

export interface GeoLocation {
  name: string;
  country: string;
  state?: string;
  lat: number;
  lon: number;
}

export interface HourlyForecastItem {
  timeIso: string;
  timeLabel: string;
  temp: number;
  conditionText: string;
  iconKey: WeatherIconKey;
  popPct: number;
  windSpeed: number;
  humidity: number;
}

export interface DailyForecastItem {
  dateIso: string;
  dayName: string;
  dateLabel: string;
  tempMin: number;
  tempMax: number;
  conditionText: string;
  iconKey: WeatherIconKey;
  popPct: number;
  windSpeed: number;
  humidity: number;
}

export interface WeatherDashboardData {
  provider: 'openweather' | 'open-meteo';
  units: TemperatureUnit;
  location: {
    name: string;
    country: string;
    state?: string;
    lat: number;
    lon: number;
    localTimeLabel: string;
    localDateLabel: string;
  };
  current: {
    temp: number;
    feelsLike: number;
    tempMin: number;
    tempMax: number;
    humidity: number;
    windSpeed: number;
    windDeg: number;
    pressure: number;
    visibilityKm: number;
    cloudsPct: number;
    uvi: number | null;
    conditionHeadline: string;
    conditionDescription: string;
    iconKey: WeatherIconKey;
    isDay: boolean;
    sunriseLabel: string;
    sunsetLabel: string;
  };
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
}

export interface LocationCardSummary {
  name: string;
  country: string;
  lat: number;
  lon: number;
  temp: number;
  tempMin: number;
  tempMax: number;
  humidity: number;
  windSpeed: number;
  conditionText: string;
  iconKey: WeatherIconKey;
  localTimeLabel: string;
  units: TemperatureUnit;
}

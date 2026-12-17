import React from 'react';
import type {WeatherIconKey} from '../types/weather.ts';

interface WeatherIconProps {
  iconKey: WeatherIconKey;
  className?: string;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({iconKey, className = 'w-8 h-8'}) => {
  switch (iconKey) {
    case 'clear-day':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="aetherSun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF7D6" />
              <stop offset="65%" stopColor="#FCD34D" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="14" fill="url(#aetherSun)" />
          <g stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" opacity="0.9">
            <line x1="32" y1="7" x2="32" y2="12" />
            <line x1="32" y1="52" x2="32" y2="57" />
            <line x1="7" y1="32" x2="12" y2="32" />
            <line x1="52" y1="32" x2="57" y2="32" />
            <line x1="14.3" y1="14.3" x2="17.9" y2="17.9" />
            <line x1="46.1" y1="46.1" x2="49.7" y2="49.7" />
            <line x1="49.7" y1="14.3" x2="46.1" y2="17.9" />
            <line x1="17.9" y1="46.1" x2="14.3" y2="49.7" />
          </g>
        </svg>
      );

    case 'clear-night':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="aetherMoon" x1="16" y1="12" x2="48" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>
          <path
            d="M42.5 39.2A16.5 16.5 0 0 1 24.8 14a16.5 16.5 0 1 0 23.7 23.7 16.4 16.4 0 0 1-6 1.5Z"
            fill="url(#aetherMoon)"
          />
          <circle cx="46" cy="18" r="1.8" fill="#E2E8F0" opacity="0.85" />
          <circle cx="51" cy="26" r="1.2" fill="#CBD5E1" opacity="0.7" />
        </svg>
      );

    case 'partly-cloudy-day':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="aetherPartSun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FBBF24" />
            </radialGradient>
            <linearGradient id="aetherCloudLight" x1="14" y1="26" x2="52" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.86" />
            </linearGradient>
          </defs>
          <circle cx="23" cy="24" r="10" fill="url(#aetherPartSun)" />
          <path
            d="M21 48h26a9 9 0 0 0 1.4-17.9A13 13 0 0 0 23.5 27a10.5 10.5 0 0 0-2.5 21Z"
            fill="url(#aetherCloudLight)"
          />
        </svg>
      );

    case 'partly-cloudy-night':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M31.5 28.5A11 11 0 0 1 20 12a11 11 0 1 0 15.8 15.8 11 11 0 0 1-4.3.7Z"
            fill="#CBD5E1"
          />
          <path
            d="M21 48h26a9 9 0 0 0 1.4-17.9A13 13 0 0 0 23.5 27a10.5 10.5 0 0 0-2.5 21Z"
            fill="#E2E8F0"
            fillOpacity="0.9"
          />
        </svg>
      );

    case 'mist':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 36h27a8 8 0 0 0 1.2-15.9A12 12 0 0 0 24 18a9.5 9.5 0 0 0-5 18Z"
            fill="#E2E8F0"
            fillOpacity="0.82"
          />
          <g stroke="#CBD5E1" strokeWidth="2.6" strokeLinecap="round" opacity="0.85">
            <line x1="14" y1="43" x2="48" y2="43" />
            <line x1="20" y1="49" x2="52" y2="49" />
          </g>
        </svg>
      );

    case 'drizzle':
    case 'rain':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 39h28a8.5 8.5 0 0 0 1.3-16.9A12.5 12.5 0 0 0 23 19.5a10 10 0 0 0-5 19.5Z"
            fill="#E2E8F0"
            fillOpacity="0.92"
          />
          <g stroke="#93C5FD" strokeWidth="2.4" strokeLinecap="round">
            <line x1="23" y1="45" x2="20" y2="52" />
            <line x1="33" y1="45" x2="30" y2="52" />
            <line x1="43" y1="45" x2="40" y2="52" />
          </g>
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 38h28a8.5 8.5 0 0 0 1.3-16.9A12.5 12.5 0 0 0 23 18.5a10 10 0 0 0-5 19.5Z"
            fill="#F1F5F9"
            fillOpacity="0.94"
          />
          <g fill="#E0F2FE">
            <circle cx="23" cy="47" r="2.2" />
            <circle cx="32" cy="51" r="2.2" />
            <circle cx="41" cy="47" r="2.2" />
          </g>
        </svg>
      );

    case 'cloudy':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="aetherOvercast" x1="12" y1="20" x2="54" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          <path
            d="M27 25a10.5 10.5 0 0 1 19.9-2.8A7.5 7.5 0 0 1 53 36.5H27"
            fill="#CBD5E1"
            fillOpacity="0.55"
          />
          <path
            d="M18 46h28a9 9 0 0 0 1.4-17.9A13 13 0 0 0 22.5 25.5a10.5 10.5 0 0 0-4.5 20.5Z"
            fill="url(#aetherOvercast)"
          />
        </svg>
      );
  }
};

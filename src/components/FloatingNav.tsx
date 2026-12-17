import React from 'react';
import {CalendarDays, Compass, MapPin, RefreshCw, Wind} from 'lucide-react';
import type {TemperatureUnit} from '../types/weather.ts';

export type NavSection = 'overview' | 'forecast' | 'atmosphere' | 'locations';

interface FloatingNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  units: TemperatureUnit;
  onToggleUnits: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const NAV_ITEMS: Array<{id: NavSection; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'overview', label: 'Weather Overview', icon: Compass},
  {id: 'forecast', label: '7-Day Forecast', icon: CalendarDays},
  {id: 'atmosphere', label: 'Atmosphere & Wind', icon: Wind},
  {id: 'locations', label: 'Saved Locations', icon: MapPin},
];

export const FloatingNav: React.FC<FloatingNavProps> = ({
  activeSection,
  onSelectSection,
  units,
  onToggleUnits,
  onRefresh,
  isRefreshing,
}) => {
  return (
    <aside
      aria-label="Floating Dashboard Navigation"
      className="aether-glass-nav z-30 flex lg:flex-col items-center justify-between lg:justify-center gap-2.5 lg:gap-4 px-3.5 py-2.5 lg:px-3 lg:py-5 rounded-full lg:rounded-[40px] w-fit mx-auto lg:mx-0 lg:fixed lg:left-6 lg:top-1/2 lg:-translate-y-1/2"
    >
      {/* Minimal Aether emblem */}
      <div
        className="hidden lg:flex w-11 h-11 rounded-full items-center justify-center border border-white/25 bg-white/5 text-white/90 font-display text-sm font-bold tracking-wider select-none mb-1"
        title="AETHER"
      >
        Æ
      </div>

      {/* Circular minimal navigation icons */}
      <nav className="flex lg:flex-col items-center gap-2 lg:gap-3">
        {NAV_ITEMS.map(({id, label, icon: Icon}) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSection(id)}
              title={label}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                isActive
                  ? 'liquid-metal-btn'
                  : 'bg-white/[0.06] hover:bg-white/[0.14] text-slate-200/85 hover:text-white border border-white/15 transition-all duration-200 hover:scale-105'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
            </button>
          );
        })}
      </nav>

      <div className="hidden lg:block w-7 h-px bg-white/15 my-1" aria-hidden="true" />

      {/* Bottom utility liquid-metal circular buttons */}
      <div className="flex lg:flex-col items-center gap-2 lg:gap-2.5">
        <button
          type="button"
          onClick={onToggleUnits}
          title={`Switch to ${units === 'metric' ? 'Fahrenheit (°F)' : 'Celsius (°C)'}`}
          aria-label={`Current unit ${units === 'metric' ? 'Celsius' : 'Fahrenheit'}. Click to switch`}
          className="liquid-metal-dark-btn w-11 h-11 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {units === 'metric' ? '°C' : '°F'}
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Refresh live weather"
          aria-label="Refresh live weather"
          className="w-11 h-11 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.14] text-slate-200/85 hover:text-white border border-white/15 transition-all duration-200 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </aside>
  );
};

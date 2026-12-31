'use client';

import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  CloudRain,
  Flower2,
  Leaf,
  Snowflake,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useAmbient,
  type AmbientIntensity,
  type AmbientTheme,
} from './ambient-context';
import { sfx } from '@/lib/sound-engine';

const THEME_OPTIONS: {
  id: AmbientTheme;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  activeBg: string;
  activeText: string;
  iconColor: string;
}[] = [
  {
    id: 'snow',
    label: 'Snow',
    subtitle: 'Soft drift & lights',
    icon: Snowflake,
    activeBg: 'bg-[#DCE7F0] dark:bg-[#263542]',
    activeText: 'text-[#2D475E] dark:text-[#CBE0F2]',
    iconColor: 'text-[#5C84A8] dark:text-[#8FB8DC]',
  },
  {
    id: 'rain',
    label: 'Rain',
    subtitle: 'Streaks & shimmer',
    icon: CloudRain,
    activeBg: 'bg-[#DAE4E8] dark:bg-[#24323A]',
    activeText: 'text-[#2D424E] dark:text-[#C4D8E2]',
    iconColor: 'text-[#5A7B8E] dark:text-[#92B4C8]',
  },
  {
    id: 'autumn',
    label: 'Autumn',
    subtitle: 'Warm falling leaves',
    icon: Leaf,
    activeBg: 'bg-[#F5E3D4] dark:bg-[#423124]',
    activeText: 'text-[#6A4024] dark:text-[#F0CBA8]',
    iconColor: 'text-[#B86E3B] dark:text-[#DE9A64]',
  },
  {
    id: 'spring',
    label: 'Spring',
    subtitle: 'Plants & flowers',
    icon: Flower2,
    activeBg: 'bg-[#DCE8D9] dark:bg-[#2B3B2E]',
    activeText: 'text-[#2F4D37] dark:text-[#CBE3CF]',
    iconColor: 'text-[#5C7B67] dark:text-[#9CC4A6]',
  },
];

const INTENSITY_STEPS: { id: AmbientIntensity; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'rich', label: 'Rich' },
];

export function AmbientControlsPanel({ compact = false }: { compact?: boolean }) {
  const {
    theme,
    intensity,
    reduceMotion,
    stringLights,
    setTheme,
    setIntensity,
    setReduceMotion,
    setStringLights,
  } = useAmbient();

  const intensityIndex = INTENSITY_STEPS.findIndex((s) => s.id === intensity);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* 4 Selectable Themes */}
      <div className="grid grid-cols-2 gap-2">
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setTheme(opt.id);
                if (intensity === 'off') setIntensity('subtle');
                sfx.microTick(1.04);
              }}
              className={`flex items-center gap-2.5 rounded-2xl p-2.5 text-left border transition-all ${
                selected
                  ? `${opt.activeBg} ${opt.activeText} border-black/10 dark:border-white/15 shadow-xs`
                  : 'bg-cream/65 border-line text-ink hover:bg-sand/70'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  selected ? 'bg-white/65 dark:bg-black/25' : 'bg-sand'
                }`}
              >
                <Icon className={`w-4 h-4 ${opt.iconColor}`} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold leading-tight truncate">
                  {opt.label}
                </span>
                <span className="block text-[10px] opacity-75 leading-tight truncate mt-0.5">
                  {opt.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Intensity Slider (Off / Subtle / Rich) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink">Intensity</span>
          <span className="text-ink-muted capitalize">{intensity}</span>
        </div>
        <input
          type="range"
          min={0}
          max={2}
          step={1}
          aria-label="Ambient intensity"
          value={intensityIndex === -1 ? 1 : intensityIndex}
          onChange={(e) => {
            const step = INTENSITY_STEPS[Number(e.target.value)];
            if (step) setIntensity(step.id);
          }}
          className="w-full h-1.5 rounded-full bg-sand appearance-none cursor-pointer accent-[#789783]"
        />
        <div className="flex items-center justify-between text-[11px]">
          {INTENSITY_STEPS.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                setIntensity(step.id);
                sfx.microTick(step.id === 'rich' ? 1.12 : step.id === 'subtle' ? 1.0 : 0.85);
              }}
              className={`px-1.5 py-0.5 rounded-md transition-colors ${
                intensity === step.id
                  ? 'text-ink font-semibold bg-sand'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {step.label}
            </button>
          ))}
        </div>
      </div>

      {/* Toggles */}
      <div className="space-y-2 pt-1 border-t border-line">
        {theme === 'snow' && (
          <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
            <span className="flex items-center gap-2 text-xs text-ink min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#C2945B] shrink-0" />
              <span className="truncate">Top string lights</span>
            </span>
            <input
              type="checkbox"
              checked={stringLights}
              onChange={(e) => {
                setStringLights(e.target.checked);
                sfx.microTick(e.target.checked ? 1.08 : 0.88);
              }}
              className="w-4 h-4 accent-[#789783] shrink-0"
            />
          </label>
        )}

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
          <span className="flex items-center gap-2 text-xs text-ink min-w-0">
            <BatteryCharging className="w-3.5 h-3.5 text-[#5C7B67] shrink-0" />
            <span className="min-w-0">
              <span className="block truncate">Reduce motion</span>
              <span className="block text-[10px] text-ink-muted leading-tight">
                Static scene for iOS/PWA battery life
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={reduceMotion}
            onChange={(e) => {
              setReduceMotion(e.target.checked);
              sfx.microTick(e.target.checked ? 0.92 : 1.06);
            }}
            className="w-4 h-4 accent-[#789783] shrink-0"
          />
        </label>
      </div>
    </div>
  );
}

export function AmbientPopoverButton({
  variant = 'sidebar',
  expanded = false,
}: {
  variant?: 'sidebar' | 'mobile';
  expanded?: boolean;
}) {
  const { theme, intensity } = useAmbient();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const activeMeta = THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[3];
  const ActiveIcon = activeMeta.icon;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Ambient weather: ${activeMeta.label} (${intensity})`}
        aria-label="Open ambient theme and weather switcher"
        aria-expanded={open}
        className={
          variant === 'mobile'
            ? 'w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-sand transition-colors'
            : `flex items-center gap-2.5 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                expanded ? 'w-full px-3 py-2 text-sm' : 'w-9 h-9 justify-center'
              } ${
                open
                  ? 'bg-sand text-ink'
                  : 'text-ink-muted hover:bg-sand/70 hover:text-ink'
              }`
        }
      >
        <ActiveIcon
          className={`w-[18px] h-[18px] shrink-0 ${
            intensity === 'off' ? 'opacity-50' : activeMeta.iconColor
          }`}
        />
        {variant === 'sidebar' && expanded && (
          <span className="truncate flex-1 text-left">
            {activeMeta.label}
            {intensity === 'off' ? ' (Off)' : ''}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Ambient theme and weather"
            className={
              variant === 'mobile'
                ? 'fixed right-3 top-14 z-50 w-72 max-w-[calc(100vw-1.5rem)] rounded-3xl bg-card border border-line shadow-2xl p-4'
                : 'fixed md:absolute z-50 left-3 md:left-full bottom-16 md:bottom-0 md:ml-3 w-72 max-w-[calc(100vw-1.5rem)] rounded-3xl bg-card border border-line shadow-2xl p-4'
            }
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-editorial text-lg text-ink leading-tight">
                  Ambient weather
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Persists across tabs & reloads
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close ambient switcher"
                className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <AmbientControlsPanel compact />
          </div>
        </>
      )}
    </div>
  );
}

export function AmbientSettingsCard() {
  return (
    <section className="daybloom-card p-6 space-y-4">
      <div>
        <h2 className="font-editorial text-2xl text-ink">Ambient theme & weather</h2>
        <p className="text-sm text-ink-muted mt-0.5">
          Choose gentle background atmosphere rendered behind cards across every page.
        </p>
      </div>
      <AmbientControlsPanel />
    </section>
  );
}

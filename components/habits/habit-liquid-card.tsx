'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Flame,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { HabitPlantIllustration } from '@/components/illustrations/botanical-icons';
import { HABIT_PALETTE, type Habit } from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

type CSSVars = React.CSSProperties & Record<string, string | number>;

type CompletionEffectKind =
  | 'water'
  | 'prayer'
  | 'dental'
  | 'reading'
  | 'energy'
  | 'sleep'
  | 'calm'
  | 'focus'
  | 'glow'
  | 'gold'
  | 'bloom';

interface HabitLiquidCardProps {
  habit: Habit;
  value: number;
  completed: boolean;
  streak: number;
  isDark?: boolean;
  isJustBloomed?: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onToggleComplete: () => void;
  onIncrement: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return [r, g, b];
  }
  return null;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  if (!a || !b) return hexA;
  const w = Math.max(0, Math.min(1, weightB));
  const r = Math.round(a[0] * (1 - w) + b[0] * w);
  const g = Math.round(a[1] * (1 - w) + b[1] * w);
  const bl = Math.round(a[2] * (1 - w) + b[2] * w);
  return `rgb(${r}, ${g}, ${bl})`;
}

function withAlpha(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveLiquidPalette(baseHex: string, isDark: boolean) {
  const normalized = baseHex?.trim() || HABIT_PALETTE[3].bg;
  const matched = HABIT_PALETTE.find(
    (p) => p.bg.toLowerCase() === normalized.toLowerCase()
  );

  // Derive a rich, harmonious accent even for custom hexes outside HABIT_PALETTE
  const accent = matched ? matched.accent : mixHex(normalized, '#49463F', 0.42);

  if (isDark) {
    const deepLiquid = matched ? matched.darkBg : mixHex(normalized, '#1C1B18', 0.72);
    const enrichedLiquid = matched
      ? mixHex(matched.darkBg, matched.accent, 0.28)
      : mixHex(normalized, '#1C1B18', 0.58);
    return {
      cardBg: 'var(--bg-card)',
      borderColor: withAlpha(normalized, 0.22),
      completeBorder: matched ? withAlpha(matched.accent, 0.58) : withAlpha(normalized, 0.45),
      liquidFront: enrichedLiquid,
      liquidBack: withAlpha(matched ? matched.accent : normalized, 0.24),
      waveCrest: 'rgba(255, 255, 255, 0.14)',
      ringTrack: 'rgba(255, 255, 255, 0.16)',
      accent: matched ? mixHex(matched.accent, '#FFFFFF', 0.28) : mixHex(normalized, '#FFFFFF', 0.18),
      deepBase: deepLiquid,
      checkBg: matched ? mixHex(matched.accent, '#FFFFFF', 0.22) : '#DCE8D9',
      checkText: '#1C1B18',
    };
  }

  return {
    cardBg: '#FFFEFA',
    borderColor: withAlpha(matched ? matched.accent : '#886B54', 0.2),
    completeBorder: withAlpha(matched ? matched.accent : '#789783', 0.48),
    liquidFront: matched
      ? mixHex(matched.bg, matched.accent, 0.2)
      : mixHex(normalized, '#49463F', 0.08),
    liquidBack: matched
      ? withAlpha(matched.bg, 0.78)
      : withAlpha(normalized, 0.62),
    waveCrest: 'rgba(255, 255, 255, 0.55)',
    ringTrack: 'rgba(73, 70, 63, 0.14)',
    accent,
    deepBase: normalized,
    checkBg: matched ? matched.accent : '#5C7B67',
    checkText: '#FFFFFF',
  };
}

function resolveCompletionEffect(habit: Habit): CompletionEffectKind {
  const name = (habit.name || '').toLowerCase();

  if (/\b(prayer|prayers|pray|salah|salat|fajr|dhuhr|asr|maghrib|isha|dua|dhikr|quran|mosque)\b/.test(name)) {
    return 'prayer';
  }
  if (/\b(water|hydrat|drink|aqua|glass|glasses)\b/.test(name)) {
    return 'water';
  }
  if (/\b(brush|teeth|tooth|floss|dental|oral|smile)\b/.test(name)) {
    return 'dental';
  }
  if (/\b(read|reading|book|books|page|pages|novel|chapter)\b/.test(name)) {
    return 'reading';
  }
  if (/\b(workout|gym|run|running|exercise|fitness|stretch|yoga|strength|train|swim|cycle|cardio)\b/.test(name)) {
    return 'energy';
  }
  if (/\b(sleep|bed|bedtime|rest|nap|lights out|night)\b/.test(name)) {
    return 'sleep';
  }
  if (/\b(meditat|breath|breathing|mindful|calm|still|quiet|gratitude)\b/.test(name)) {
    return 'calm';
  }
  if (/\b(focus|deep work|study|learn|code|practice|plan)\b/.test(name)) {
    return 'focus';
  }
  if (/\b(skin|skincare|glow|face|spf|moistur|serum|mask|routine)\b/.test(name)) {
    return 'glow';
  }
  if (/\b(money|budget|wallet|save|saving|spend|expense|no spend|finance)\b/.test(name)) {
    return 'gold';
  }
  if (/\b(phone|screen|detox|scroll|social|walk|step|steps|journal|write|diary|note|tea|coffee|matcha)\b/.test(name)) {
    if (/\b(phone|screen|detox|scroll|social)\b/.test(name)) return 'calm';
    if (/\b(journal|write|diary|note)\b/.test(name)) return 'reading';
    return 'bloom';
  }

  switch (habit.icon) {
    case 'water':
      return 'water';
    case 'book':
      return 'reading';
    case 'workout':
    case 'steps':
      return 'energy';
    case 'sleep':
      return 'sleep';
    case 'meditation':
    case 'phone':
      return 'calm';
    case 'focus':
      return 'focus';
    case 'skincare-am':
    case 'skincare-pm':
      return 'glow';
    case 'wallet':
      return 'gold';
    case 'journal':
      return 'reading';
    default:
      return 'bloom';
  }
}

function getIllustrationFlourishClass(effect: CompletionEffectKind): string {
  switch (effect) {
    case 'water':
      return 'animate-habit-illust-water';
    case 'prayer':
      return 'animate-habit-illust-prayer';
    case 'dental':
      return 'animate-habit-illust-dental';
    case 'reading':
      return 'animate-habit-illust-reading';
    case 'energy':
      return 'animate-habit-illust-energy';
    case 'sleep':
    case 'calm':
    case 'focus':
      return 'animate-habit-illust-calm';
    default:
      return 'animate-habit-illust-bloom';
  }
}

function FourPointSparkle({
  size,
  color,
  className = '',
  style,
}: {
  size: number;
  color: string;
  className?: string;
  style?: CSSVars;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`absolute pointer-events-none ${className}`}
      style={style}
      aria-hidden="true"
    >
      <path
        d="M12 1.5C12.55 7.4 16.6 11.45 22.5 12C16.6 12.55 12.55 16.6 12 22.5C11.45 16.6 7.4 12.55 1.5 12C7.4 11.45 11.45 7.4 12 1.5Z"
        fill={color}
      />
    </svg>
  );
}

interface PayoffTheme {
  shimmer: string;
  glow: string;
  stroke: string;
  spark: string;
  secondary: string;
}

function resolvePayoffTheme(
  effect: CompletionEffectKind,
  accent: string,
  isDark: boolean
): PayoffTheme {
  switch (effect) {
    case 'water':
      return {
        shimmer: isDark ? 'rgba(186, 230, 253, 0.24)' : 'rgba(255, 255, 255, 0.68)',
        glow: isDark ? 'rgba(125, 211, 252, 0.28)' : 'rgba(104, 178, 224, 0.34)',
        stroke: isDark ? 'rgba(186, 230, 253, 0.55)' : 'rgba(84, 152, 198, 0.48)',
        spark: isDark ? 'rgba(224, 242, 254, 0.9)' : 'rgba(255, 255, 255, 0.95)',
        secondary: isDark ? 'rgba(125, 211, 252, 0.7)' : 'rgba(120, 185, 224, 0.62)',
      };
    case 'prayer':
      return {
        shimmer: isDark ? 'rgba(253, 230, 138, 0.24)' : 'rgba(255, 248, 220, 0.72)',
        glow: isDark ? 'rgba(251, 191, 36, 0.28)' : 'rgba(228, 183, 98, 0.38)',
        stroke: isDark ? 'rgba(253, 230, 138, 0.52)' : 'rgba(209, 162, 74, 0.46)',
        spark: isDark ? 'rgba(254, 243, 199, 0.95)' : 'rgba(232, 182, 82, 0.9)',
        secondary: isDark ? 'rgba(253, 224, 71, 0.34)' : 'rgba(255, 243, 206, 0.8)',
      };
    case 'dental':
      return {
        shimmer: isDark ? 'rgba(207, 250, 254, 0.32)' : 'rgba(255, 255, 255, 0.86)',
        glow: isDark ? 'rgba(153, 246, 228, 0.26)' : 'rgba(167, 243, 208, 0.4)',
        stroke: isDark ? 'rgba(204, 251, 241, 0.56)' : 'rgba(94, 196, 178, 0.46)',
        spark: isDark ? '#ECFEFF' : '#FFFFFF',
        secondary: isDark ? 'rgba(153, 246, 228, 0.82)' : 'rgba(110, 205, 190, 0.7)',
      };
    case 'reading':
      return {
        shimmer: isDark ? 'rgba(254, 243, 199, 0.2)' : 'rgba(255, 251, 235, 0.65)',
        glow: isDark ? 'rgba(245, 197, 118, 0.32)' : 'rgba(242, 198, 128, 0.44)',
        stroke: isDark ? 'rgba(253, 230, 138, 0.42)' : 'rgba(201, 146, 76, 0.38)',
        spark: isDark ? 'rgba(254, 243, 199, 0.9)' : 'rgba(214, 158, 72, 0.85)',
        secondary: isDark ? 'rgba(251, 191, 36, 0.45)' : 'rgba(255, 244, 214, 0.85)',
      };
    case 'sleep':
      return {
        shimmer: isDark ? 'rgba(221, 214, 254, 0.22)' : 'rgba(250, 248, 255, 0.68)',
        glow: isDark ? 'rgba(196, 181, 253, 0.3)' : 'rgba(181, 165, 228, 0.38)',
        stroke: isDark ? 'rgba(221, 214, 254, 0.46)' : 'rgba(138, 121, 191, 0.42)',
        spark: isDark ? '#F5F3FF' : '#8A79BF',
        secondary: isDark ? 'rgba(196, 181, 253, 0.6)' : 'rgba(233, 226, 255, 0.82)',
      };
    case 'glow':
      return {
        shimmer: isDark ? 'rgba(252, 231, 243, 0.26)' : 'rgba(255, 250, 252, 0.78)',
        glow: isDark ? 'rgba(244, 182, 194, 0.26)' : 'rgba(236, 178, 184, 0.38)',
        stroke: isDark ? 'rgba(251, 207, 232, 0.48)' : 'rgba(204, 134, 144, 0.42)',
        spark: isDark ? '#FFF1F2' : '#FFFFFF',
        secondary: isDark ? 'rgba(249, 168, 212, 0.55)' : 'rgba(232, 152, 164, 0.68)',
      };
    case 'gold':
      return {
        shimmer: isDark ? 'rgba(254, 240, 138, 0.24)' : 'rgba(255, 249, 219, 0.76)',
        glow: isDark ? 'rgba(234, 179, 8, 0.26)' : 'rgba(218, 175, 86, 0.36)',
        stroke: isDark ? 'rgba(253, 224, 71, 0.48)' : 'rgba(191, 145, 58, 0.46)',
        spark: isDark ? '#FEF9C3' : '#C9962E',
        secondary: isDark ? 'rgba(250, 204, 21, 0.5)' : 'rgba(255, 244, 200, 0.8)',
      };
    case 'energy':
    case 'calm':
    case 'focus':
    case 'bloom':
    default:
      return {
        shimmer: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.68)',
        glow: withAlpha(accent, isDark ? 0.26 : 0.24),
        stroke: withAlpha(accent, isDark ? 0.48 : 0.42),
        spark: isDark ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.96)',
        secondary: withAlpha(accent, isDark ? 0.55 : 0.48),
      };
  }
}

function HabitCompletionPayoff({
  effect,
  accent,
  isDark,
}: {
  effect: CompletionEffectKind;
  accent: string;
  isDark: boolean;
}) {
  const theme = resolvePayoffTheme(effect, accent, isDark);

  // Base origin anchored dead-center behind the botanical illustration (w-12 h-14 at right-2.5 bottom-9)
  const originClass = 'absolute left-[calc(100%-34px)] top-[calc(100%-64px)]';

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {/* Shared luxury satin shimmer sweep timed right as liquid crests to 100% */}
      <div
        className="absolute -inset-y-6 w-[58%] animate-habit-shimmer"
        style={{
          animationDelay: '150ms',
          background: `linear-gradient(105deg, transparent 0%, ${theme.shimmer} 50%, transparent 100%)`,
        }}
      />

      {/* Effect-specific hero flourish */}
      {effect === 'water' && (
        <>
          <div
            className={`${originClass} w-14 h-14 rounded-full border-[1.5px] animate-habit-ripple`}
            style={{
              borderColor: theme.stroke,
              animationDelay: '180ms',
            }}
          />
          <div
            className={`${originClass} w-14 h-14 rounded-full border animate-habit-ripple`}
            style={{
              borderColor: theme.spark,
              animationDelay: '340ms',
            }}
          />
          {/* Soft aqua wash behind droplets */}
          <div
            className={`${originClass} w-20 h-20 rounded-full blur-lg animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '140ms' }}
          />
          {/* Delicate rising water droplets */}
          {[
            { right: '42px', bottom: '68px', size: 'w-2 h-2.5', dx: '-6px', dx2: '-12px', delay: '200ms' },
            { right: '22px', bottom: '72px', size: 'w-1.5 h-2', dx: '5px', dx2: '10px', delay: '290ms' },
            { right: '32px', bottom: '80px', size: 'w-1.5 h-1.5', dx: '-2px', dx2: '3px', delay: '380ms' },
          ].map((drop, i) => (
            <span
              key={i}
              className={`absolute rounded-full rounded-tr-[2px] -rotate-45 animate-habit-droplet ${drop.size}`}
              style={
                {
                  right: drop.right,
                  bottom: drop.bottom,
                  background: `radial-gradient(circle at 30% 30%, ${theme.spark}, ${theme.secondary})`,
                  animationDelay: drop.delay,
                  '--dx': drop.dx,
                  '--dx2': drop.dx2,
                } as CSSVars
              }
            />
          ))}
        </>
      )}

      {effect === 'prayer' && (
        <>
          {/* Warm golden radiant halo */}
          <div
            className={`${originClass} w-24 h-24 rounded-full blur-xl animate-habit-halo`}
            style={{
              background: `radial-gradient(circle, ${theme.secondary} 0%, ${theme.glow} 52%, transparent 78%)`,
              animationDelay: '140ms',
            }}
          />
          {/* Serene 6-petal halo bloom opening gently around the illustration */}
          {[0, 60, 120, 180, 240, 300].map((deg, i) => (
            <span
              key={deg}
              className={`${originClass} w-12 h-4 rounded-full animate-habit-petal`}
              style={
                {
                  border: `1px solid ${theme.stroke}`,
                  background: `radial-gradient(circle, ${theme.secondary} 0%, transparent 76%)`,
                  animationDelay: `${190 + i * 28}ms`,
                  '--rot': `${deg}deg`,
                } as CSSVars
              }
            />
          ))}
          {/* Subtle floating light motes */}
          {[
            { right: '52px', bottom: '76px', dx: '-6px', dx2: '-12px', delay: '240ms' },
            { right: '18px', bottom: '74px', dx: '4px', dx2: '9px', delay: '320ms' },
            { right: '34px', bottom: '86px', dx: '2px', dx2: '-3px', delay: '400ms' },
          ].map((m, i) => (
            <span
              key={i}
              className="absolute w-1.5 h-1.5 rounded-full animate-habit-mote"
              style={
                {
                  right: m.right,
                  bottom: m.bottom,
                  backgroundColor: theme.spark,
                  boxShadow: `0 0 8px ${theme.spark}`,
                  animationDelay: m.delay,
                  '--dx': m.dx,
                  '--dx2': m.dx2,
                } as CSSVars
              }
            />
          ))}
        </>
      )}

      {effect === 'dental' && (
        <>
          {/* Crisp secondary angled glint pass */}
          <div
            className="absolute -inset-y-6 w-[22%] animate-habit-shimmer"
            style={{
              animationDelay: '280ms',
              animationDuration: '900ms',
              background: `linear-gradient(105deg, transparent 0%, ${theme.spark} 50%, transparent 100%)`,
              opacity: 0.72,
            }}
          />
          <div
            className={`${originClass} w-16 h-16 rounded-full blur-lg animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '160ms' }}
          />
          {/* Crisp 4-point diamond gleam stars */}
          <FourPointSparkle
            size={20}
            color={theme.spark}
            className="animate-habit-glint drop-shadow-xs"
            style={{ left: 'calc(100% - 50px)', top: 'calc(100% - 84px)', animationDelay: '190ms' }}
          />
          <FourPointSparkle
            size={13}
            color={theme.secondary}
            className="animate-habit-glint"
            style={{ left: 'calc(100% - 16px)', top: 'calc(100% - 62px)', animationDelay: '340ms' }}
          />
          <FourPointSparkle
            size={10}
            color={theme.spark}
            className="animate-habit-glint"
            style={{ left: 'calc(100% - 30px)', top: 'calc(100% - 96px)', animationDelay: '430ms' }}
          />
        </>
      )}

      {effect === 'reading' && (
        <>
          {/* Warm soft page-glow emanating behind the book */}
          <div
            className={`${originClass} w-28 h-24 rounded-full blur-xl animate-habit-halo`}
            style={{
              background: `radial-gradient(circle, ${theme.secondary} 0%, ${theme.glow} 48%, transparent 78%)`,
              animationDelay: '130ms',
            }}
          />
          {/* Floating warm paper-dust / gold motes */}
          {[
            { right: '48px', bottom: '68px', s: 'w-1.5 h-1.5', dx: '-8px', dx2: '-14px', delay: '190ms' },
            { right: '28px', bottom: '72px', s: 'w-1 h-1', dx: '4px', dx2: '10px', delay: '280ms' },
            { right: '16px', bottom: '64px', s: 'w-1.5 h-1.5', dx: '7px', dx2: '13px', delay: '360ms' },
            { right: '38px', bottom: '82px', s: 'w-1 h-1', dx: '-2px', dx2: '4px', delay: '450ms' },
          ].map((m, i) => (
            <span
              key={i}
              className={`absolute rounded-full animate-habit-mote ${m.s}`}
              style={
                {
                  right: m.right,
                  bottom: m.bottom,
                  backgroundColor: theme.spark,
                  boxShadow: `0 0 6px ${theme.spark}`,
                  animationDelay: m.delay,
                  '--dx': m.dx,
                  '--dx2': m.dx2,
                } as CSSVars
              }
            />
          ))}
        </>
      )}

      {effect === 'sleep' && (
        <>
          <div
            className={`${originClass} w-28 h-28 rounded-full blur-xl animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '150ms' }}
          />
          <FourPointSparkle
            size={14}
            color={theme.spark}
            className="animate-habit-twinkle-once"
            style={{ left: 'calc(100% - 56px)', top: 'calc(100% - 96px)', animationDelay: '180ms' }}
          />
          <FourPointSparkle
            size={10}
            color={theme.spark}
            className="animate-habit-twinkle-once"
            style={{ left: 'calc(100% - 20px)', top: 'calc(100% - 98px)', animationDelay: '330ms' }}
          />
          <span
            className="absolute w-1.5 h-1.5 rounded-full animate-habit-twinkle-once"
            style={{
              left: 'calc(100% - 40px)',
              top: 'calc(100% - 110px)',
              backgroundColor: theme.spark,
              animationDelay: '440ms',
            }}
          />
        </>
      )}

      {(effect === 'energy' || effect === 'focus') && (
        <>
          <div
            className={`${originClass} w-14 h-14 rounded-full border-2 animate-habit-ripple`}
            style={{
              borderColor: theme.stroke,
              animationDelay: '160ms',
              animationDuration: effect === 'energy' ? '820ms' : '1080ms',
            }}
          />
          {effect === 'energy' && (
            <div
              className={`${originClass} w-14 h-14 rounded-full border animate-habit-ripple`}
              style={{
                borderColor: theme.spark,
                animationDelay: '280ms',
                animationDuration: '860ms',
              }}
            />
          )}
          <div
            className={`${originClass} w-20 h-20 rounded-full blur-lg animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '140ms' }}
          />
        </>
      )}

      {effect === 'calm' && (
        <>
          <div
            className={`${originClass} w-16 h-16 rounded-full border animate-habit-ripple`}
            style={{
              borderColor: theme.stroke,
              animationDelay: '160ms',
              animationDuration: '1400ms',
            }}
          />
          <div
            className={`${originClass} w-16 h-16 rounded-full border animate-habit-ripple`}
            style={{
              borderColor: theme.secondary,
              animationDelay: '360ms',
              animationDuration: '1400ms',
            }}
          />
          <div
            className={`${originClass} w-24 h-24 rounded-full blur-xl animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '140ms' }}
          />
        </>
      )}

      {(effect === 'glow' || effect === 'gold') && (
        <>
          <div
            className={`${originClass} w-24 h-24 rounded-full blur-xl animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '150ms' }}
          />
          <FourPointSparkle
            size={16}
            color={theme.spark}
            className="animate-habit-glint"
            style={{ left: 'calc(100% - 54px)', top: 'calc(100% - 86px)', animationDelay: '220ms' }}
          />
          <FourPointSparkle
            size={12}
            color={theme.secondary}
            className="animate-habit-glint"
            style={{ left: 'calc(100% - 18px)', top: 'calc(100% - 72px)', animationDelay: '360ms' }}
          />
        </>
      )}

      {effect === 'bloom' && (
        <>
          <div
            className={`${originClass} w-24 h-24 rounded-full blur-xl animate-habit-halo`}
            style={{ backgroundColor: theme.glow, animationDelay: '150ms' }}
          />
          {[0, 72, 144, 216, 288].map((deg, i) => (
            <span
              key={deg}
              className={`${originClass} w-10 h-3.5 rounded-full animate-habit-petal`}
              style={
                {
                  border: `1px solid ${theme.stroke}`,
                  background: `radial-gradient(circle, ${theme.secondary} 0%, transparent 78%)`,
                  animationDelay: `${180 + i * 32}ms`,
                  '--rot': `${deg}deg`,
                } as CSSVars
              }
            />
          ))}
        </>
      )}
    </div>
  );
}

export function HabitLiquidCard({
  habit,
  value,
  completed,
  streak,
  isDark = false,
  isJustBloomed = false,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onToggleComplete,
  onIncrement,
  onEdit,
  onDelete,
}: HabitLiquidCardProps) {
  const palette = useMemo(
    () => resolveLiquidPalette(habit.color, isDark),
    [habit.color, isDark]
  );

  // Exact completion fraction: e.g. 1/2 -> 0.5 (50%), 5/8 -> 0.625 (62.5%), completed -> 1
  const rawRatio = completed
    ? 1
    : habit.targetType === 'boolean'
    ? 0
    : habit.targetValue > 0
    ? Math.max(0, value / habit.targetValue)
    : 0;
  const fillRatio = Math.max(0, Math.min(1, rawRatio));
  const fillPercent = Math.round(fillRatio * 100);

  // Position liquid block so the wave midline aligns accurately with fillRatio from bottom
  // At 0%, push completely below the bottom edge; at 100% (done), submerge top rounded corners cleanly
  const liquidTranslateY = completed
    ? '-10%'
    : fillRatio <= 0
    ? '110%'
    : `${((1 - fillRatio) * 100).toFixed(2)}%`;

  // Deterministic organic phase so neighboring habit waves drift independently
  const waveTiming = useMemo(() => {
    const seed = hashSeed(habit.id || habit.name);
    const frontDuration = 5.8 + (seed % 5) * 0.55;
    const backDuration = 8.4 + (seed % 4) * 0.85;
    const frontDelay = -((seed % 7) * 0.8);
    const backDelay = -((seed % 6) * 1.1);
    return { frontDuration, backDuration, frontDelay, backDelay };
  }, [habit.id, habit.name]);

  const progressText =
    habit.targetType === 'boolean'
      ? completed
        ? 'Done'
        : 'Not yet'
      : habit.unit === 'm'
      ? `${value}m / ${habit.targetValue}m`
      : `${value} / ${habit.targetValue} ${habit.unit || ''}`.trim();

  // Circular SVG progress ring math (28x28 button)
  const ringRadius = 12;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - fillRatio);

  const completionEffect = useMemo(
    () => resolveCompletionEffect(habit),
    [habit]
  );

  // Detect false -> true transition cleanly without synchronous setState in useEffect
  const [prevCompleted, setPrevCompleted] = useState(completed);
  const [burstId, setBurstId] = useState(0);
  const [isCelebrating, setIsCelebrating] = useState(false);

  if (completed !== prevCompleted) {
    setPrevCompleted(completed);
    if (completed) {
      setBurstId((id) => id + 1);
      setIsCelebrating(true);
    } else {
      setIsCelebrating(false);
    }
  }

  useEffect(() => {
    if (!isCelebrating) return;
    const timer = window.setTimeout(() => {
      setIsCelebrating(false);
    }, 1750);
    return () => window.clearTimeout(timer);
  }, [isCelebrating, burstId]);

  const showPayoff = completed && isCelebrating && burstId > 0;
  const illustFlourishClass = showPayoff
    ? getIllustrationFlourishClass(completionEffect)
    : '';

  const handleToggleClick = () => {
    if (!completed) {
      sfx.habitComplete(completionEffect);
    } else {
      sfx.microTick(0.82);
    }
    onToggleComplete();
  };

  const handleIncrementClick = () => {
    if (completed) {
      sfx.microTick(0.88);
    } else if (habit.targetType === 'boolean') {
      sfx.habitComplete(completionEffect);
    } else {
      const target = Math.max(1, habit.targetValue);
      const step =
        completionEffect === 'water'
          ? 1
          : habit.unit === 'steps'
          ? 1000
          : target >= 60
          ? 15
          : target >= 15
          ? 5
          : 1;
      const nextVal = value + step;
      if (nextVal >= target) {
        sfx.habitComplete(completionEffect);
      } else {
        sfx.habitTick(nextVal / target);
      }
    }
    onIncrement();
  };

  return (
    <div
      className={`relative rounded-[1.25rem] p-4 flex flex-col justify-between min-h-[152px] border transition-all duration-300 hover:-translate-y-0.5 ${
        completed ? 'shadow-sm' : 'shadow-[0_1px_6px_rgba(73,70,63,0.04)]'
      } ${showPayoff ? 'animate-habit-card-settle' : isJustBloomed ? 'animate-bloom' : ''}`}
      style={{
        backgroundColor: palette.cardBg,
        borderColor: completed ? palette.completeBorder : palette.borderColor,
      }}
      title={`${habit.name}: ${progressText}${habit.targetType === 'numeric' ? ` (${fillPercent}%)` : ''}`}
    >
      {/* Clipped liquid-fill background layer */}
      <div
        className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none"
        aria-hidden="true"
      >
        {/* Subtle bottom tint gradient even at 0% so each habit shows its pastel identity */}
        <div
          className="absolute inset-x-0 bottom-0 h-10 opacity-40"
          style={{
            background: `linear-gradient(to top, ${palette.liquidBack}, transparent)`,
          }}
        />

        {/* Rising liquid column */}
        <div
          className="habit-liquid-rise absolute inset-x-0 bottom-0 h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateY(${liquidTranslateY})` }}
        >
          {/* Back wave (softer, slightly counter-drifting for depth) */}
          <div
            className="absolute left-0 -top-[13px] w-[200%] h-[22px] animate-habit-wave-back"
            style={{
              animationDuration: `${waveTiming.backDuration}s`,
              animationDelay: `${waveTiming.backDelay}s`,
            }}
          >
            <svg
              viewBox="0 0 240 22"
              preserveAspectRatio="none"
              className="w-full h-full block"
            >
              <path
                d="M0 11 Q30 2 60 11 T120 11 T180 11 T240 11 L240 22 L0 22 Z"
                fill={palette.liquidBack}
              />
            </svg>
          </div>

          {/* Front wave crest (primary pastel surface + gentle highlight ridge) */}
          <div
            className="absolute left-0 -top-[10px] w-[200%] h-[20px] animate-habit-wave-front"
            style={{
              animationDuration: `${waveTiming.frontDuration}s`,
              animationDelay: `${waveTiming.frontDelay}s`,
            }}
          >
            <svg
              viewBox="0 0 240 20"
              preserveAspectRatio="none"
              className="w-full h-full block"
            >
              <path
                d="M0 10 Q30 2 60 10 T120 10 T180 10 T240 10 L240 20 L0 20 Z"
                fill={palette.liquidFront}
              />
              <path
                d="M0 10 Q30 2 60 10 T120 10 T180 10 T240 10"
                fill="none"
                stroke={palette.waveCrest}
                strokeWidth="1.6"
              />
            </svg>
          </div>

          {/* Solid liquid body extending slightly past bottom edge */}
          <div
            className="absolute inset-x-0 top-[9px] -bottom-[24px]"
            style={{ backgroundColor: palette.liquidFront }}
          />

          {/* Very gentle inner gradient sheen when liquid is visible */}
          {fillRatio > 0 && (
            <div
              className="absolute inset-x-0 top-[9px] h-16 opacity-35"
              style={{
                background: `linear-gradient(to bottom, ${palette.waveCrest}, transparent)`,
              }}
            />
          )}
        </div>

        {/* Quiet satin top sheen once completed so filled cards feel softly finished */}
        {completed && (
          <div
            className="absolute inset-x-0 top-0 h-14 transition-opacity duration-700"
            style={{
              background: isDark
                ? 'linear-gradient(to bottom, rgba(255,255,255,0.09), transparent)'
                : 'linear-gradient(to bottom, rgba(255,255,255,0.48), transparent)',
            }}
          />
        )}

        {/* Brief tailored completion payoff burst */}
        {showPayoff && (
          <HabitCompletionPayoff
            key={burstId}
            effect={completionEffect}
            accent={palette.accent}
            isDark={isDark}
          />
        )}
      </div>

      {/* Top row: progress ring check button + streak pill + menu */}
      <div className="flex items-center justify-between gap-2 relative z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleClick}
            aria-label={
              completed
                ? `Mark ${habit.name} incomplete`
                : `Mark ${habit.name} complete`
            }
            className="relative w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-95 shrink-0"
          >
            {/* One-shot soft halo pop when habit completes */}
            {showPayoff && (
              <span
                key={`halo-${burstId}`}
                className="absolute inset-0 rounded-full border-[1.5px] pointer-events-none animate-habit-check-halo"
                style={{ borderColor: palette.accent }}
                aria-hidden="true"
              />
            )}
            {/* Circular SVG progress ring */}
            <svg
              viewBox="0 0 28 28"
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="14"
                cy="14"
                r={ringRadius}
                fill={completed ? palette.checkBg : 'var(--bg-card)'}
                fillOpacity={completed ? 1 : 0.82}
                stroke={palette.ringTrack}
                strokeWidth="2.4"
              />
              {fillRatio > 0 && !completed && (
                <circle
                  cx="14"
                  cy="14"
                  r={ringRadius}
                  fill="none"
                  stroke={palette.accent}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
              )}
            </svg>
            {completed ? (
              <Check
                className="relative z-10 w-3.5 h-3.5 stroke-[2.75]"
                style={{ color: palette.checkText }}
              />
            ) : (
              <span
                className="relative z-10 w-1.5 h-1.5 rounded-full transition-opacity"
                style={{
                  backgroundColor: palette.accent,
                  opacity: fillRatio > 0 ? 0.9 : 0.4,
                }}
              />
            )}
          </button>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink tabular-nums px-1.5 py-0.5 rounded-full bg-card/60 dark:bg-black/25 backdrop-blur-[2px]">
            <Flame className="w-3.5 h-3.5 text-[#B67D62] shrink-0" />
            {streak}
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={onToggleMenu}
            aria-label={`Options for ${habit.name}`}
            className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:text-ink bg-card/55 dark:bg-black/20 hover:bg-card/90 backdrop-blur-[2px] transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={onCloseMenu}
                aria-hidden="true"
              />
              <div className="absolute right-0 mt-1 w-32 rounded-xl bg-card border border-line shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onEdit();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-sand flex items-center gap-2"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onDelete();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-[#B25C4F] hover:bg-sand flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Botanical illustration floated nicely on right above the liquid */}
      <div
        key={showPayoff ? `illust-${burstId}` : 'illust-idle'}
        className={`absolute right-2.5 bottom-9 z-10 pointer-events-none ${illustFlourishClass}`}
      >
        <HabitPlantIllustration
          icon={habit.icon}
          completed={completed}
          className={`w-12 h-14 transition-all duration-500 ${
            completed ? 'scale-105 opacity-100' : 'scale-95 opacity-85'
          }`}
        />
      </div>

      {/* Bottom row: title + progress + quick increment/play button */}
      <div className="flex items-end justify-between gap-2 relative z-10 mt-7">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink truncate leading-snug">
            {habit.name}
          </p>
          <p className="text-xs font-medium text-ink/75 tabular-nums truncate">
            {progressText}
            {habit.targetType === 'numeric' && fillRatio > 0 && !completed && (
              <span className="ml-1.5 text-[11px] opacity-75">
                ({fillPercent}%)
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleIncrementClick}
          title={habit.targetType === 'numeric' ? 'Log progress' : 'Toggle done'}
          aria-label={`Log ${habit.name}`}
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all active:scale-95 shrink-0 border ${
            completed
              ? 'border-transparent shadow-xs'
              : 'bg-card/85 dark:bg-black/30 hover:bg-card text-ink border-black/8 dark:border-white/12'
          }`}
          style={
            completed
              ? { backgroundColor: palette.checkBg, color: palette.checkText }
              : undefined
          }
        >
          {completed ? (
            <Check className="w-3.5 h-3.5 stroke-[2.75]" />
          ) : habit.targetType === 'numeric' ? (
            <Plus className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3 h-3 ml-0.5" />
          )}
        </button>
      </div>
    </div>
  );
}

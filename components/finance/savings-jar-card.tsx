'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Minus,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatMoney } from '@/lib/format';
import { roundMoney } from '@/lib/finance-utils';
import type { CurrencyCode, SavingsGoal, SavingsGoalStatus } from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

interface CoinSlot {
  x: number;
  y: number;
  tilt?: number;
}

// 24 hand-staggered coin slots arranged in 3 organic vertical stacks inside the jar
// Ordered bottom-to-top, interleaved across stacks so partial savings always sit grounded on the floor.
const COIN_SLOTS: CoinSlot[] = [
  // Layer 1 (floor)
  { x: 60, y: 124 },
  { x: 41, y: 125 },
  { x: 79, y: 125 },
  // Layer 2
  { x: 61, y: 115.5 },
  { x: 40, y: 116.5 },
  { x: 80, y: 116.5 },
  // Layer 3
  { x: 59, y: 107 },
  { x: 41.5, y: 108 },
  { x: 78.5, y: 108 },
  // Layer 4
  { x: 60.5, y: 98.5 },
  { x: 40.5, y: 99.5 },
  { x: 79.5, y: 99.5 },
  // Layer 5
  { x: 59.5, y: 90 },
  { x: 41.5, y: 91 },
  { x: 78.5, y: 91 },
  // Layer 6
  { x: 60.5, y: 81.5 },
  { x: 41, y: 82.5 },
  { x: 79.5, y: 82.5 },
  // Layer 7
  { x: 59.5, y: 73 },
  { x: 42, y: 74 },
  { x: 78, y: 74 },
  // Layer 8 (near top)
  { x: 60, y: 64.5 },
  { x: 42, y: 65.5 },
  { x: 78, y: 65.5 },
];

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

function withAlpha(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return `rgba(120, 151, 131, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function SavingsJarIllustration({
  ratio,
  color,
  isComplete,
  pulseKey,
  pulseDirection,
}: {
  ratio: number;
  color: string;
  isComplete: boolean;
  pulseKey: number;
  pulseDirection: 'deposit' | 'withdraw' | null;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const clamped = Math.max(0, Math.min(1, ratio));
  // Interior jar spans y=42 (full) down to y=132 (empty) -> height 90px
  const maxFillHeight = 88;
  const fillY = 132 - clamped * maxFillHeight;

  const coinCount =
    clamped <= 0 ? 0 : Math.max(1, Math.min(COIN_SLOTS.length, Math.ceil(clamped * COIN_SLOTS.length)));

  const fillTop = withAlpha(color, 0.34);
  const fillBottom = withAlpha(color, 0.62);
  const meniscusColor = withAlpha(color, 0.52);

  const jarMotionClass =
    pulseDirection === 'deposit'
      ? 'animate-jar-settle-up'
      : pulseDirection === 'withdraw'
      ? 'animate-jar-settle-down'
      : '';

  return (
    <div className="relative flex items-center justify-center w-[92px] h-[116px] sm:w-[104px] sm:h-[128px] shrink-0 select-none">
      {/* Subtle warm glow halo behind the jar when goal reaches 100% */}
      {isComplete && (
        <div
          className="absolute inset-x-1 top-5 bottom-2 rounded-full blur-xl opacity-45 pointer-events-none"
          style={{ backgroundColor: withAlpha(color, 0.55) }}
          aria-hidden="true"
        />
      )}

      <svg
        key={pulseKey > 0 ? `jar-${pulseKey}` : 'jar-static'}
        viewBox="0 0 120 148"
        className={`relative z-10 w-full h-full overflow-visible ${jarMotionClass}`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`jar-clip-${uid}`}>
            <path d="M38 35 L82 35 C86 35 88 38 89 42 C96 47 99 54 99 65 L99 112 C99 126 89 133 74 133 L46 133 C31 133 21 126 21 112 L21 65 C21 54 24 47 31 42 C32 38 34 35 38 35 Z" />
          </clipPath>

          <linearGradient id={`jar-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillTop} />
            <stop offset="100%" stopColor={fillBottom} />
          </linearGradient>

          <linearGradient id={`jar-glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
            <stop offset="28%" stopColor="rgba(255,255,255,0.16)" />
            <stop offset="72%" stopColor="rgba(255,255,255,0.04)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
          </linearGradient>

          <linearGradient id={`jar-lid-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6DCCB" />
            <stop offset="55%" stopColor="#D3C4AD" />
            <stop offset="100%" stopColor="#B8A68C" />
          </linearGradient>

          <linearGradient id={`coin-face-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FCE9A4" />
            <stop offset="55%" stopColor="#EAB649" />
            <stop offset="100%" stopColor="#CF9228" />
          </linearGradient>

          <linearGradient id={`coin-edge-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#9E6A18" />
            <stop offset="48%" stopColor="#C88D26" />
            <stop offset="100%" stopColor="#875810" />
          </linearGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse
          cx="60"
          cy="139.5"
          rx="36"
          ry="4.8"
          fill="rgba(73, 70, 63, 0.13)"
        />

        {/* Back glass silhouette */}
        <path
          d="M36 33 L84 33 C88 33 90 36 91 40 C98.5 45.5 102 53.5 102 65 L102 112.5 C102 128 91 136 74 136 L46 136 C29 136 18 128 18 112.5 L18 65 C18 53.5 21.5 45.5 29 40 C30 36 32 33 36 33 Z"
          fill="rgba(240, 244, 246, 0.48)"
          stroke="rgba(136, 128, 114, 0.34)"
          strokeWidth="1.6"
        />

        {/* Clipped interior: rising tinted liquid + stacked gold coins */}
        <g clipPath={`url(#jar-clip-${uid})`}>
          {/* Soft tinted liquid rising to match percentage */}
          <g
            className="jar-fill-rise transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateY(${fillY.toFixed(1)}px)` }}
          >
            <rect
              x="16"
              y="0"
              width="88"
              height="112"
              fill={`url(#jar-fill-${uid})`}
            />
            {/* Soft liquid meniscus */}
            <ellipse
              cx="60"
              cy="0"
              rx="41"
              ry="4.8"
              fill={meniscusColor}
            />
            <path
              d="M22 -0.5 Q60 4.5 98 -0.5"
              fill="none"
              stroke="rgba(255,255,255,0.62)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Stacked gold coins visibly growing with progress */}
          <g>
            {COIN_SLOTS.slice(0, coinCount).map((slot, idx) => (
              <g
                key={idx}
                className={
                  pulseDirection === 'deposit' && idx >= Math.max(0, coinCount - 2)
                    ? 'animate-jar-coin-pop'
                    : undefined
                }
              >
                {/* Coin side rim (3D thickness) */}
                <path
                  d={`M${slot.x - 10.5} ${slot.y} L${slot.x - 10.5} ${slot.y + 4.4} A10.5 3.6 0 0 0 ${slot.x + 10.5} ${slot.y + 4.4} L${slot.x + 10.5} ${slot.y} Z`}
                  fill={`url(#coin-edge-${uid})`}
                />
                {/* Coin top face */}
                <ellipse
                  cx={slot.x}
                  cy={slot.y}
                  rx="10.5"
                  ry="3.6"
                  fill={`url(#coin-face-${uid})`}
                  stroke="#B57D1E"
                  strokeWidth="0.6"
                />
                {/* Tiny glint arc across top face */}
                <path
                  d={`M${slot.x - 6} ${slot.y - 1.1} A7 2.2 0 0 1 ${slot.x + 4} ${slot.y - 1.4}`}
                  fill="none"
                  stroke="rgba(255,255,255,0.78)"
                  strokeWidth="0.9"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>

          {/* Subtle frosted glass body gradient overlay */}
          <rect
            x="18"
            y="34"
            width="84"
            height="102"
            fill={`url(#jar-glass-${uid})`}
            pointerEvents="none"
          />

          {/* Left specular curved glass highlight */}
          <path
            d="M28 54 C26.5 72 26.5 96 29 116"
            fill="none"
            stroke="rgba(255,255,255,0.68)"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <path
            d="M28 48 L28.5 49"
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          {/* Right slender glass reflection */}
          <path
            d="M92 60 C93.5 78 93.5 98 91 114"
            fill="none"
            stroke="rgba(255,255,255,0.34)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Bottom inner glass refraction curve */}
          <path
            d="M34 129 Q60 133.5 86 129"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>

        {/* Glass neck rim ridge */}
        <path
          d="M33 34.5 Q60 37.5 87 34.5"
          fill="none"
          stroke="rgba(136, 128, 114, 0.3)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Animated falling coin on deposit */}
        {pulseDirection === 'deposit' && (
          <g
            key={`drop-${pulseKey}`}
            className="animate-jar-coin-drop"
          >
            <path
              d="M49.5 34 L49.5 38.2 A10.5 3.6 0 0 0 70.5 38.2 L70.5 34 Z"
              fill={`url(#coin-edge-${uid})`}
            />
            <ellipse
              cx="60"
              cy="34"
              rx="10.5"
              ry="3.6"
              fill={`url(#coin-face-${uid})`}
              stroke="#B57D1E"
              strokeWidth="0.6"
            />
          </g>
        )}

        {/* Soft rounded jar lid (lifts gently when a coin drops in) */}
        <g className={pulseDirection === 'deposit' ? 'animate-jar-lid-lift' : undefined}>
          {/* Lid shadow under rim */}
          <rect
            x="33"
            y="29.5"
            width="54"
            height="4"
            rx="2"
            fill="rgba(73, 70, 63, 0.14)"
          />
          {/* Soft rounded cap body */}
          <rect
            x="31"
            y="16"
            width="58"
            height="15.5"
            rx="6.5"
            fill={`url(#jar-lid-${uid})`}
            stroke="rgba(128, 112, 88, 0.36)"
            strokeWidth="1.2"
          />
          {/* Subtle top knob / bevel highlight */}
          <path
            d="M38 19.5 L82 19.5"
            stroke="rgba(255,255,255,0.58)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Tactile horizontal seam groove */}
          <path
            d="M33.5 26.5 L86.5 26.5"
            stroke="rgba(116, 98, 74, 0.22)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>

        {/* Outer glass contour reinforcement for crispness on both light & dark cards */}
        <path
          d="M36 33 L84 33 C88 33 90 36 91 40 C98.5 45.5 102 53.5 102 65 L102 112.5 C102 128 91 136 74 136 L46 136 C29 136 18 128 18 112.5 L18 65 C18 53.5 21.5 45.5 29 40 C30 36 32 33 36 33 Z"
          fill="none"
          stroke="rgba(136, 128, 114, 0.26)"
          strokeWidth="1.3"
        />
      </svg>
    </div>
  );
}

interface SavingsJarCardProps {
  goal: SavingsGoal;
  derivedStatus: SavingsGoalStatus;
  pct: number;
  currency: CurrencyCode;
  onQuickAdjust: (delta: number) => Promise<void>;
  onOpenContribute: () => void;
  onMarkAchieved: () => Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}

export function SavingsJarCard({
  goal,
  derivedStatus,
  pct,
  currency,
  onQuickAdjust,
  onOpenContribute,
  onMarkAchieved,
  onEdit,
  onDelete,
}: SavingsJarCardProps) {
  const quickAmt = useMemo(
    () => (goal.defaultAddAmount && goal.defaultAddAmount > 0 ? roundMoney(goal.defaultAddAmount) : 50),
    [goal.defaultAddAmount]
  );
  const accentColor = goal.color || '#789783';
  const ratio = Math.max(0, Math.min(1, goal.currentAmount / Math.max(1, goal.targetAmount)));
  const remaining = Math.max(0, roundMoney(goal.targetAmount - goal.currentAmount));

  const [busy, setBusy] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [pulseDirection, setPulseDirection] = useState<'deposit' | 'withdraw' | null>(null);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerPulse = (delta: number) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setPulseKey((k) => k + 1);
    setPulseDirection(delta >= 0 ? 'deposit' : 'withdraw');
    setLastDelta(delta);
    timerRef.current = window.setTimeout(() => {
      setPulseDirection(null);
      setLastDelta(null);
    }, 950);
  };

  // Detect external updates (e.g., from the custom Contribute/Withdraw modal) so jar still animates & sounds!
  const prevAmountRef = useRef(goal.currentAmount);
  const skipNextExternalSoundRef = useRef(false);
  useEffect(() => {
    const prev = prevAmountRef.current;
    prevAmountRef.current = goal.currentAmount;
    const diff = roundMoney(goal.currentAmount - prev);
    if (diff !== 0) {
      triggerPulse(diff);
      if (skipNextExternalSoundRef.current) {
        skipNextExternalSoundRef.current = false;
      } else if (diff > 0) {
        sfx.coinDeposit();
      } else {
        sfx.coinWithdraw();
      }
    }
  }, [goal.currentAmount]);

  const handleDeposit = async () => {
    if (busy) return;
    setBusy(true);
    skipNextExternalSoundRef.current = true;
    sfx.coinDeposit();
    try {
      await onQuickAdjust(quickAmt);
    } catch {
      skipNextExternalSoundRef.current = false;
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (busy || goal.currentAmount <= 0) return;
    const withdrawAmt = roundMoney(Math.min(goal.currentAmount, quickAmt));
    if (withdrawAmt <= 0) return;
    setBusy(true);
    skipNextExternalSoundRef.current = true;
    sfx.coinWithdraw();
    try {
      await onQuickAdjust(-withdrawAmt);
    } catch {
      skipNextExternalSoundRef.current = false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="daybloom-card relative p-5 sm:p-6 flex items-center gap-4 sm:gap-5 rounded-[1.5rem] transition-all duration-300 hover:-translate-y-0.5"
      style={{
        borderColor:
          derivedStatus === 'ready' || derivedStatus === 'achieved'
            ? withAlpha(accentColor, 0.42)
            : undefined,
      }}
    >
      {/* Left: Rounded glass jar with rising tinted fill & stacked gold coins */}
      <SavingsJarIllustration
        ratio={ratio}
        color={derivedStatus === 'achieved' ? '#5C7B67' : accentColor}
        isComplete={derivedStatus === 'ready' || derivedStatus === 'achieved'}
        pulseKey={pulseKey}
        pulseDirection={pulseDirection}
      />

      {/* Right: Title, bold saved amount, target line, and compact quick-action buttons */}
      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
        {/* Top row: Goal title + status badge + Edit/Delete */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-editorial text-lg sm:text-xl text-ink leading-snug truncate">
                {goal.name}
              </h3>
              {derivedStatus === 'ready' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F5E3D4] dark:bg-[#423326] text-[#8F5C30] dark:text-[#ECC7A0] px-2 py-0.5 text-[10px] font-medium shrink-0">
                  <Sparkles className="w-2.5 h-2.5" /> Ready
                </span>
              )}
              {derivedStatus === 'achieved' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-soft-green text-[#2F4D37] dark:text-[#CBE3CF] px-2 py-0.5 text-[10px] font-medium shrink-0">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Achieved
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mr-1.5 -mt-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${goal.name}`}
              title="Edit goal"
              className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${goal.name}`}
              title="Delete goal"
              className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Balance readout: bold saved amount + "of [target]" underneath */}
        <div className="relative">
          <div className="flex items-baseline gap-2">
            <span
              key={pulseKey > 0 ? `bal-${pulseKey}` : 'bal-idle'}
              className={`text-2xl sm:text-[1.75rem] font-bold tracking-tight tabular-nums leading-none transition-colors duration-300 ${
                pulseDirection === 'deposit'
                  ? 'text-[#3F6B4B] dark:text-[#98C2A2] animate-jar-balance-bump'
                  : pulseDirection === 'withdraw'
                  ? 'text-[#B25C4F] dark:text-[#E59B8F] animate-jar-balance-bump'
                  : 'text-ink'
              }`}
            >
              {formatMoney(goal.currentAmount, currency)}
            </span>

            {lastDelta !== null && (
              <span
                key={`delta-${pulseKey}`}
                className={`text-xs font-semibold tabular-nums animate-jar-delta-float pointer-events-none ${
                  lastDelta >= 0
                    ? 'text-[#3F6B4B] dark:text-[#98C2A2]'
                    : 'text-[#B25C4F] dark:text-[#E59B8F]'
                }`}
                aria-hidden="true"
              >
                {lastDelta >= 0 ? `+${formatMoney(lastDelta, currency)}` : `-${formatMoney(Math.abs(lastDelta), currency)}`}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-ink-muted tabular-nums mt-1 leading-snug">
            of {formatMoney(goal.targetAmount, currency)}
            <span className="ml-1.5 font-medium text-ink/70">· {pct}%</span>
          </p>

          {(remaining > 0 || goal.deadline) && (
            <p className="text-[11px] text-ink-muted/85 tabular-nums mt-0.5 truncate">
              {remaining > 0 ? `${formatMoney(remaining, currency)} to go` : 'Target reached'}
              {goal.deadline ? ` · By ${goal.deadline}` : ''}
            </p>
          )}
        </div>

        {/* Bottom row: compact quick-action buttons (+ preset deposit, - withdraw/adjust, custom adjust) */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDeposit()}
            title={`Deposit ${formatMoney(quickAmt, currency)}`}
            aria-label={`Deposit ${formatMoney(quickAmt, currency)} to ${goal.name}`}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-semibold tabular-nums transition-all active:scale-95 disabled:opacity-50 shadow-[0_1px_2px_rgba(73,70,63,0.06)] hover:brightness-95"
            style={{
              backgroundColor: withAlpha(derivedStatus === 'achieved' ? '#5C7B67' : accentColor, 0.2),
              color: derivedStatus === 'achieved' ? '#365842' : undefined,
            }}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] text-ink" />
            <span className="text-ink">{formatMoney(quickAmt, currency)}</span>
          </button>

          <button
            type="button"
            disabled={busy || goal.currentAmount <= 0}
            onClick={() => void handleWithdraw()}
            title={
              goal.currentAmount > 0
                ? `Withdraw ${formatMoney(Math.min(goal.currentAmount, quickAmt), currency)}`
                : 'Nothing to withdraw'
            }
            aria-label={`Withdraw ${formatMoney(Math.min(goal.currentAmount, quickAmt), currency)} from ${goal.name}`}
            className="w-8 h-8 rounded-full bg-sand hover:bg-ink/10 text-ink flex items-center justify-center transition-all active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={onOpenContribute}
            title="Custom deposit or withdraw"
            aria-label={`Adjust ${goal.name} balance`}
            className="w-8 h-8 rounded-full bg-transparent hover:bg-sand text-ink-muted hover:text-ink border border-line flex items-center justify-center transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          {derivedStatus === 'ready' && (
            <button
              type="button"
              onClick={() => void onMarkAchieved()}
              className="h-8 px-3 rounded-full bg-[#5C7B67] text-white text-xs font-medium hover:opacity-90 transition-opacity ml-auto"
            >
              Mark achieved
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

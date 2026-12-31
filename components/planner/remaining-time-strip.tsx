'use client';

import React, { useMemo, useSyncExternalStore } from 'react';
import { addDays, format } from 'date-fns';
import { CalendarDays, CalendarRange, Hourglass } from 'lucide-react';

const MS_PER_DAY = 86_400_000;

export interface PeriodStats {
  id: 'week' | 'month' | 'year';
  label: string;
  context: string;
  daysLeft: number;
  elapsedDays: number;
  totalDays: number;
  elapsedPct: number;
  accentColor: string;
  trackTint: string;
  barWidthPct: number;
  metaText: string;
}

function getLocalDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
}

function subscribeToLocalDay(onStoreChange: () => void): () => void {
  let timerId: number | null = null;

  const scheduleNextMidnight = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    const now = new Date();
    // +50ms buffer so Date() reliably lands on the new local calendar day
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      50
    );
    const delay = Math.max(250, nextMidnight.getTime() - now.getTime());
    timerId = window.setTimeout(() => {
      onStoreChange();
      scheduleNextMidnight();
    }, delay);
  };

  const handleResume = () => {
    if (document.visibilityState === 'visible') {
      onStoreChange();
      scheduleNextMidnight();
    }
  };

  const handleFocus = () => {
    onStoreChange();
    scheduleNextMidnight();
  };

  scheduleNextMidnight();
  document.addEventListener('visibilitychange', handleResume);
  window.addEventListener('focus', handleFocus);

  return () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    document.removeEventListener('visibilitychange', handleResume);
    window.removeEventListener('focus', handleFocus);
  };
}

function localDayNumber(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month, day) / MS_PER_DAY);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function computeRemainingPeriods(dateKeyStr: string, weekStartsOn: 0 | 1): PeriodStats[] {
  const [yStr, mStr, dStr] = dateKeyStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const localDate = new Date(year, month, day);

  // Week (respects account weekStartsOn: 0 = Sun, 1 = Mon)
  const weekDayIndex = (localDate.getDay() - weekStartsOn + 7) % 7; // 0..6
  const weekTotal = 7;
  const weekElapsed = weekDayIndex + 1;
  const weekLeft = weekTotal - weekElapsed;
  const weekStart = addDays(localDate, -weekDayIndex);
  const weekEnd = addDays(weekStart, 6);
  const weekContext =
    weekStart.getMonth() === weekEnd.getMonth()
      ? `${format(weekStart, 'd')}–${format(weekEnd, 'd MMM')}`
      : `${format(weekStart, 'd MMM')} – ${format(weekEnd, 'd MMM')}`;
  const weekPct = Math.round((weekElapsed / weekTotal) * 100);

  // Month (handles 28/29/30/31-day months & leap-year February automatically)
  const monthTotal = new Date(year, month + 1, 0).getDate();
  const monthElapsed = day;
  const monthLeft = Math.max(0, monthTotal - monthElapsed);
  const monthPct = Math.round((monthElapsed / monthTotal) * 100);
  const monthContext = format(localDate, 'MMMM');

  // Year (DST-safe UTC day arithmetic + leap-year aware)
  const leap = isLeapYear(year);
  const yearTotal = leap ? 366 : 365;
  const yearElapsed = localDayNumber(year, month, day) - localDayNumber(year, 0, 1) + 1;
  const yearLeft = Math.max(0, yearTotal - yearElapsed);
  const yearPct = Math.round((yearElapsed / yearTotal) * 100);
  const yearContext = leap ? `${year} · leap` : `${year}`;

  return [
    {
      id: 'week',
      label: 'This week',
      context: weekContext,
      daysLeft: weekLeft,
      elapsedDays: weekElapsed,
      totalDays: weekTotal,
      elapsedPct: weekPct,
      accentColor: '#789783',
      trackTint: 'rgba(120, 151, 131, 0.14)',
      barWidthPct: (weekElapsed / weekTotal) * 100,
      metaText: `Day ${weekElapsed} of ${weekTotal}`,
    },
    {
      id: 'month',
      label: 'This month',
      context: monthContext,
      daysLeft: monthLeft,
      elapsedDays: monthElapsed,
      totalDays: monthTotal,
      elapsedPct: monthPct,
      accentColor: '#6B93B8',
      trackTint: 'rgba(107, 147, 184, 0.14)',
      barWidthPct: (monthElapsed / monthTotal) * 100,
      metaText: `Day ${monthElapsed} of ${monthTotal}`,
    },
    {
      id: 'year',
      label: 'This year',
      context: yearContext,
      daysLeft: yearLeft,
      elapsedDays: yearElapsed,
      totalDays: yearTotal,
      elapsedPct: yearPct,
      accentColor: '#C28B5B',
      trackTint: 'rgba(194, 139, 91, 0.15)',
      barWidthPct: (yearElapsed / yearTotal) * 100,
      metaText: `Day ${yearElapsed} of ${yearTotal}`,
    },
  ];
}

const PERIOD_ICONS = {
  week: CalendarDays,
  month: CalendarRange,
  year: Hourglass,
} as const;

interface RemainingTimeStripProps {
  weekStartsOn?: 0 | 1;
}

export function RemainingTimeStrip({ weekStartsOn = 1 }: RemainingTimeStripProps) {
  const dateKeyStr = useSyncExternalStore(
    subscribeToLocalDay,
    getLocalDateKey,
    () => null
  );

  const periods = useMemo(
    () => (dateKeyStr ? computeRemainingPeriods(dateKeyStr, weekStartsOn) : null),
    [dateKeyStr, weekStartsOn]
  );

  if (!periods) {
    return (
      <section
        aria-label="Remaining time in week, month, and year"
        className="daybloom-card overflow-hidden"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
          {(['This week', 'This month', 'This year'] as const).map((label) => (
            <div key={label} className="px-4 py-3.5 sm:px-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  {label}
                </span>
                <span className="h-3 w-16 rounded-full bg-sand/80" />
              </div>
              <div className="h-7 w-24 rounded-lg bg-sand/70" />
              <div className="h-1.5 w-full rounded-full bg-sand" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Remaining time in week, month, and year"
      className="daybloom-card overflow-hidden"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
        {periods.map((period) => {
          const Icon = PERIOD_ICONS[period.id];
          const isLastDay = period.daysLeft === 0;
          const unitLabel = period.daysLeft === 1 ? 'day left' : 'days left';

          return (
            <div
              key={period.id}
              className="px-4 py-3.5 sm:px-5 flex flex-col justify-between gap-2"
            >
              {/* Top line: period label + date range/context */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: period.trackTint, color: period.accentColor }}
                    aria-hidden="true"
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted truncate">
                    {period.label}
                  </span>
                </div>
                <span className="text-[11px] text-ink-muted tabular-nums truncate shrink-0">
                  {period.context}
                </span>
              </div>

              {/* Countdown + elapsed percentage */}
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  {isLastDay ? (
                    <span className="font-editorial text-xl sm:text-[22px] text-ink leading-none">
                      Last day
                    </span>
                  ) : (
                    <>
                      <span className="font-editorial text-2xl text-ink leading-none tabular-nums">
                        {period.daysLeft}
                      </span>
                      <span className="text-xs text-ink-muted leading-none">
                        {unitLabel}
                      </span>
                    </>
                  )}
                </div>
                <span className="text-xs font-medium text-ink-muted tabular-nums shrink-0">
                  {period.elapsedPct}%
                </span>
              </div>

              {/* Subtle progress bar + day position */}
              <div className="space-y-1">
                <div
                  className="h-1.5 w-full rounded-full bg-sand overflow-hidden"
                  role="progressbar"
                  aria-label={`${period.label} progress`}
                  aria-valuenow={period.elapsedPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{
                      width: `${Math.max(0, Math.min(100, period.barWidthPct))}%`,
                      backgroundColor: period.accentColor,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
                  <span>{period.metaText}</span>
                  <span>
                    {isLastDay
                      ? '0 days left'
                      : `${Math.max(0, 100 - period.elapsedPct)}% remaining`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

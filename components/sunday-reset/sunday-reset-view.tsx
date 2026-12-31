'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { addDays, format } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarArrowUp,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import { MoodFace } from '@/components/illustrations/botanical-icons';
import { SundayResetIllustration } from '@/components/sunday-reset/sunday-reset-illustration';
import {
  ProgressRing,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import {
  findWaterHabit,
  formatOverdueLabel,
  mergeWaterIntoHabitLogs,
  todayKey,
} from '@/lib/format';
import {
  computeNextWeekLoad,
  computeWeekMetrics,
  formatDurationCompact,
  getWeekBounds,
} from '@/lib/weekly-reset';
import { EVENT_COLORS, type WeeklyReset } from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

const STEPS = [
  { id: 0, label: 'Look back' },
  { id: 1, label: 'Put it into words' },
  { id: 2, label: 'Loose ends' },
  { id: 3, label: 'The week ahead' },
  { id: 4, label: 'Close' },
] as const;

const RATING_OPTIONS = [
  { value: 1, label: 'Rough', note: 'A heavy stretch', tone: 'bg-[#F3DDD8] text-[#7D3A30] border-[#DFB6AE] dark:bg-[#422B27] dark:text-[#F4CAC3] dark:border-[#6D4640]' },
  { value: 2, label: 'Heavy', note: 'More effort than ease', tone: 'bg-[#F5E3D4] text-[#734A2B] border-[#E4C6AC] dark:bg-[#423326] dark:text-[#E9C9AE] dark:border-[#6B503B]' },
  { value: 3, label: 'Steady', note: 'Grounded & manageable', tone: 'bg-[#EFEAE0] text-[#594C38] border-[#DAD1BE] dark:bg-[#36322A] dark:text-[#D8CCB8] dark:border-[#554E41]' },
  { value: 4, label: 'Good', note: 'Warm momentum', tone: 'bg-[#DCE7F0] text-[#2F4B63] border-[#B9CEE0] dark:bg-[#263542] dark:text-[#B8D2E8] dark:border-[#3D556A]' },
  { value: 5, label: 'Wonderful', note: 'Deeply aligned', tone: 'bg-[#DCE8D9] text-[#2E4F37] border-[#B8D1B2] dark:bg-[#2B3B2E] dark:text-[#B6D9BE] dark:border-[#425B47]' },
] as const;

function emptyPriorities(list?: string[]): string[] {
  const padded = Array.from({ length: 5 }, (_, i) => list?.[i] ?? '');
  return padded;
}

function DeltaText({
  value,
  unit = '',
  decimals = 0,
}: {
  value: number | null;
  unit?: string;
  decimals?: number;
}) {
  if (value === null) {
    return <span className="text-xs text-ink-muted">No prior week data</span>;
  }
  const rounded = decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);
  if (rounded === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
        <Minus className="w-3 h-3" />
        Same as prev. week
      </span>
    );
  }
  const positive = rounded > 0;
  const formatted = `${positive ? '+' : ''}${rounded}${unit}`;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
        positive
          ? 'text-[#446B4F] dark:text-[#9AC9A6]'
          : 'text-[#A24E41] dark:text-[#E8A59A]'
      }`}
    >
      {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
      {formatted} vs prev. week
    </span>
  );
}

export function SundayResetView() {
  const {
    account,
    habits,
    habitLogs,
    waterLogs,
    moodLogs,
    tasks,
    events,
    focusSessions,
    sleepLogs,
    journalEntries,
    notes,
    weeklyResets,
    saveWeeklyReset,
    toggleTask,
    deleteTask,
    rescheduleTasksToDate,
    saveTask,
    notify,
  } = useDaybloom();

  const todayStr = todayKey();
  const currentWeekBounds = useMemo(() => getWeekBounds(new Date()), []);
  const [weekOffset, setWeekOffset] = useState(0); // 0 = current week, -1 = last week, etc.
  const [showWeekPicker, setShowWeekPicker] = useState(false);

  const bounds = useMemo(
    () => getWeekBounds(addDays(currentWeekBounds.start, weekOffset * 7)),
    [currentWeekBounds.start, weekOffset]
  );
  const nextBounds = useMemo(
    () => getWeekBounds(addDays(bounds.start, 7)),
    [bounds.start]
  );

  const savedRecord: WeeklyReset | undefined = useMemo(
    () => weeklyResets.find((w) => w.id === bounds.startKey || w.weekStart === bounds.startKey),
    [weeklyResets, bounds.startKey]
  );

  // Local editable draft state keyed by active weekStart
  const [activeStep, setActiveStep] = useState(0);
  const [proudOf, setProudOf] = useState('');
  const [feltHeavy, setFeltHeavy] = useState('');
  const [doDifferently, setDoDifferently] = useState('');
  const [priorities, setPriorities] = useState<string[]>(() => emptyPriorities());
  const [rating, setRating] = useState<number>(0);
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [carryingAll, setCarryingAll] = useState(false);
  const [sentPriorityIdx, setSentPriorityIdx] = useState<Record<number, boolean>>({});
  const hydratedWeekRef = useRef<string | null>(null);
  const lastWeekKeyRef = useRef<string | null>(null);

  // Sync local draft only when switching weeks or when a saved record first arrives
  useEffect(() => {
    const isNewWeek = lastWeekKeyRef.current !== bounds.startKey;
    const syncKey = `${bounds.startKey}:${savedRecord ? 'loaded' : 'empty'}`;
    if (!isNewWeek && hydratedWeekRef.current === syncKey) return;

    const transitioningFromEmptySave =
      !isNewWeek && hydratedWeekRef.current === `${bounds.startKey}:empty` && Boolean(savedRecord);

    lastWeekKeyRef.current = bounds.startKey;
    hydratedWeekRef.current = syncKey;

    if (transitioningFromEmptySave) {
      return;
    }

    setProudOf(savedRecord?.proudOf ?? '');
    setFeltHeavy(savedRecord?.feltHeavy ?? '');
    setDoDifferently(savedRecord?.doDifferently ?? '');
    setPriorities(emptyPriorities(savedRecord?.nextPriorities));
    setRating(savedRecord?.rating ?? 0);
    setActiveStep(savedRecord?.closed ? 4 : savedRecord?.lastStep ?? 0);
    setSentPriorityIdx({});
    setSavingState('idle');
  }, [bounds.startKey, savedRecord]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const waterHabit = useMemo(() => findWaterHabit(activeHabits), [activeHabits]);
  const effectiveHabitLogs = useMemo(
    () => mergeWaterIntoHabitLogs(habitLogs, waterLogs, waterHabit, account?.waterGoal),
    [habitLogs, waterLogs, waterHabit, account?.waterGoal]
  );

  const metrics = useMemo(
    () =>
      computeWeekMetrics({
        bounds,
        habits,
        habitLogs: effectiveHabitLogs,
        moodLogs,
        tasks,
        focusSessions,
        sleepLogs,
        journalEntries,
        notes,
      }),
    [bounds, habits, effectiveHabitLogs, moodLogs, tasks, focusSessions, sleepLogs, journalEntries, notes]
  );

  const nextWeekLoad = useMemo(
    () => computeNextWeekLoad(nextBounds, events, tasks),
    [nextBounds, events, tasks]
  );

  // Remaining open / overdue tasks relevant to this week
  const looseEndTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed && t.date <= bounds.endKey)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [tasks, bounds.endKey]);

  const overdueLooseCount = useMemo(
    () => looseEndTasks.filter((t) => t.date < bounds.startKey).length,
    [looseEndTasks, bounds.startKey]
  );

  const persistWeek = useCallback(
    async (
      overrides?: Partial<{
        proudOf: string;
        feltHeavy: string;
        doDifferently: string;
        nextPriorities: string[];
        rating: number;
        closed: boolean;
        closedAtMs?: number;
        lastStep: number;
      }>,
      silent = true
    ) => {
      const cleanPriorities = (overrides?.nextPriorities ?? priorities)
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 5);

      const nextClosed = overrides?.closed ?? savedRecord?.closed ?? false;
      const nextClosedAt =
        overrides?.closedAtMs !== undefined
          ? overrides.closedAtMs
          : nextClosed
          ? savedRecord?.closedAtMs ?? Date.now()
          : savedRecord?.closedAtMs;

      setSavingState('saving');
      try {
        await saveWeeklyReset(
          {
            weekStart: bounds.startKey,
            weekEnd: bounds.endKey,
            weekNumber: bounds.weekNumber,
            year: bounds.isoYear,
            proudOf: (overrides?.proudOf ?? proudOf).slice(0, 3000),
            feltHeavy: (overrides?.feltHeavy ?? feltHeavy).slice(0, 3000),
            doDifferently: (overrides?.doDifferently ?? doDifferently).slice(0, 3000),
            nextPriorities: cleanPriorities,
            rating: overrides?.rating ?? rating,
            closed: nextClosed,
            ...(typeof nextClosedAt === 'number' ? { closedAtMs: nextClosedAt } : {}),
            lastStep: overrides?.lastStep ?? activeStep,
          },
          silent
        );
        setSavingState('saved');
      } catch {
        setSavingState('idle');
      }
    },
    [
      bounds,
      proudOf,
      feltHeavy,
      doDifferently,
      priorities,
      rating,
      activeStep,
      savedRecord,
      saveWeeklyReset,
    ]
  );

  const hasUnsavedChanges = useMemo(() => {
    const savedPriorities = (savedRecord?.nextPriorities ?? []).filter(Boolean);
    const localPriorities = priorities.map((p) => p.trim()).filter(Boolean);
    return (
      proudOf !== (savedRecord?.proudOf ?? '') ||
      feltHeavy !== (savedRecord?.feltHeavy ?? '') ||
      doDifferently !== (savedRecord?.doDifferently ?? '') ||
      rating !== (savedRecord?.rating ?? 0) ||
      JSON.stringify(localPriorities) !== JSON.stringify(savedPriorities)
    );
  }, [proudOf, feltHeavy, doDifferently, priorities, rating, savedRecord]);

  const goToStep = async (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(4, nextIdx));
    sfx.microTick(0.95 + clamped * 0.05);
    if (hasUnsavedChanges || savedRecord) {
      void persistWeek({ lastStep: clamped }, true);
    }
    setActiveStep(clamped);
  };

  const handleCarryAllNextWeek = async () => {
    if (carryingAll || looseEndTasks.length === 0) return;
    setCarryingAll(true);
    try {
      await rescheduleTasksToDate(
        looseEndTasks.map((t) => t.id),
        nextBounds.startKey
      );
    } finally {
      setCarryingAll(false);
    }
  };

  const handleSendPriorityToPlanner = async (idx: number) => {
    const title = priorities[idx]?.trim();
    if (!title) return;
    await saveTask({
      title: title.slice(0, 160),
      date: nextBounds.startKey,
      category: 'Personal',
      priority: 'high',
      color: EVENT_COLORS.Personal || '#789783',
      completed: false,
      isTopThree: idx < 3,
    });
    setSentPriorityIdx((prev) => ({ ...prev, [idx]: true }));
    await persistWeek({}, true);
  };

  const handleCloseWeek = async () => {
    if (rating < 1) {
      notify('Choose how this week felt before closing.', 'info');
      return;
    }
    sfx.habitComplete('calm');
    await persistWeek(
      {
        rating,
        closed: true,
        closedAtMs: Date.now(),
        lastStep: 4,
      },
      false
    );
  };

  const handleReopenWeek = async () => {
    await persistWeek({ closed: false, lastStep: 4 }, true);
    notify('Week reopened for editing', 'info');
  };

  // Step completion indicators for the horizontal stepper
  const stepDoneFlags = [
    true, // Look back is always available live
    Boolean(proudOf.trim() || feltHeavy.trim() || doDifferently.trim()),
    looseEndTasks.length === 0,
    priorities.some((p) => p.trim().length > 0),
    Boolean(savedRecord?.closed),
  ];

  // Recent 8 weeks list for quick jumping
  const recentWeeks = useMemo(
    () =>
      Array.from({ length: 8 }, (_, idx) => {
        const offset = -idx;
        const wb = getWeekBounds(addDays(currentWeekBounds.start, offset * 7));
        const rec = weeklyResets.find((w) => w.id === wb.startKey || w.weekStart === wb.startKey);
        return { offset, bounds: wb, closed: Boolean(rec?.closed), rating: rec?.rating ?? 0 };
      }),
    [currentWeekBounds.start, weeklyResets]
  );

  const selectedRatingMeta = RATING_OPTIONS.find((r) => r.value === rating);
  const maxLoadScore = Math.max(4, ...nextWeekLoad.days.map((d) => d.loadScore));

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Week Range Selector */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Weekly review</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Week {bounds.weekNumber} · {bounds.isoYear}
            </span>
            {savedRecord?.closed && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#4E7358] dark:text-[#9FCDA9] font-medium">Closed</span>
              </>
            )}
            {savingState === 'saving' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Saving…</span>
              </>
            )}
            {savingState === 'saved' && !hasUnsavedChanges && (
              <>
                <span aria-hidden="true">·</span>
                <span>Saved</span>
              </>
            )}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight text-balance">
            Sunday Reset
          </h1>
        </div>

        {/* Week Selector Controls */}
        <div className="relative flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-card border border-line shadow-xs">
            <button
              type="button"
              onClick={() => {
                sfx.microTick(0.94);
                setWeekOffset((o) => o - 1);
              }}
              aria-label="Previous week"
              className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-sand transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.microTick();
                setShowWeekPicker((v) => !v);
              }}
              className="px-3.5 py-1.5 rounded-full text-sm font-medium text-ink hover:bg-sand/70 transition-colors whitespace-nowrap tabular-nums"
              title="Jump to a recent week"
            >
              {bounds.rangeLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.microTick(1.05);
                setWeekOffset((o) => o + 1);
              }}
              aria-label="Next week"
              className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-sand transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {weekOffset !== 0 && (
            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                setShowWeekPicker(false);
              }}
              className="px-3.5 py-2 rounded-full bg-sand text-xs font-medium text-ink hover:opacity-85 transition-opacity whitespace-nowrap"
            >
              This week
            </button>
          )}

          {showWeekPicker && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setShowWeekPicker(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 top-full mt-2 z-30 w-72 rounded-2xl bg-card border border-line shadow-xl p-2 space-y-0.5">
                <p className="px-3 py-1.5 text-[11px] font-medium text-ink-muted">
                  Jump to a week
                </p>
                {recentWeeks.map(({ offset, bounds: wb, closed, rating: wkRating }) => (
                  <button
                    key={wb.startKey}
                    type="button"
                    onClick={() => {
                      setWeekOffset(offset);
                      setShowWeekPicker(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                      offset === weekOffset
                        ? 'bg-soft-green/70 text-[#2E4F37] dark:bg-[#2B3B2E] dark:text-[#C8E4CE] font-semibold'
                        : 'text-ink hover:bg-sand/70'
                    }`}
                  >
                    <span className="tabular-nums">
                      W{wb.weekNumber} · {wb.rangeLabel}
                    </span>
                    <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
                      {closed ? `Closed${wkRating ? ` · ${wkRating}/5` : ''}` : offset === 0 ? 'Current' : 'Open'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </header>

      {/* Clickable Horizontal 5-Step Stepper */}
      <nav
        aria-label="Weekly reset steps"
        className="daybloom-card p-2 sm:p-2.5 overflow-x-auto"
      >
        <ol className="flex items-center gap-1 min-w-max sm:min-w-0">
          {STEPS.map((step, idx) => {
            const isActive = activeStep === step.id;
            const isDone = stepDoneFlags[idx] && idx > 0;
            return (
              <li key={step.id} className="flex-1 min-w-[116px] sm:min-w-0">
                <button
                  type="button"
                  onClick={() => void goToStep(step.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#789783] text-white shadow-xs'
                      : 'text-ink-muted hover:bg-sand/70 hover:text-ink'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : isDone
                        ? 'bg-soft-green text-[#3B6146] dark:bg-[#2B3B2E] dark:text-[#A5D1AE]'
                        : 'bg-sand text-ink-muted'
                    }`}
                  >
                    {isDone && !isActive ? <Check className="w-3 h-3 stroke-[2.5]" /> : idx + 1}
                  </span>
                  <span className="truncate">{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Active Step Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${bounds.startKey}-step-${activeStep}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* STEP 1: LOOK BACK */}
          {activeStep === 0 && (
            <div className="space-y-5">
              {/* Mon–Sun Mood & Progress Rings */}
              <section className="daybloom-card p-6 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                  <div>
                    <h2 className="font-editorial text-2xl text-ink leading-tight">
                      Your week at a glance
                    </h2>
                    <p className="text-sm text-ink-muted mt-0.5">
                      Daily habit completion rings paired with your logged mood from Monday to Sunday.
                    </p>
                  </div>
                  <span className="text-xs text-ink-muted tabular-nums shrink-0">
                    {activeHabits.length} active {activeHabits.length === 1 ? 'habit' : 'habits'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
                  {metrics.days.map((day) => {
                    const isToday = day.dateKey === todayStr;
                    return (
                      <div
                        key={day.dateKey}
                        title={`${day.shortLabel} ${day.dayNum}: ${day.habitsDone}/${day.habitsTotal} habits${day.mood ? ` · Mood: ${day.mood}` : ''}${day.focusMinutes > 0 ? ` · ${formatDurationCompact(day.focusMinutes)} focus` : ''}`}
                        className={`flex flex-col items-center gap-2.5 p-3.5 rounded-2xl transition-colors ${
                          isToday
                            ? 'bg-soft-green/45 dark:bg-[#2B3B2E]/60'
                            : 'bg-sand/50 dark:bg-[#2E2B25]/70'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className={`font-medium ${isToday ? 'text-[#3F6349] dark:text-[#A9D1B1]' : 'text-ink-muted'}`}>
                            {day.shortLabel}
                          </span>
                          <span className="text-ink-muted/80 tabular-nums">{day.dayNum}</span>
                        </div>

                        <div className="relative flex items-center justify-center">
                          <ProgressRing
                            value={day.habitPct}
                            size={66}
                            stroke={5.5}
                            color={day.habitPct >= 80 ? '#5C7B67' : day.habitPct >= 40 ? '#789783' : '#C2945B'}
                            label=""
                          />
                          <div className="absolute inset-0 flex items-center justify-center">
                            {day.mood ? (
                              <MoodFace mood={day.mood} size={34} />
                            ) : (
                              <span className="text-xs font-semibold tabular-nums text-ink">
                                {day.habitPct}%
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-center leading-tight">
                          <p className="text-xs font-medium text-ink tabular-nums">
                            {day.habitsDone}/{day.habitsTotal}
                          </p>
                          <p className="text-[11px] text-ink-muted capitalize mt-0.5">
                            {day.mood ? day.mood : `${day.habitPct}%`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 4 Summary Cards with Previous-Period Deltas */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="daybloom-card p-5 sm:p-6 space-y-2">
                  <p className="text-xs font-medium text-ink-muted">Habits completed</p>
                  <p className="font-editorial text-3xl text-ink tabular-nums">
                    {metrics.habitPct}%
                  </p>
                  <DeltaText value={metrics.habitDelta} unit="%" />
                </div>

                <div className="daybloom-card p-5 sm:p-6 space-y-2">
                  <p className="text-xs font-medium text-ink-muted">Tasks completed</p>
                  <p className="font-editorial text-3xl text-ink tabular-nums">
                    {metrics.tasksCompleted}
                    {metrics.tasksTotalInWeek > 0 && (
                      <span className="text-lg font-sans text-ink-muted font-normal">
                        {' '}
                        / {metrics.tasksTotalInWeek}
                      </span>
                    )}
                  </p>
                  <DeltaText value={metrics.tasksDelta} />
                </div>

                <div className="daybloom-card p-5 sm:p-6 space-y-2">
                  <p className="text-xs font-medium text-ink-muted">Focus duration</p>
                  <p className="font-editorial text-3xl text-ink tabular-nums">
                    {formatDurationCompact(metrics.focusMinutes)}
                  </p>
                  <DeltaText value={metrics.focusDelta} unit="m" />
                </div>

                <div className="daybloom-card p-5 sm:p-6 space-y-2">
                  <p className="text-xs font-medium text-ink-muted">Sleep / night</p>
                  <p className="font-editorial text-3xl text-ink tabular-nums">
                    {metrics.avgSleepHours !== null ? `${metrics.avgSleepHours}h` : '—'}
                  </p>
                  <DeltaText value={metrics.sleepDelta} unit="h" decimals={1} />
                </div>
              </section>

              {/* Highlights Strip */}
              <section className="daybloom-card p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-line">
                  <h3 className="font-editorial text-xl text-ink">Highlights from this week</h3>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {metrics.weekJournalEntries.length} journal · {metrics.weekNotesCount} notes updated
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                  <div className="space-y-1">
                    <p className="text-xs text-ink-muted">Strongest day</p>
                    <p className="text-sm font-medium text-ink">
                      {metrics.bestHabitDay
                        ? `${metrics.bestHabitDay.shortLabel} ${metrics.bestHabitDay.dayNum} · ${metrics.bestHabitDay.habitPct}% habits`
                        : 'Log habits to see your peak day'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-ink-muted">Top focus area</p>
                    <p className="text-sm font-medium text-ink tabular-nums">
                      {metrics.topFocusCategory
                        ? `${metrics.topFocusCategory.name} · ${formatDurationCompact(metrics.topFocusCategory.minutes)}`
                        : 'No focus sessions recorded'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-ink-muted">Most frequent mood</p>
                    <p className="text-sm font-medium text-ink capitalize">
                      {metrics.dominantMood ?? 'No mood check-ins yet'}
                    </p>
                  </div>
                </div>

                {metrics.weekJournalEntries.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-line/70 space-y-2">
                    <p className="text-xs text-ink-muted">Journal moments</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {metrics.weekJournalEntries.slice(0, 2).map((j) => (
                        <Link
                          key={j.id}
                          href="/notes"
                          className="rounded-xl bg-sand/55 hover:bg-sand p-3.5 transition-colors block"
                        >
                          <p className="text-sm font-medium text-ink truncate">{j.title}</p>
                          <p className="text-xs text-ink-muted line-clamp-2 mt-1">
                            {j.content}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* STEP 2: PUT IT INTO WORDS */}
          {activeStep === 1 && (
            <section className="daybloom-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-ink leading-tight">
                    Put it into words
                  </h2>
                  <p className="text-sm text-ink-muted mt-1">
                    A quiet pause to honor what worked, release what lingered, and choose a gentler rhythm.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void persistWeek({}, false)}
                  className={secondaryBtnClass}
                >
                  Save reflection
                </button>
              </div>

              {metrics.weekJournalEntries.length > 0 && (
                <div className="rounded-2xl bg-soft-green/35 dark:bg-[#2B3B2E]/50 px-4 py-3 text-xs text-ink-muted">
                  From your journal this week:{' '}
                  <span className="text-ink font-medium">
                    {metrics.weekJournalEntries
                      .slice(0, 3)
                      .map((j) => `“${j.title}”`)
                      .join(' · ')}
                  </span>
                </div>
              )}

              <div className="space-y-5">
                <div>
                  <label htmlFor="reset-proud" className={labelClass}>
                    What are you proud of?
                  </label>
                  <textarea
                    id="reset-proud"
                    rows={4}
                    maxLength={3000}
                    value={proudOf}
                    onChange={(e) => setProudOf(e.target.value)}
                    onBlur={() => void persistWeek({ proudOf }, true)}
                    placeholder="Small wins, steady habits, moments you showed up for yourself…"
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                </div>

                <div>
                  <label htmlFor="reset-heavy" className={labelClass}>
                    What felt heavy?
                  </label>
                  <textarea
                    id="reset-heavy"
                    rows={4}
                    maxLength={3000}
                    value={feltHeavy}
                    onChange={(e) => setFeltHeavy(e.target.value)}
                    onBlur={() => void persistWeek({ feltHeavy }, true)}
                    placeholder="Moments that drained your energy, friction points, or things you carried longer than needed…"
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                </div>

                <div>
                  <label htmlFor="reset-differently" className={labelClass}>
                    What will you do differently?
                  </label>
                  <textarea
                    id="reset-differently"
                    rows={4}
                    maxLength={3000}
                    value={doDifferently}
                    onChange={(e) => setDoDifferently(e.target.value)}
                    onBlur={() => void persistWeek({ doDifferently }, true)}
                    placeholder="One concrete adjustment, boundary, or calmer starting point for the week ahead…"
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                </div>
              </div>
            </section>
          )}

          {/* STEP 3: LOOSE ENDS */}
          {activeStep === 2 && (
            <section className="daybloom-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-ink leading-tight">
                    Loose ends
                  </h2>
                  <p className="text-sm text-ink-muted mt-1">
                    {looseEndTasks.length > 0
                      ? `${looseEndTasks.length} open ${looseEndTasks.length === 1 ? 'task' : 'tasks'}${overdueLooseCount > 0 ? ` · ${overdueLooseCount} from earlier` : ''}`
                      : 'Every task up through this Sunday is settled.'}
                  </p>
                </div>

                {looseEndTasks.length > 0 && (
                  <button
                    type="button"
                    disabled={carryingAll}
                    onClick={() => void handleCarryAllNextWeek()}
                    className={primaryBtnClass}
                  >
                    <CalendarArrowUp className="w-4 h-4" />
                    {carryingAll
                      ? 'Moving…'
                      : `Carry all to ${format(nextBounds.start, 'MMM d')}`}
                  </button>
                )}
              </div>

              {looseEndTasks.length === 0 ? (
                <div className="py-10 px-4 text-center flex flex-col items-center gap-3 rounded-2xl bg-soft-green/35 dark:bg-[#2B3B2E]/45">
                  <div className="w-12 h-12 rounded-full bg-soft-green text-[#446B4F] dark:bg-[#354E3A] dark:text-[#A9D5B2] flex items-center justify-center">
                    <CircleCheck className="w-6 h-6" />
                  </div>
                  <h3 className="font-editorial text-2xl text-ink">Nothing left open</h3>
                  <p className="text-sm text-ink-muted max-w-sm">
                    Your slate is clean. Step into the week ahead without unfinished tasks tugging at your attention.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {looseEndTasks.map((t) => {
                    const isEarlier = t.date < bounds.startKey;
                    const dateLabel = isEarlier
                      ? formatOverdueLabel(t.date)
                      : format(new Date(`${t.date}T12:00:00`), 'EEE, MMM d');
                    return (
                      <li
                        key={t.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => void toggleTask(t.id)}
                            aria-label={`Mark "${t.title}" complete`}
                            className="mt-0.5 w-5 h-5 rounded-full border border-ink-muted/45 hover:border-[#789783] flex items-center justify-center shrink-0 transition-colors"
                          >
                            {t.completed && <Check className="w-3 h-3 text-[#789783]" />}
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink truncate">{t.title}</p>
                            <p className="text-xs text-ink-muted mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
                              <span
                                className={
                                  isEarlier
                                    ? 'text-[#A24E41] dark:text-[#E8A59A] font-medium'
                                    : ''
                                }
                              >
                                {dateLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{t.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{t.priority}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => void rescheduleTasksToDate([t.id], nextBounds.startKey)}
                            className="px-3 py-1.5 rounded-full bg-sand text-xs font-medium text-ink hover:bg-[#789783] hover:text-white transition-colors whitespace-nowrap"
                          >
                            Carry over
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteTask(t.id)}
                            aria-label={`Clear "${t.title}"`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-ink-muted hover:text-[#B25C4F] hover:bg-[#F8E7E4]/70 dark:hover:bg-[#422B27] transition-colors whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Clear
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* STEP 4: THE WEEK AHEAD */}
          {activeStep === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Up to 5 Priority Slots */}
              <section className="lg:col-span-7 daybloom-card p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <div>
                      <h2 className="font-editorial text-2xl text-ink leading-tight">
                        The week ahead
                      </h2>
                      <p className="text-sm text-ink-muted mt-0.5 tabular-nums">
                        Choose up to 5 meaningful priorities for {nextBounds.rangeLabel}.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {priorities.map((val, idx) => {
                      const canSend = val.trim().length > 0 && !sentPriorityIdx[idx];
                      return (
                        <div key={idx} className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-sand text-xs font-semibold text-ink-muted flex items-center justify-center tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            maxLength={200}
                            value={val}
                            onChange={(e) => {
                              const next = [...priorities];
                              next[idx] = e.target.value;
                              setPriorities(next);
                              if (sentPriorityIdx[idx]) {
                                setSentPriorityIdx((prev) => ({ ...prev, [idx]: false }));
                              }
                            }}
                            onBlur={() => void persistWeek({ nextPriorities: priorities }, true)}
                            placeholder={
                              idx === 0
                                ? 'Your #1 anchor for next week…'
                                : `Priority ${idx + 1} (optional)`
                            }
                            className={inputClass}
                          />
                          <button
                            type="button"
                            disabled={!canSend && !sentPriorityIdx[idx]}
                            onClick={() => void handleSendPriorityToPlanner(idx)}
                            title={
                              sentPriorityIdx[idx]
                                ? 'Added to Monday in Planner'
                                : `Add to Planner on ${format(nextBounds.start, 'MMM d')}`
                            }
                            aria-label={`Add priority ${idx + 1} to Planner`}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                              sentPriorityIdx[idx]
                                ? 'bg-soft-green text-[#3B6146] dark:bg-[#2B3B2E] dark:text-[#A5D1AE]'
                                : canSend
                                ? 'bg-sand text-ink-muted hover:text-ink hover:bg-soft-green/60'
                                : 'bg-sand/40 text-ink-muted/40 cursor-not-allowed'
                            }`}
                          >
                            {sentPriorityIdx[idx] ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <CalendarPlus className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>Tap the calendar icon to place a priority on {format(nextBounds.start, 'EEE, MMM d')}.</span>
                  <button
                    type="button"
                    onClick={() => void persistWeek({}, false)}
                    className="font-medium text-ink hover:underline whitespace-nowrap shrink-0"
                  >
                    Save list
                  </button>
                </div>
              </section>

              {/* Compact Mon–Sun Scheduled / Planned Load Bars */}
              <section className="lg:col-span-5 daybloom-card p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-5">
                    <div>
                      <h3 className="font-editorial text-xl text-ink leading-tight">
                        Scheduled load
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                        {nextWeekLoad.totalHours}h events · {nextWeekLoad.totalTasks} open tasks
                      </p>
                    </div>
                    <Link
                      href="/planner"
                      className="text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      Planner <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="space-y-3.5">
                    {nextWeekLoad.days.map((d) => {
                      const pct = d.loadScore === 0 ? 0 : Math.min(100, Math.round((d.loadScore / maxLoadScore) * 100));
                      const barColor =
                        d.loadLabel === 'Full'
                          ? 'bg-[#B25C4F]'
                          : d.loadLabel === 'Balanced'
                          ? 'bg-[#789783]'
                          : 'bg-[#9CB9A5]';
                      return (
                        <div key={d.dateKey} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-medium text-ink tabular-nums">
                              {d.shortLabel}{' '}
                              <span className="text-ink-muted font-normal">{d.dayNum}</span>
                            </span>
                            <span className="text-ink-muted tabular-nums">
                              {d.eventHours > 0 || d.taskCount > 0
                                ? `${d.eventHours > 0 ? `${d.eventHours}h` : ''}${d.eventHours > 0 && d.taskCount > 0 ? ' · ' : ''}${d.taskCount > 0 ? `${d.taskCount} ${d.taskCount === 1 ? 'task' : 'tasks'}` : ''} · ${d.loadLabel}`
                                : 'Open'}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-sand overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <Link
                  href="/planner"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-full bg-sand text-xs font-medium text-ink hover:opacity-85 transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule time blocks in Planner
                </Link>
              </section>
            </div>
          )}

          {/* STEP 5: CLOSE */}
          {activeStep === 4 && (
            <section className="daybloom-card p-7 sm:p-10 text-center space-y-7">
              <div className="flex flex-col items-center">
                <SundayResetIllustration
                  closed={Boolean(savedRecord?.closed)}
                  className="w-48 h-32 mb-2"
                />
                {savedRecord?.closed ? (
                  <>
                    <h2 className="font-editorial text-3xl text-ink tracking-tight text-balance">
                      This week is closed
                    </h2>
                    <p className="text-sm text-ink-muted mt-2 max-w-md leading-relaxed">
                      Week {bounds.weekNumber} ({bounds.rangeLabel}) is tucked away
                      {selectedRatingMeta ? ` as ${selectedRatingMeta.label.toLowerCase()} (${rating}/5)` : ''}.
                      {savedRecord.closedAtMs && (
                        <> Closed {format(new Date(savedRecord.closedAtMs), 'MMM d, h:mm a')}.</>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="font-editorial text-3xl text-ink tracking-tight text-balance">
                      How was this week?
                    </h2>
                    <p className="text-sm text-ink-muted mt-2 max-w-md leading-relaxed">
                      Choose a gentle rating to seal Week {bounds.weekNumber} and carry your priorities into {nextBounds.rangeLabel}.
                    </p>
                  </>
                )}
              </div>

              {/* 5-level Week Rating Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 max-w-2xl mx-auto">
                {RATING_OPTIONS.map((opt) => {
                  const selected = rating === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setRating(opt.value);
                        void persistWeek({ rating: opt.value }, true);
                      }}
                      aria-pressed={selected}
                      className={`p-3.5 rounded-2xl border text-center transition-all ${
                        selected
                          ? `${opt.tone} shadow-sm scale-[1.02]`
                          : 'bg-sand/50 border-line text-ink hover:bg-sand'
                      }`}
                    >
                      <p className="font-editorial text-2xl tabular-nums leading-none">
                        {opt.value}
                      </p>
                      <p className="text-xs font-semibold mt-1.5">{opt.label}</p>
                      <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{opt.note}</p>
                    </button>
                  );
                })}
              </div>

              {/* Compact Summary Strip */}
              <div className="max-w-xl mx-auto pt-4 border-t border-line grid grid-cols-3 gap-4 text-center tabular-nums">
                <div>
                  <p className="font-editorial text-xl text-ink">{metrics.habitPct}%</p>
                  <p className="text-xs text-ink-muted">Habits</p>
                </div>
                <div>
                  <p className="font-editorial text-xl text-ink">{metrics.tasksCompleted}</p>
                  <p className="text-xs text-ink-muted">Tasks done</p>
                </div>
                <div>
                  <p className="font-editorial text-xl text-ink">
                    {priorities.filter((p) => p.trim()).length}
                  </p>
                  <p className="text-xs text-ink-muted">Next priorities</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {savedRecord?.closed ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleReopenWeek()}
                      className={secondaryBtnClass}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reopen week
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeekOffset((o) => o + 1);
                      }}
                      className={primaryBtnClass}
                    >
                      Step into next week
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCloseWeek()}
                    className={primaryBtnClass}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Close this week
                  </button>
                )}
              </div>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Bottom Back / Next Navigation Bar */}
      <footer className="flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          disabled={activeStep === 0}
          onClick={() => void goToStep(activeStep - 1)}
          className={`${secondaryBtnClass} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <span className="text-xs text-ink-muted tabular-nums">
          Step {activeStep + 1} of {STEPS.length}
        </span>

        {activeStep < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => void goToStep(activeStep + 1)}
            className={primaryBtnClass}
          >
            Next
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <Link href="/" className={secondaryBtnClass}>
            Back to Dashboard
          </Link>
        )}
      </footer>
    </div>
  );
}

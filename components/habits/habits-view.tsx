'use client';

import React, { useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import {
  Plus,
  Flame,
  Edit3,
  Trash2,
  Check,
  Archive,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useDaybloom } from '@/components/providers/app-providers';
import { HabitFormModal } from '@/components/dashboard/habit-form-modal';
import { HabitLiquidCard } from '@/components/habits/habit-liquid-card';
import { HabitPlantIllustration } from '@/components/illustrations/botanical-icons';
import { ConsistencyHeatmap } from '@/components/dashboard/dashboard-widgets';
import { ConfirmDialog, EmptyState, primaryBtnClass } from '@/components/ui/primitives';
import {
  computeBestStreak,
  computeHabitStreak,
  dateKey,
  findWaterHabit,
  getEffectiveWaterGoal,
  mergeWaterIntoHabitLogs,
  todayKey,
} from '@/lib/format';
import type { Habit } from '@/lib/types';

export function HabitsPageView() {
  const {
    account,
    habits,
    habitLogs,
    waterLogs,
    journalEntries,
    moodLogs,
    saveHabit,
    deleteHabit,
    upsertHabitLog,
    upsertWaterLog,
    notify,
  } = useDaybloom();
  const today = todayKey();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [openMenuHabitId, setOpenMenuHabitId] = useState<string | null>(null);
  const [justBloomedId, setJustBloomedId] = useState<string | null>(null);

  const visibleHabits = useMemo(
    () => habits.filter((h) => (showArchived ? h.archived : !h.archived)),
    [habits, showArchived]
  );

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const waterHabit = useMemo(() => findWaterHabit(activeHabits), [activeHabits]);
  const waterGoal = getEffectiveWaterGoal(waterHabit, account?.waterGoal);

  const effectiveHabitLogs = useMemo(
    () => mergeWaterIntoHabitLogs(habitLogs, waterLogs, waterHabit, account?.waterGoal),
    [habitLogs, waterLogs, waterHabit, account?.waterGoal]
  );

  const todayLogsMap = useMemo(() => {
    const m = new Map<string, { value: number; completed: boolean }>();
    for (const l of effectiveHabitLogs) {
      if (l.date === today) m.set(l.habitId, { value: l.value, completed: l.completed });
    }
    return m;
  }, [effectiveHabitLogs, today]);

  const handleToggleHabit = async (h: Habit) => {
    if (waterHabit && h.id === waterHabit.id) {
      const nextDone = !(todayLogsMap.get(h.id)?.completed);
      if (nextDone) {
        setJustBloomedId(h.id);
        setTimeout(() => setJustBloomedId(null), 500);
        notify(`${h.name} complete · +${h.xpValue ?? 15} XP`);
      }
      await upsertWaterLog(today, nextDone ? waterGoal : 0, waterGoal);
      return;
    }
    const cur = todayLogsMap.get(h.id);
    const nextDone = !cur?.completed;
    const nextVal = nextDone ? h.targetValue : 0;
    if (nextDone) {
      setJustBloomedId(h.id);
      setTimeout(() => setJustBloomedId(null), 500);
      notify(`${h.name} complete · +${h.xpValue ?? 15} XP`);
    }
    await upsertHabitLog(h.id, today, nextVal, nextDone);
  };

  const handleIncrementHabit = async (h: Habit) => {
    if (waterHabit && h.id === waterHabit.id) {
      const curGlasses = todayLogsMap.get(h.id)?.value ?? 0;
      const nextGlasses = Math.min(50, curGlasses + 1);
      if (nextGlasses >= waterGoal && curGlasses < waterGoal) {
        setJustBloomedId(h.id);
        setTimeout(() => setJustBloomedId(null), 500);
        notify(`${h.name} complete · +${h.xpValue ?? 15} XP`);
      }
      await upsertWaterLog(today, nextGlasses, waterGoal);
      return;
    }
    if (h.targetType === 'boolean') {
      await handleToggleHabit(h);
      return;
    }
    const cur = todayLogsMap.get(h.id)?.value ?? 0;
    const step = h.unit === 'steps' ? 1000 : h.targetValue >= 60 ? 15 : h.targetValue >= 15 ? 5 : 1;
    const nextVal = Math.min(h.targetValue * 2, cur + step);
    const done = nextVal >= h.targetValue;
    if (done && !todayLogsMap.get(h.id)?.completed) {
      setJustBloomedId(h.id);
      setTimeout(() => setJustBloomedId(null), 500);
      notify(`${h.name} reached · +${h.xpValue ?? 15} XP`);
    }
    await upsertHabitLog(h.id, today, nextVal, done);
  };

  const completedToday = useMemo(
    () =>
      activeHabits.filter((h) =>
        effectiveHabitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length,
    [activeHabits, effectiveHabitLogs, today]
  );

  const bestStreak = useMemo(
    () =>
      activeHabits.length
        ? Math.max(...activeHabits.map((h) => computeBestStreak(h.id, effectiveHabitLogs)))
        : 0,
    [activeHabits, effectiveHabitLogs]
  );

  const currentBestStreak = useMemo(
    () =>
      activeHabits.length
        ? Math.max(...activeHabits.map((h) => computeHabitStreak(h.id, effectiveHabitLogs)))
        : 0,
    [activeHabits, effectiveHabitLogs]
  );

  const rateForDays = (days: number) => {
    if (activeHabits.length === 0) return 0;
    let totalDone = 0;
    for (let i = 0; i < days; i++) {
      const dk = dateKey(subDays(new Date(), i));
      totalDone += effectiveHabitLogs.filter((l) => l.date === dk && l.completed).length;
    }
    return Math.min(100, Math.round((totalDone / (days * activeHabits.length)) * 100));
  };

  const weeklyChart = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const d = subDays(new Date(), 13 - idx);
      const dk = dateKey(d);
      const done = effectiveHabitLogs.filter((l) => l.date === dk && l.completed).length;
      return { day: format(d, 'MMM d'), completed: done };
    });
  }, [effectiveHabitLogs]);

  const last7Keys = useMemo(
    () => Array.from({ length: 7 }, (_, i) => dateKey(subDays(new Date(), 6 - i))),
    []
  );

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
            Habits & rituals
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Gentle daily rhythms, streak history, and long-term blooming consistency.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="px-4 py-2 rounded-full bg-sand text-sm font-medium text-ink hover:opacity-85"
          >
            {showArchived ? 'Active habits' : 'Archived'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            New habit
          </button>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total habits', val: activeHabits.length },
          { label: 'Completed today', val: `${completedToday}/${activeHabits.length}` },
          { label: 'Current streak', val: `${currentBestStreak}d` },
          { label: 'Best streak', val: `${bestStreak}d` },
          { label: 'Weekly rate', val: `${rateForDays(7)}%` },
        ].map((kpi) => (
          <div key={kpi.label} className="daybloom-card p-5">
            <p className="text-xs text-ink-muted">{kpi.label}</p>
            <p className="font-editorial text-3xl text-ink tabular-nums mt-1">{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Habit Liquid-Fill Cards (Active Today View) */}
      {!showArchived && activeHabits.length > 0 && (
        <section className="daybloom-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-editorial text-2xl text-ink leading-tight">Today&apos;s rituals</h2>
              <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                {completedToday} of {activeHabits.length} completed today
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {activeHabits.map((h) => {
              const log = todayLogsMap.get(h.id);
              const done = Boolean(log?.completed);
              const val = log?.value ?? 0;
              const streak = computeHabitStreak(h.id, effectiveHabitLogs);
              return (
                <HabitLiquidCard
                  key={h.id}
                  habit={h}
                  value={val}
                  completed={done}
                  streak={streak}
                  isDark={account?.theme === 'dark'}
                  isJustBloomed={justBloomedId === h.id}
                  menuOpen={openMenuHabitId === h.id}
                  onToggleMenu={() =>
                    setOpenMenuHabitId(openMenuHabitId === h.id ? null : h.id)
                  }
                  onCloseMenu={() => setOpenMenuHabitId(null)}
                  onToggleComplete={() => void handleToggleHabit(h)}
                  onIncrement={() => void handleIncrementHabit(h)}
                  onEdit={() => {
                    setEditing(h);
                    setModalOpen(true);
                  }}
                  onDelete={() => setDeleting(h)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Habit List with 7-day strip */}
      {visibleHabits.length === 0 ? (
        <EmptyState
          title={showArchived ? 'No archived habits' : 'Your garden is ready'}
          description={
            showArchived
              ? 'Habits you archive will wait quietly here.'
              : 'Plant your first habit to begin tracking streaks and completion history.'
          }
          actionLabel={!showArchived ? 'Plant a habit' : undefined}
          onAction={!showArchived ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <section className="daybloom-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="border-b border-line bg-cream/60 text-xs text-ink-muted">
                <tr>
                  <th className="text-left font-medium px-5 py-3.5">Habit</th>
                  <th className="text-left font-medium px-3 py-3.5">Target</th>
                  <th className="text-left font-medium px-3 py-3.5">Last 7 days</th>
                  <th className="text-right font-medium px-3 py-3.5">Streak</th>
                  <th className="text-right font-medium px-3 py-3.5">Best</th>
                  <th className="text-right font-medium px-5 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleHabits.map((h) => {
                  const streak = computeHabitStreak(h.id, effectiveHabitLogs);
                  const best = computeBestStreak(h.id, effectiveHabitLogs);
                  return (
                    <tr key={h.id} className="hover:bg-sand/35 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: h.color }}
                          >
                            <HabitPlantIllustration icon={h.icon} completed className="w-7 h-8" />
                          </div>
                          <div>
                            <p className="font-medium text-ink">{h.name}</p>
                            <p className="text-xs text-ink-muted">
                              {h.category || 'Personal'} · {h.frequency}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-ink-muted tabular-nums">
                        {h.targetType === 'boolean'
                          ? 'Check off'
                          : `${h.targetValue} ${h.unit || ''}`}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-1.5">
                          {last7Keys.map((dk) => {
                            const done = effectiveHabitLogs.some(
                              (l) => l.habitId === h.id && l.date === dk && l.completed
                            );
                            return (
                              <button
                                key={dk}
                                type="button"
                                onClick={() =>
                                  void upsertHabitLog(h.id, dk, done ? 0 : h.targetValue, !done)
                                }
                                title={`${dk}: ${done ? 'Completed' : 'Not logged'}`}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                  done
                                    ? 'bg-[#789783] text-white'
                                    : 'bg-sand text-ink-muted/40 hover:bg-soft-green/60'
                                }`}
                              >
                                {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums">
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <Flame className="w-3.5 h-3.5 text-[#B67D62]" />
                          {streak}d
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right text-ink-muted tabular-nums">
                        {best}d
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(h);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${h.name}`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void saveHabit(
                                {
                                  name: h.name,
                                  description: h.description,
                                  icon: h.icon,
                                  color: h.color,
                                  category: h.category,
                                  frequency: h.frequency,
                                  targetType: h.targetType,
                                  targetValue: h.targetValue,
                                  unit: h.unit,
                                  reminderTime: h.reminderTime,
                                  startDate: h.startDate,
                                  endDate: h.endDate,
                                  archived: !h.archived,
                                  sortOrder: h.sortOrder,
                                  xpValue: h.xpValue,
                                },
                                h.id
                              )
                            }
                            aria-label={h.archived ? 'Restore habit' : 'Archive habit'}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(h)}
                            aria-label={`Delete ${h.name}`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 14-day Trend Chart */}
      <section className="daybloom-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-editorial text-2xl text-ink">Last 14 days</h2>
          <span className="text-xs text-ink-muted tabular-nums">
            Monthly rate: {rateForDays(30)}%
          </span>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="completed" name="Completed habits" fill="#789783" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <ConsistencyHeatmap
        habitLogs={effectiveHabitLogs}
        journalEntries={journalEntries}
        moodLogs={moodLogs}
        weeks={37}
      />

      <HabitFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        habit={editing}
        onSave={saveHabit}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete habit?"
        message={`This permanently removes "${deleting?.name}".`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteHabit(deleting.id);
        }}
      />
    </div>
  );
}

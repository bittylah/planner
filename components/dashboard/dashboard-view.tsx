'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  Check,
  Plus,
  ArrowRight,
  Sprout,
  UtensilsCrossed,
  Wallet,
  BookText,
  Quote,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import { LandscapeBanner, type SceneMode, type WeatherMode } from '@/components/illustrations/landscape-banner';
import { WaterGlassWidget } from '@/components/illustrations/water-glass';
import { MoodFace } from '@/components/illustrations/botanical-icons';
import { HabitFormModal } from '@/components/dashboard/habit-form-modal';
import { HabitLiquidCard } from '@/components/habits/habit-liquid-card';
import { OverdueTasksSection } from '@/components/planner/overdue-tasks-section';
import {
  LibraryShelfWidget,
  SleepMoonWidget,
  TodayScheduleRibbon,
  OrchardWidget,
  BreatheWidget,
  LifeBalanceWidget,
  ConsistencyHeatmap,
} from '@/components/dashboard/dashboard-widgets';
import { ConfirmDialog, inputClass, primaryBtnClass } from '@/components/ui/primitives';
import {
  computeHabitStreak,
  findWaterHabit,
  formatMoney,
  getEffectiveWaterGoal,
  mergeWaterIntoHabitLogs,
  monthKey,
  todayKey,
} from '@/lib/format';
import { DAILY_QUOTES, type Habit, type MoodType } from '@/lib/types';

const MOOD_OPTIONS: { id: MoodType; label: string }[] = [
  { id: 'happy', label: 'Happy' },
  { id: 'calm', label: 'Calm' },
  { id: 'motivated', label: 'Motivated' },
  { id: 'grateful', label: 'Grateful' },
  { id: 'tired', label: 'Tired' },
  { id: 'stressed', label: 'Stressed' },
  { id: 'sad', label: 'Sad' },
];

export function DashboardView() {
  const {
    account,
    habits,
    habitLogs,
    waterLogs,
    moodLogs,
    tasks,
    events,
    goals,
    sleepLogs,
    lifeBalanceLogs,
    journalEntries,
    mealPlans,
    transactions,
    books,
    busy,
    saveHabit,
    deleteHabit,
    upsertHabitLog,
    upsertWaterLog,
    upsertMoodLog,
    toggleTask,
    saveTask,
    rescheduleTasksToDate,
    upsertSleepLog,
    saveNote,
    updateAccount,
    seedDemoData,
    notify,
  } = useDaybloom();

  const today = todayKey();
  const ym = monthKey();
  const hidden = useMemo(() => new Set(account?.hiddenWidgets || []), [account?.hiddenWidgets]);

  const [scene, setScene] = useState<SceneMode>('auto');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [deletingHabit, setDeletingHabit] = useState<Habit | null>(null);
  const [openMenuHabitId, setOpenMenuHabitId] = useState<string | null>(null);
  const [justBloomedId, setJustBloomedId] = useState<string | null>(null);

  const [moodNote, setMoodNote] = useState('');
  const [selectedMood, setSelectedMood] = useState<MoodType | null>(null);
  const [energy, setEnergy] = useState(4);

  const [newTopTask, setNewTopTask] = useState('');
  const [quickJournal, setQuickJournal] = useState('');

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const waterHabit = useMemo(() => findWaterHabit(activeHabits), [activeHabits]);
  const waterGoal = getEffectiveWaterGoal(waterHabit, account?.waterGoal);

  // Unified habit logs where waterLogs is the single source of truth for the Drink water habit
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

  const doneCount = useMemo(
    () => activeHabits.filter((h) => todayLogsMap.get(h.id)?.completed).length,
    [activeHabits, todayLogsMap]
  );

  const xpToday = useMemo(
    () =>
      activeHabits.reduce((sum, h) => {
        return sum + (todayLogsMap.get(h.id)?.completed ? h.xpValue ?? 15 : 0);
      }, 0),
    [activeHabits, todayLogsMap]
  );

  const bestCurrentStreak = useMemo(() => {
    if (activeHabits.length === 0) return 0;
    return Math.max(...activeHabits.map((h) => computeHabitStreak(h.id, effectiveHabitLogs)));
  }, [activeHabits, effectiveHabitLogs]);

  const totalCompletions = useMemo(
    () => effectiveHabitLogs.filter((l) => l.completed).length,
    [effectiveHabitLogs]
  );

  const todayWater = waterLogs.find((w) => w.id === today);
  const waterGlasses =
    todayWater?.glasses ?? (waterHabit ? todayLogsMap.get(waterHabit.id)?.value ?? 0 : 0);
  const servingMl = account?.waterServingMl ?? 250;
  const waterUnit = account?.waterUnit ?? 'glasses';

  const todayMood = moodLogs.find((m) => m.id === today);
  const effectiveMood = selectedMood || todayMood?.mood || null;

  const overdueTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.date < today)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [tasks, today]
  );

  const todayTasks = useMemo(() => tasks.filter((t) => t.date === today), [tasks, today]);
  const topThreeTasks = useMemo(() => {
    const marked = todayTasks.filter((t) => t.isTopThree);
    return (marked.length > 0 ? marked : todayTasks).slice(0, 3);
  }, [todayTasks]);

  const todayEvents = useMemo(() => events.filter((e) => e.date === today), [events, today]);
  const todaySleep = sleepLogs.find((s) => s.id === today) || sleepLogs[0];
  const latestBalance = lifeBalanceLogs[0];
  const todayMeals = mealPlans.filter((m) => m.date === today);

  const monthlySpend = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(ym) && t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0),
    [transactions, ym]
  );
  const monthlyIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(ym) && t.type === 'income')
        .reduce((s, t) => s + t.amount, 0),
    [transactions, ym]
  );

  const quote = DAILY_QUOTES[new Date().getDate() % DAILY_QUOTES.length];
  const dateLabel = format(new Date(), 'EEEE d MMMM');

  const isBrandNewUser = habits.length === 0 && tasks.length === 0 && books.length === 0;

  const handleWaterChange = async (nextGlasses: number) => {
    const safeNext = Math.max(0, Math.min(50, Math.round(nextGlasses)));
    const wasDone = waterGlasses >= waterGoal;
    const isNowDone = safeNext >= waterGoal;
    if (waterHabit && !wasDone && isNowDone) {
      setJustBloomedId(waterHabit.id);
      setTimeout(() => setJustBloomedId(null), 500);
      notify(`${waterHabit.name} complete · +${waterHabit.xpValue ?? 15} XP`);
    }
    await upsertWaterLog(today, safeNext, waterGoal);
  };

  const handleToggleHabit = async (h: Habit) => {
    if (waterHabit && h.id === waterHabit.id) {
      const nextDone = !(todayLogsMap.get(h.id)?.completed);
      await handleWaterChange(nextDone ? waterGoal : 0);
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
      await handleWaterChange(waterGlasses + 1);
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

  const handleSaveMood = async () => {
    if (!effectiveMood) return;
    await upsertMoodLog(today, effectiveMood, energy, moodNote.trim() || todayMood?.note || '');
    setMoodNote('');
  };

  const handleAddTopTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopTask.trim()) return;
    await saveTask({
      title: newTopTask.trim().slice(0, 160),
      date: today,
      category: 'Personal',
      priority: 'high',
      color: '#789783',
      completed: false,
      isTopThree: true,
    });
    setNewTopTask('');
  };

  const handleQuickJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickJournal.trim()) return;
    await saveNote({
      title: `Quick note · ${format(new Date(), 'MMM d')}`,
      content: quickJournal.trim().slice(0, 12000),
      category: 'Ideas',
      pinned: false,
      updatedAtMs: Date.now(),
    });
    setQuickJournal('');
  };

  const activeGoalsCount = goals.filter((g) => g.status === 'active').length;
  const tasksDoneToday = todayTasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* 1. Signature Illustrated Landscape Welcome Banner */}
      <LandscapeBanner
        name={account?.greetingName || 'friend'}
        dateLabel={dateLabel}
        doneCount={doneCount}
        totalCount={activeHabits.length}
        streakDays={bestCurrentStreak}
        xpToday={xpToday}
        scene={scene}
        weather={weather}
        onSceneChange={setScene}
        onWeatherChange={setWeather}
      />

      {/* Explicit First-Time Seed Invitation */}
      {isBrandNewUser && !account?.seeded && (
        <div className="daybloom-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-soft-green/45">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-soft-green flex items-center justify-center text-[#5C7B67] shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-editorial text-lg text-ink">Begin with a blooming starter garden?</h2>
              <p className="text-sm text-ink-muted">
                Load sample habits, events, goals, books, recipes, and transactions—you can edit or clear them anytime in Settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void seedDemoData()}
            className={primaryBtnClass}
          >
            {busy ? 'Planting...' : 'Load starter data'}
          </button>
        </div>
      )}

      {/* 2. Primary Row: Habits Bento Grid (left) + Water & Mood (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Habits Card with Garland Progress */}
        {!hidden.has('habits') && (
          <section className="xl:col-span-8 daybloom-card p-5 sm:p-7 flex flex-col justify-between">
            {/* Header + Flower Garland */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-editorial text-2xl sm:text-[1.75rem] text-ink leading-tight">
                  Habits
                </h2>
                <p className="text-sm text-ink-muted tabular-nums">
                  {doneCount} of {activeHabits.length} done
                  {activeGoalsCount > 0 && (
                    <>
                      <span className="mx-1.5">·</span>
                      {tasksDoneToday}/{todayTasks.length} tasks
                    </>
                  )}
                </p>
              </div>

              {/* Blooming flower garland progress bar */}
              <div className="flex items-center gap-3 flex-1 sm:justify-end">
                <div className="relative flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 overflow-x-auto max-w-full">
                  <div className="absolute left-3 right-3 top-1/2 h-[2px] -translate-y-1/2 bg-line pointer-events-none" />
                  {activeHabits.slice(0, 12).map((h) => {
                    const done = Boolean(todayLogsMap.get(h.id)?.completed);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => void handleToggleHabit(h)}
                        title={h.name}
                        aria-label={`Toggle ${h.name}`}
                        className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center transition-transform hover:scale-125 shrink-0 ${
                          done ? 'scale-105' : 'bg-sand border border-line'
                        }`}
                        style={done ? { backgroundColor: h.color, border: '1.5px solid #789783' } : undefined}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${done ? 'bg-[#789783]' : 'bg-ink-muted/30'}`}
                        />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingHabit(null);
                    setHabitModalOpen(true);
                  }}
                  aria-label="Add new habit"
                  className="w-10 h-10 rounded-full border border-line bg-cream hover:bg-sand flex items-center justify-center text-ink transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Animated Liquid-Fill Pastel Habit Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                      setEditingHabit(h);
                      setHabitModalOpen(true);
                    }}
                    onDelete={() => setDeletingHabit(h)}
                  />
                );
              })}

              {/* Plant another tile */}
              <button
                type="button"
                onClick={() => {
                  setEditingHabit(null);
                  setHabitModalOpen(true);
                }}
                className="rounded-[1.25rem] border-2 border-dashed border-line min-h-[144px] p-4 flex flex-col items-center justify-center gap-2 text-ink-muted hover:text-ink hover:border-[#789783]/60 hover:bg-soft-green/20 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-sand flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium">Plant another</span>
              </button>
            </div>
          </section>
        )}

        {/* Right Column: Water Glass + Mood Check-in */}
        <div className="xl:col-span-4 flex flex-col gap-5">
          {!hidden.has('water') && (
            <div className="flex-1">
              <WaterGlassWidget
                glasses={waterGlasses}
                goalGlasses={waterGoal}
                servingMl={servingMl}
                unit={waterUnit}
                onChange={(next) => void handleWaterChange(next)}
                onToggleUnit={() =>
                  void updateAccount({ waterUnit: waterUnit === 'glasses' ? 'ml' : 'glasses' })
                }
              />
            </div>
          )}

          {!hidden.has('mood') && (
            <section className="daybloom-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl text-ink leading-tight">
                  How do you feel?
                </h2>
                {todayMood && (
                  <span className="text-xs text-ink-muted capitalize">
                    Saved: {todayMood.mood}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMood(m.id)}
                    className="flex flex-col items-center gap-1 px-1 py-1 rounded-xl hover:bg-sand/60 transition-colors shrink-0"
                  >
                    <MoodFace mood={m.id} selected={effectiveMood === m.id} size={36} />
                    <span className={`text-[11px] ${effectiveMood === m.id ? 'text-ink font-medium' : 'text-ink-muted'}`}>
                      {m.label}
                    </span>
                  </button>
                ))}
              </div>

              {effectiveMood && (
                <div className="space-y-3 pt-1 border-t border-line">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>Energy level</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((lv) => (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => setEnergy(lv)}
                          className={`w-6 h-6 rounded-full text-[11px] font-medium tabular-nums transition-colors ${
                            energy >= lv
                              ? 'bg-[#789783] text-white'
                              : 'bg-sand text-ink-muted'
                          }`}
                        >
                          {lv}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={moodNote}
                      onChange={(e) => setMoodNote(e.target.value)}
                      placeholder="Optional note about today..."
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveMood()}
                      className={primaryBtnClass}
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* 3. Second Row: Top 3 Priorities + Today's Schedule Ribbon */}
      {(!hidden.has('top3') || !hidden.has('schedule')) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {!hidden.has('top3') && (
            <section className="lg:col-span-5 daybloom-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="font-editorial text-2xl text-ink leading-tight">Top 3 today</h2>
                  <Link href="/planner" className="text-xs font-medium text-ink-muted hover:text-ink flex items-center gap-1">
                    All tasks <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <OverdueTasksSection
                  tasks={overdueTasks}
                  defaultExpanded={false}
                  compact
                  onMoveAllToToday={() =>
                    rescheduleTasksToDate(
                      overdueTasks.map((t) => t.id),
                      today
                    )
                  }
                  onMoveOneToToday={(taskId) => rescheduleTasksToDate([taskId], today)}
                  onToggleTask={toggleTask}
                />

                <div className="space-y-2.5">
                  {topThreeTasks.map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void toggleTask(t.id)}
                      className={`w-full text-left flex items-center gap-3 rounded-2xl p-3.5 transition-all ${
                        t.completed
                          ? 'bg-sand/60 text-ink-muted'
                          : idx === 0
                          ? 'bg-[#6F5849] text-[#FAF6EE]'
                          : 'bg-sand/85 text-ink hover:bg-sand'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums shrink-0 ${
                          t.completed
                            ? 'bg-[#789783] text-white'
                            : idx === 0
                            ? 'bg-white/20 text-white'
                            : 'bg-card text-ink-muted'
                        }`}
                      >
                        {t.completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span className={`text-sm font-medium truncate ${t.completed ? 'line-through' : ''}`}>
                        {t.title}
                      </span>
                    </button>
                  ))}
                  {topThreeTasks.length === 0 && (
                    <p className="text-sm text-ink-muted py-4">
                      Add up to three gentle priorities for today.
                    </p>
                  )}
                </div>
              </div>

              <form onSubmit={(e) => void handleAddTopTask(e)} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={newTopTask}
                  onChange={(e) => setNewTopTask(e.target.value)}
                  placeholder="Add a priority for today..."
                  className={inputClass}
                />
                <button type="submit" aria-label="Add priority task" className="w-10 h-10 rounded-full bg-[#789783] text-white flex items-center justify-center shrink-0 hover:bg-[#5C7B67]">
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </section>
          )}

          {!hidden.has('schedule') && (
            <div className={hidden.has('top3') ? 'lg:col-span-12' : 'lg:col-span-7'}>
              <TodayScheduleRibbon events={todayEvents} timeFormat={account?.timeFormat} />
            </div>
          )}
        </div>
      )}

      {/* 4. Third Row: Library Shelf + Sleep Moon Card */}
      {(!hidden.has('library') || !hidden.has('sleep')) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {!hidden.has('library') && (
            <div className={hidden.has('sleep') ? 'lg:col-span-12' : 'lg:col-span-8'}>
              <LibraryShelfWidget books={books} />
            </div>
          )}
          {!hidden.has('sleep') && (
            <div className={hidden.has('library') ? 'lg:col-span-12' : 'lg:col-span-4'}>
              <SleepMoonWidget
                sleepLog={todaySleep}
                onSaveHours={(hours) =>
                  void upsertSleepLog(today, {
                    bedtime: todaySleep?.bedtime || '22:45',
                    wakeTime: todaySleep?.wakeTime || '06:45',
                    hours,
                    quality: hours >= 8 ? 5 : hours >= 7 ? 4 : hours >= 6 ? 3 : 2,
                  })
                }
              />
            </div>
          )}
        </div>
      )}

      {/* 5. Fourth Row: Orchard + Breathe + Life Balance */}
      {(!hidden.has('orchard') || !hidden.has('breathe') || !hidden.has('balance')) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {!hidden.has('orchard') && <OrchardWidget totalCompletions={totalCompletions} />}
          {!hidden.has('breathe') && <BreatheWidget compact />}
          {!hidden.has('balance') && <LifeBalanceWidget balance={latestBalance} />}
        </div>
      )}

      {/* 6. Fifth Row: 37-Week Consistency Heatmap */}
      {!hidden.has('consistency') && (
        <ConsistencyHeatmap
          habitLogs={effectiveHabitLogs}
          journalEntries={journalEntries}
          moodLogs={moodLogs}
          weeks={37}
        />
      )}

      {/* 7. Sixth Row: Daily Quote, Meal Preview, Finance Snapshot & Quick Journal */}
      {!hidden.has('extras') && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
          <div className="daybloom-card p-6 bg-soft-peach/35 flex flex-col justify-between">
            <Quote className="w-5 h-5 text-[#B67D62] mb-3" />
            <p className="font-editorial text-lg text-ink leading-snug">
              “{quote.text}”
            </p>
            <p className="text-xs text-ink-muted mt-4">{quote.author}</p>
          </div>

          <Link href="/meals" className="daybloom-card daybloom-card-interactive p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-editorial text-xl text-ink">Today’s meals</h3>
              <UtensilsCrossed className="w-4 h-4 text-[#789783]" />
            </div>
            {todayMeals.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {todayMeals.slice(0, 3).map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted text-xs">{m.slot}</span>
                    <span className="font-medium text-ink truncate">{m.recipeName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No meals assigned yet. Tap to plan your week.</p>
            )}
            <span className="text-xs text-[#5C7B67] font-medium mt-4 inline-flex items-center gap-1">
              Open meal planner <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link href="/finance" className="daybloom-card daybloom-card-interactive p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-editorial text-xl text-ink">This month</h3>
              <Wallet className="w-4 h-4 text-[#886B54]" />
            </div>
            <div className="space-y-1.5 tabular-nums">
              <p className="text-xs text-ink-muted">Expenses</p>
              <p className="font-editorial text-2xl text-ink">
                {formatMoney(monthlySpend, account?.currency)}
              </p>
              <p className="text-xs text-ink-muted">
                Income: {formatMoney(monthlyIncome, account?.currency)}
              </p>
            </div>
            <span className="text-xs text-[#886B54] font-medium mt-4 inline-flex items-center gap-1">
              View finances <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <form onSubmit={(e) => void handleQuickJournal(e)} className="daybloom-card p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-editorial text-xl text-ink">Quick note</h3>
              <BookText className="w-4 h-4 text-[#7D6FA3]" />
            </div>
            <textarea
              rows={2}
              value={quickJournal}
              onChange={(e) => setQuickJournal(e.target.value)}
              placeholder="Write one gentle thought from today..."
              className={`${inputClass} resize-none mb-3`}
            />
            <button type="submit" disabled={!quickJournal.trim()} className={`${primaryBtnClass} w-full`}>
              Save to Notes
            </button>
          </form>
        </div>
      )}

      {/* Habit Form Modal */}
      <HabitFormModal
        open={habitModalOpen}
        onClose={() => {
          setHabitModalOpen(false);
          setEditingHabit(null);
        }}
        habit={editingHabit}
        onSave={saveHabit}
      />

      {/* Delete Habit Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingHabit)}
        onClose={() => setDeletingHabit(null)}
        title="Remove habit?"
        message={`This removes "${deletingHabit?.name}" from your daily habits list.`}
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (deletingHabit) await deleteHabit(deletingHabit.id);
        }}
      />
    </div>
  );
}

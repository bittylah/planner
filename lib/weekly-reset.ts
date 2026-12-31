import {
  addDays,
  format,
  getISOWeek,
  getISOWeekYear,
  startOfWeek,
} from 'date-fns';
import type {
  FocusSession,
  Habit,
  HabitLog,
  JournalEntry,
  MoodLog,
  NoteItem,
  PlannerEvent,
  SleepLog,
  Task,
} from './types';
import { dateKey } from './format';

export interface WeekBounds {
  start: Date; // Monday
  end: Date;   // Sunday
  startKey: string;
  endKey: string;
  weekNumber: number;
  isoYear: number;
  days: { date: Date; key: string; shortLabel: string; dayNum: string }[];
  rangeLabel: string;
}

export function getWeekBounds(anchorDate: Date): WeekBounds {
  const start = startOfWeek(anchorDate, { weekStartsOn: 1 });
  const end = addDays(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return {
      date: d,
      key: dateKey(d),
      shortLabel: format(d, 'EEE'),
      dayNum: format(d, 'd'),
    };
  });
  const sameMonth = start.getMonth() === end.getMonth();
  const rangeLabel = sameMonth
    ? `${format(start, 'MMM d')} – ${format(end, 'd')}`
    : `${format(start, 'MMM d')} – ${format(end, 'MMM d')}`;

  return {
    start,
    end,
    startKey: dateKey(start),
    endKey: dateKey(end),
    weekNumber: getISOWeek(start),
    isoYear: getISOWeekYear(start),
    days,
    rangeLabel,
  };
}

export function formatDurationCompact(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export interface DaySummary {
  dateKey: string;
  shortLabel: string;
  dayNum: string;
  habitPct: number;
  habitsDone: number;
  habitsTotal: number;
  mood?: MoodLog['mood'];
  moodEnergy?: number;
  focusMinutes: number;
  sleepHours?: number;
}

export interface WeekMetrics {
  days: DaySummary[];
  habitPct: number;
  habitDelta: number;
  tasksCompleted: number;
  tasksDelta: number;
  tasksTotalInWeek: number;
  focusMinutes: number;
  focusDelta: number;
  avgSleepHours: number | null;
  sleepDelta: number | null;
  bestHabitDay: DaySummary | null;
  topFocusCategory: { name: string; minutes: number } | null;
  dominantMood: MoodLog['mood'] | null;
  weekJournalEntries: JournalEntry[];
  weekNotesCount: number;
}

function computeRawPeriodStats(
  bounds: WeekBounds,
  activeHabits: Habit[],
  habitLogs: HabitLog[],
  tasks: Task[],
  focusSessions: FocusSession[],
  sleepLogs: SleepLog[]
) {
  const activeIds = new Set(activeHabits.map((h) => h.id));
  const dailyExpected = Math.max(0, activeHabits.length);
  const dayKeys = new Set(bounds.days.map((d) => d.key));

  const habitCompletions = habitLogs.filter(
    (l) => l.completed && dayKeys.has(l.date) && (activeIds.size === 0 || activeIds.has(l.habitId))
  ).length;

  const expectedTotal = dailyExpected * 7;
  const habitPct = expectedTotal > 0 ? Math.min(100, Math.round((habitCompletions / expectedTotal) * 100)) : 0;

  const weekTasks = tasks.filter((t) => dayKeys.has(t.date));
  const tasksCompleted = weekTasks.filter((t) => t.completed).length;

  const weekFocus = focusSessions.filter((s) => dayKeys.has(s.date));
  const focusMinutes = Math.round(weekFocus.reduce((sum, s) => sum + (s.durationMinutes || 0), 0));

  const weekSleep = sleepLogs.filter((s) => dayKeys.has(s.date) && s.hours > 0);
  const avgSleepHours =
    weekSleep.length > 0
      ? Math.round((weekSleep.reduce((sum, s) => sum + s.hours, 0) / weekSleep.length) * 10) / 10
      : null;

  return {
    habitPct,
    habitCompletions,
    tasksCompleted,
    tasksTotal: weekTasks.length,
    focusMinutes,
    weekFocus,
    avgSleepHours,
  };
}

export function computeWeekMetrics(params: {
  bounds: WeekBounds;
  habits: Habit[];
  habitLogs: HabitLog[];
  moodLogs: MoodLog[];
  tasks: Task[];
  focusSessions: FocusSession[];
  sleepLogs: SleepLog[];
  journalEntries: JournalEntry[];
  notes: NoteItem[];
}): WeekMetrics {
  const {
    bounds,
    habits,
    habitLogs,
    moodLogs,
    tasks,
    focusSessions,
    sleepLogs,
    journalEntries,
    notes,
  } = params;

  const activeHabits = habits.filter((h) => !h.archived);
  const activeIds = new Set(activeHabits.map((h) => h.id));
  const prevBounds = getWeekBounds(addDays(bounds.start, -7));

  const curr = computeRawPeriodStats(
    bounds,
    activeHabits,
    habitLogs,
    tasks,
    focusSessions,
    sleepLogs
  );
  const prev = computeRawPeriodStats(
    prevBounds,
    activeHabits,
    habitLogs,
    tasks,
    focusSessions,
    sleepLogs
  );

  const moodByDate = new Map(moodLogs.map((m) => [m.date || m.id, m]));
  const sleepByDate = new Map(sleepLogs.map((s) => [s.date || s.id, s]));

  const days: DaySummary[] = bounds.days.map((d) => {
    const done = habitLogs.filter(
      (l) => l.date === d.key && l.completed && (activeIds.size === 0 || activeIds.has(l.habitId))
    ).length;
    const total = activeHabits.length;
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    const mood = moodByDate.get(d.key);
    const focusMin = Math.round(
      focusSessions
        .filter((s) => s.date === d.key)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0)
    );
    const sl = sleepByDate.get(d.key);
    return {
      dateKey: d.key,
      shortLabel: d.shortLabel,
      dayNum: d.dayNum,
      habitPct: pct,
      habitsDone: done,
      habitsTotal: total,
      mood: mood?.mood,
      moodEnergy: mood?.energy,
      focusMinutes: focusMin,
      sleepHours: sl?.hours,
    };
  });

  const bestHabitDay = days.reduce<DaySummary | null>((best, d) => {
    if (d.habitsDone === 0) return best;
    if (!best || d.habitPct > best.habitPct) return d;
    return best;
  }, null);

  const catTotals = new Map<string, number>();
  for (const s of curr.weekFocus) {
    const name = s.category?.trim() || 'Focus';
    catTotals.set(name, (catTotals.get(name) ?? 0) + (s.durationMinutes || 0));
  }
  let topFocusCategory: { name: string; minutes: number } | null = null;
  for (const [name, minutes] of catTotals.entries()) {
    if (minutes > 0 && (!topFocusCategory || minutes > topFocusCategory.minutes)) {
      topFocusCategory = { name, minutes: Math.round(minutes) };
    }
  }

  const moodCounts = new Map<MoodLog['mood'], number>();
  for (const d of days) {
    if (d.mood) moodCounts.set(d.mood, (moodCounts.get(d.mood) ?? 0) + 1);
  }
  let dominantMood: MoodLog['mood'] | null = null;
  let maxMoodCount = 0;
  for (const [mood, count] of moodCounts.entries()) {
    if (count > maxMoodCount) {
      dominantMood = mood;
      maxMoodCount = count;
    }
  }

  const dayKeySet = new Set(bounds.days.map((d) => d.key));
  const weekJournalEntries = journalEntries
    .filter((j) => dayKeySet.has(j.date))
    .sort((a, b) => b.date.localeCompare(a.date));

  const weekStartMs = bounds.start.getTime();
  const weekEndMs = addDays(bounds.end, 1).getTime();
  const weekNotesCount = notes.filter(
    (n) => n.updatedAtMs >= weekStartMs && n.updatedAtMs < weekEndMs
  ).length;

  return {
    days,
    habitPct: curr.habitPct,
    habitDelta: curr.habitPct - prev.habitPct,
    tasksCompleted: curr.tasksCompleted,
    tasksDelta: curr.tasksCompleted - prev.tasksCompleted,
    tasksTotalInWeek: curr.tasksTotal,
    focusMinutes: curr.focusMinutes,
    focusDelta: curr.focusMinutes - prev.focusMinutes,
    avgSleepHours: curr.avgSleepHours,
    sleepDelta:
      curr.avgSleepHours !== null && prev.avgSleepHours !== null
        ? Math.round((curr.avgSleepHours - prev.avgSleepHours) * 10) / 10
        : null,
    bestHabitDay,
    topFocusCategory,
    dominantMood,
    weekJournalEntries,
    weekNotesCount,
  };
}

export interface DayLoadPreview {
  dateKey: string;
  shortLabel: string;
  dayNum: string;
  eventHours: number;
  taskCount: number;
  loadScore: number; // weighted measure for proportional bar height
  loadLabel: 'Open' | 'Light' | 'Balanced' | 'Full';
}

export function computeNextWeekLoad(
  nextBounds: WeekBounds,
  events: PlannerEvent[],
  tasks: Task[]
): { days: DayLoadPreview[]; totalHours: number; totalTasks: number } {
  let totalHours = 0;
  let totalTasks = 0;

  const days: DayLoadPreview[] = nextBounds.days.map((d) => {
    const dayEvents = events.filter((e) => e.date === d.key);
    const eventHours =
      Math.round(
        dayEvents.reduce((sum, e) => sum + (e.allDay ? 2 : Math.max(0.25, e.durationHours || 0)), 0) * 10
      ) / 10;
    const taskCount = tasks.filter((t) => t.date === d.key && !t.completed).length;

    totalHours += eventHours;
    totalTasks += taskCount;

    const loadScore = eventHours + taskCount * 0.75;
    const loadLabel: DayLoadPreview['loadLabel'] =
      loadScore === 0 ? 'Open' : loadScore < 2.5 ? 'Light' : loadScore < 5.5 ? 'Balanced' : 'Full';

    return {
      dateKey: d.key,
      shortLabel: d.shortLabel,
      dayNum: d.dayNum,
      eventHours,
      taskCount,
      loadScore,
      loadLabel,
    };
  });

  return {
    days,
    totalHours: Math.round(totalHours * 10) / 10,
    totalTasks,
  };
}

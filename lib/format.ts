import { differenceInCalendarDays, format, subDays, parseISO } from 'date-fns';
import type { CurrencyCode, DateFormatOption, HabitLog, TimeFormatOption } from './types';

export function todayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function dateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function monthKey(d: Date = new Date()): string {
  return format(d, 'yyyy-MM');
}

export function getTimeOfDay(): 'morning' | 'afternoon' | 'evening' {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

export function getGreeting(name: string, mode?: 'morning' | 'afternoon' | 'evening'): string {
  const period = mode || getTimeOfDay();
  const cleanName = name.trim() || 'friend';
  if (period === 'morning') return `Good morning, ${cleanName}`;
  if (period === 'afternoon') return `Good afternoon, ${cleanName}`;
  return `Good evening, ${cleanName}`;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDisplayDate(
  isoDate: string,
  pattern: DateFormatOption = 'MMM d, yyyy'
): string {
  try {
    return format(parseISO(isoDate), pattern);
  } catch {
    return isoDate;
  }
}

export function formatOverdueLabel(isoDate: string): string {
  try {
    const due = parseISO(isoDate);
    const diff = differenceInCalendarDays(new Date(), due);
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff <= 14) return `${diff} days late`;
    return format(due, 'MMM d');
  } catch {
    return isoDate;
  }
}

export function formatHour(hour: number, fmt: TimeFormatOption = '12h'): string {
  const totalMinutes = Math.round(hour * 60);
  const clamped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  if (fmt === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function hourFloatToTimeInput(hour: number): string {
  const totalMinutes = Math.max(0, Math.min(23 * 60 + 59, Math.round(hour * 60)));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeInputToHourFloat(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h + m / 60;
}

export function formatDuration(durationHours: number): string {
  const totalMinutes = Math.max(1, Math.round(durationHours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatTimeString(hhmm: string, fmt: TimeFormatOption = '12h'): string {
  const parsed = timeInputToHourFloat(hhmm);
  if (parsed === null) return hhmm;
  return formatHour(parsed, fmt);
}

export function calculateSleepHours(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return 0;
  let start = bh * 60 + bm;
  let end = wh * 60 + wm;
  if (end <= start) end += 24 * 60;
  return Math.round(((end - start) / 60) * 10) / 10;
}

export function computeHabitStreak(habitId: string, logs: HabitLog[]): number {
  const completedDates = new Set(
    logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );
  let streak = 0;
  const today = new Date();
  const todayStr = dateKey(today);
  let cursor = completedDates.has(todayStr) ? today : subDays(today, 1);

  for (let i = 0; i < 365; i++) {
    const key = dateKey(cursor);
    if (completedDates.has(key)) {
      streak++;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }
  return streak;
}

export function computeBestStreak(habitId: string, logs: HabitLog[]): number {
  const dates = Array.from(
    new Set(logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date))
  ).sort();
  if (dates.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = parseISO(dates[i - 1]);
    const curr = parseISO(dates[i]);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 1;
    }
  }
  return best;
}

export function findWaterHabit<T extends { icon: string; name: string; archived: boolean }>(
  habits: T[]
): T | undefined {
  return (
    habits.find((h) => !h.archived && h.icon === 'water') ||
    habits.find((h) => !h.archived && h.name.trim().toLowerCase() === 'drink water')
  );
}

export function getEffectiveWaterGoal(
  waterHabit?: { targetType: 'boolean' | 'numeric'; targetValue: number },
  accountWaterGoal?: number
): number {
  if (waterHabit && waterHabit.targetType === 'numeric' && waterHabit.targetValue > 0) {
    return waterHabit.targetValue;
  }
  return accountWaterGoal && accountWaterGoal > 0 ? accountWaterGoal : 8;
}

export function mergeWaterIntoHabitLogs(
  habitLogs: HabitLog[],
  waterLogs: { id: string; date: string; glasses: number; ownerId: string }[],
  waterHabit?: { id: string; targetType: 'boolean' | 'numeric'; targetValue: number },
  accountWaterGoal?: number
): HabitLog[] {
  if (!waterHabit || waterLogs.length === 0) return habitLogs;

  const goal = getEffectiveWaterGoal(waterHabit, accountWaterGoal);
  const waterByDate = new Map(waterLogs.map((w) => [w.date || w.id, w]));
  const seenDates = new Set<string>();

  const merged = habitLogs.map((log) => {
    if (log.habitId !== waterHabit.id) return log;
    const wl = waterByDate.get(log.date);
    if (!wl) return log;
    seenDates.add(log.date);
    return {
      ...log,
      value: wl.glasses,
      completed: wl.glasses >= goal,
    };
  });

  for (const [date, wl] of waterByDate.entries()) {
    if (seenDates.has(date)) continue;
    merged.push({
      id: `${waterHabit.id}_${date}`,
      ownerId: wl.ownerId,
      habitId: waterHabit.id,
      date,
      value: wl.glasses,
      completed: wl.glasses >= goal,
    });
  }

  return merged;
}

export function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = rows.map((r) => r.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

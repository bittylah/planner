'use client';

import React, { useMemo } from 'react';
import { format, subDays, parseISO } from 'date-fns';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useDaybloom } from '@/components/providers/app-providers';
import { ConsistencyHeatmap } from '@/components/dashboard/dashboard-widgets';
import { FocusStatsSection } from '@/components/statistics/focus-stats-section';
import { dateKey, formatMoney } from '@/lib/format';

export function StatisticsView() {
  const {
    account,
    habits,
    habitLogs,
    tasks,
    goals,
    books,
    sleepLogs,
    waterLogs,
    moodLogs,
    journalEntries,
    transactions,
  } = useDaybloom();

  const currency = account?.currency ?? 'USD';
  const activeHabits = habits.filter((h) => !h.archived);

  const habitTrend = useMemo(
    () =>
      Array.from({ length: 14 }, (_, idx) => {
        const d = subDays(new Date(), 13 - idx);
        const dk = dateKey(d);
        const done = habitLogs.filter((l) => l.date === dk && l.completed).length;
        const pct = activeHabits.length > 0 ? Math.round((done / activeHabits.length) * 100) : 0;
        return { day: format(d, 'MMM d'), pct, done };
      }),
    [habitLogs, activeHabits.length]
  );

  const sleepTrend = useMemo(
    () =>
      [...sleepLogs]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-14)
        .map((s) => ({ day: format(parseISO(s.date), 'MMM d'), hours: s.hours })),
    [sleepLogs]
  );

  const waterTrend = useMemo(
    () =>
      [...waterLogs]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-14)
        .map((w) => ({ day: format(parseISO(w.date), 'MMM d'), glasses: w.glasses })),
    [waterLogs]
  );

  const completedTasks = tasks.filter((t) => t.completed).length;
  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const finishedBooks = books.filter((b) => b.status === 'finished').length;
  const totalPagesRead = books.reduce((s, b) => s + b.currentPage, 0);
  const netSavings =
    transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0) -
    transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const moodCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of moodLogs) {
      map.set(m.mood, (map.get(m.mood) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([mood, count]) => ({ mood, count }))
      .sort((a, b) => b.count - a.count);
  }, [moodLogs]);

  return (
    <div className="space-y-6 pb-8">
      <header>
        <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
          Statistics & insights
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Every figure below is computed directly from your saved Daybloom records.
        </p>
      </header>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Habits logged', val: habitLogs.filter((l) => l.completed).length },
          { label: 'Tasks completed', val: `${completedTasks}/${tasks.length}` },
          { label: 'Goals achieved', val: `${completedGoals}/${goals.length}` },
          { label: 'Books / pages', val: `${finishedBooks} · ${totalPagesRead}p` },
          { label: 'Net balance', val: formatMoney(netSavings, currency) },
        ].map((k) => (
          <div key={k.label} className="daybloom-card p-5">
            <p className="text-xs text-ink-muted">{k.label}</p>
            <p className="font-editorial text-2xl text-ink tabular-nums mt-1 truncate">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="daybloom-card p-6">
          <h2 className="font-editorial text-2xl text-ink mb-4">Habit completion rate (14 days)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={habitTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => `${Number(v ?? 0)}%`} />
                <Area type="monotone" dataKey="pct" stroke="#789783" fill="#789783" fillOpacity={0.22} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="daybloom-card p-6">
          <h2 className="font-editorial text-2xl text-ink mb-4">Sleep duration</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sleepTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="hours" name="Hours" fill="#7D6FA3" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="daybloom-card p-6">
          <h2 className="font-editorial text-2xl text-ink mb-4">Water intake (glasses)</h2>
          <div className="h-56 w-full">
            {waterTrend.length === 0 ? (
              <p className="text-sm text-ink-muted py-16 text-center">Pour your first glass to track hydration trends.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="glasses" fill="#628FB8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="daybloom-card p-6">
          <h2 className="font-editorial text-2xl text-ink mb-4">Mood history</h2>
          {moodCounts.length === 0 ? (
            <p className="text-sm text-ink-muted py-16 text-center">Check in with your mood on the dashboard to see trends.</p>
          ) : (
            <div className="space-y-3 pt-2">
              {moodCounts.map((m) => {
                const pct = Math.round((m.count / Math.max(1, moodLogs.length)) * 100);
                return (
                  <div key={m.mood} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="capitalize font-medium text-ink">{m.mood}</span>
                      <span className="text-xs text-ink-muted tabular-nums">{m.count} days ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-sand overflow-hidden">
                      <div className="h-full rounded-full bg-[#B67D62]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <FocusStatsSection />

      <ConsistencyHeatmap
        habitLogs={habitLogs}
        journalEntries={journalEntries}
        moodLogs={moodLogs}
        weeks={37}
      />
    </div>
  );
}

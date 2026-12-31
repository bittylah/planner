'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { format, startOfMonth, subDays } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Timer, Trash2 } from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  formatFocusDuration,
  formatTimeShort,
} from '@/components/focus/focus-utils';
import { ConfirmDialog, primaryBtnClass } from '@/components/ui/primitives';
import { dateKey, todayKey } from '@/lib/format';
import { getFocusCategoryColor, type FocusSession } from '@/lib/types';

type FocusRange = 'today' | 'week' | 'month' | 'all';

const RANGE_OPTIONS: { id: FocusRange; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: '7 days' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
];

function getSessionSeconds(s: FocusSession): number {
  if (typeof s.durationSeconds === 'number' && s.durationSeconds > 0) return s.durationSeconds;
  return Math.max(0, Math.round((s.durationMinutes || 0) * 60));
}

export function FocusStatsSection() {
  const { focusSessions, deleteFocusSession } = useDaybloom();
  const [range, setRange] = useState<FocusRange>('week');
  const [deletingSession, setDeletingSession] = useState<FocusSession | null>(null);

  const today = todayKey();
  const weekCutoff = dateKey(subDays(new Date(), 6));
  const monthCutoff = dateKey(startOfMonth(new Date()));

  const totals = useMemo(() => {
    let todaySec = 0;
    let weekSec = 0;
    let monthSec = 0;
    let allSec = 0;

    for (const s of focusSessions) {
      const sec = getSessionSeconds(s);
      allSec += sec;
      if (s.date === today) todaySec += sec;
      if (s.date >= weekCutoff) weekSec += sec;
      if (s.date >= monthCutoff) monthSec += sec;
    }

    return { todaySec, weekSec, monthSec, allSec };
  }, [focusSessions, today, weekCutoff, monthCutoff]);

  const filteredSessions = useMemo(() => {
    return focusSessions.filter((s) => {
      if (range === 'today') return s.date === today;
      if (range === 'week') return s.date >= weekCutoff;
      if (range === 'month') return s.date >= monthCutoff;
      return true;
    });
  }, [focusSessions, range, today, weekCutoff, monthCutoff]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { seconds: number; count: number }>();
    for (const s of filteredSessions) {
      const prev = map.get(s.category) || { seconds: 0, count: 0 };
      map.set(s.category, {
        seconds: prev.seconds + getSessionSeconds(s),
        count: prev.count + 1,
      });
    }
    const total = Array.from(map.values()).reduce((sum, v) => sum + v.seconds, 0);
    return Array.from(map.entries())
      .map(([category, info]) => ({
        category,
        seconds: info.seconds,
        minutes: Math.round((info.seconds / 60) * 10) / 10,
        count: info.count,
        pct: total > 0 ? Math.round((info.seconds / total) * 100) : 0,
        color: getFocusCategoryColor(category),
      }))
      .sort((a, b) => b.seconds - a.seconds);
  }, [filteredSessions]);

  const dailyTrend = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const d = subDays(new Date(), 13 - idx);
      const dk = dateKey(d);
      const totalSec = focusSessions
        .filter((s) => s.date === dk)
        .reduce((sum, s) => sum + getSessionSeconds(s), 0);
      return {
        day: format(d, 'MMM d'),
        minutes: Math.round(totalSec / 60),
      };
    });
  }, [focusSessions]);

  const filteredTotalSec = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + getSessionSeconds(s), 0),
    [filteredSessions]
  );

  return (
    <section className="space-y-5 pt-2">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl sm:text-3xl text-ink tracking-tight inline-flex items-center gap-2.5">
            <Timer className="w-6 h-6 text-[#789783] shrink-0" />
            Focus & time breakdown
          </h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Where your timed sessions go across categories, days, and weeks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-sand">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  range === opt.id
                    ? 'bg-card text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Link href="/focus" className={primaryBtnClass}>
            Launch timer
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Daily / Weekly / Monthly Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Today', val: formatFocusDuration(totals.todaySec), sub: `${focusSessions.filter((s) => s.date === today).length} sessions` },
          { label: 'Last 7 days', val: formatFocusDuration(totals.weekSec), sub: `${focusSessions.filter((s) => s.date >= weekCutoff).length} sessions` },
          { label: 'This month', val: formatFocusDuration(totals.monthSec), sub: `${focusSessions.filter((s) => s.date >= monthCutoff).length} sessions` },
          { label: 'All time', val: formatFocusDuration(totals.allSec), sub: `${focusSessions.length} sessions` },
        ].map((k) => (
          <div key={k.label} className="daybloom-card p-5">
            <p className="text-xs text-ink-muted">{k.label}</p>
            <p className="font-editorial text-2xl text-ink tabular-nums mt-1">{k.val}</p>
            <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Category Donut + Breakdown Bars */}
        <div className="daybloom-card p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h3 className="font-editorial text-xl text-ink">Time by category</h3>
            <span className="text-xs text-ink-muted tabular-nums">
              {formatFocusDuration(filteredTotalSec)} total
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2">
              <p className="text-sm text-ink-muted">
                No focus sessions in this period yet.
              </p>
              <Link
                href="/focus"
                className="text-xs font-medium text-[#5C7B67] dark:text-[#A5C4AF] underline underline-offset-2"
              >
                Start your first timed session
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1">
              <div className="sm:col-span-5 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="minutes"
                      nameKey="category"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [
                        formatFocusDuration(Number(val ?? 0) * 60),
                        String(name ?? ''),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-7 space-y-3">
                {categoryBreakdown.map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        {c.category}
                      </span>
                      <span className="text-ink-muted tabular-nums whitespace-nowrap">
                        {formatFocusDuration(c.seconds)} · {c.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-sand overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 14-Day Daily Focus Minutes Bar Chart */}
        <div className="daybloom-card p-6 flex flex-col">
          <h3 className="font-editorial text-xl text-ink mb-4">
            Daily focus minutes (14 days)
          </h3>
          <div className="h-56 w-full flex-1">
            {focusSessions.length === 0 ? (
              <p className="text-sm text-ink-muted py-16 text-center">
                Complete a session in Focus to populate your 14-day chart.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(136,107,84,0.12)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: '#7F7A6E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#7F7A6E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip formatter={(val) => [`${Number(val ?? 0)} min`, 'Focused']} />
                  <Bar dataKey="minutes" fill="#5E7F9E" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Session History Table */}
      <div className="daybloom-card p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-editorial text-xl text-ink">Focus session history</h3>
          <span className="text-xs text-ink-muted tabular-nums">
            {filteredSessions.length} {filteredSessions.length === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        {filteredSessions.length === 0 ? (
          <p className="text-sm text-ink-muted py-8 text-center">
            No sessions recorded for this timeframe.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="pb-2.5 pr-4 font-medium">Category</th>
                  <th className="pb-2.5 pr-4 font-medium">Activity</th>
                  <th className="pb-2.5 pr-4 font-medium">Date & time</th>
                  <th className="pb-2.5 pr-4 font-medium">Status</th>
                  <th className="pb-2.5 pr-2 font-medium text-right">Duration</th>
                  <th className="pb-2.5 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredSessions.slice(0, 40).map((s) => {
                  const color = getFocusCategoryColor(s.category);
                  return (
                    <tr key={s.id} className="hover:bg-sand/40 transition-colors">
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          {s.category}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-ink font-medium max-w-[260px] truncate">
                        {s.taskName}
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {s.date} · {formatTimeShort(s.startedAtMs)}–{formatTimeShort(s.endedAtMs)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink-muted whitespace-nowrap">
                        {s.completed ? 'Completed' : 'Ended early'}
                      </td>
                      <td className="py-3 pr-2 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatFocusDuration(getSessionSeconds(s))}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingSession(s)}
                          aria-label="Delete session"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:bg-[#F8E7E4] hover:text-[#B25C4F] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deletingSession)}
        onClose={() => setDeletingSession(null)}
        title="Delete focus session?"
        message={`This removes "${deletingSession?.taskName || 'this session'}" from your Focus history and Statistics totals.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingSession) await deleteFocusSession(deletingSession.id);
        }}
      />
    </section>
  );
}

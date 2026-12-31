'use client';

import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  BreatheWidget,
  ConsistencyHeatmap,
  LifeBalanceWidget,
} from '@/components/dashboard/dashboard-widgets';
import { inputClass, labelClass, primaryBtnClass } from '@/components/ui/primitives';
import { calculateSleepHours, todayKey } from '@/lib/format';

export function WellnessView() {
  const {
    sleepLogs,
    lifeBalanceLogs,
    habitLogs,
    journalEntries,
    moodLogs,
    upsertSleepLog,
    upsertLifeBalance,
  } = useDaybloom();

  const today = todayKey();
  const [breathPattern, setBreathPattern] = useState<'4-4-4-4' | '4-7-8' | '4-2-4'>('4-4-4-4');

  // Sleep form
  const todaySleep = sleepLogs.find((s) => s.id === today);
  const [sleepDate, setSleepDate] = useState(today);
  const [bedtime, setBedtime] = useState(todaySleep?.bedtime || '22:45');
  const [wakeTime, setWakeTime] = useState(todaySleep?.wakeTime || '06:45');
  const [quality, setQuality] = useState(todaySleep?.quality ?? 4);
  const [sleepNote, setSleepNote] = useState(todaySleep?.note || '');
  const computedHours = calculateSleepHours(bedtime, wakeTime);

  // Life balance sliders
  const latest = lifeBalanceLogs[0];
  const [body, setBody] = useState(latest?.body ?? 80);
  const [mind, setMind] = useState(latest?.mind ?? 70);
  const [work, setWork] = useState(latest?.work ?? 65);
  const [relationships, setRelationships] = useState(latest?.relationships ?? 75);
  const [growth, setGrowth] = useState(latest?.growth ?? 60);

  const sleepChartData = useMemo(
    () =>
      [...sleepLogs]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-14)
        .map((s) => ({
          day: format(parseISO(s.date), 'MMM d'),
          hours: s.hours,
          quality: s.quality,
        })),
    [sleepLogs]
  );

  const avgSleep = useMemo(() => {
    if (sleepLogs.length === 0) return 0;
    return Math.round((sleepLogs.reduce((a, b) => a + b.hours, 0) / sleepLogs.length) * 10) / 10;
  }, [sleepLogs]);

  const radarData = [
    { axis: 'Body', score: body },
    { axis: 'Mind', score: mind },
    { axis: 'Work', score: work },
    { axis: 'Relationships', score: relationships },
    { axis: 'Growth', score: growth },
  ];

  const handleSaveSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    await upsertSleepLog(sleepDate, {
      bedtime,
      wakeTime,
      hours: computedHours,
      quality,
      note: sleepNote.trim().slice(0, 400),
    });
  };

  const handleSaveBalance = async () => {
    await upsertLifeBalance(today, { body, mind, work, relationships, growth });
  };

  return (
    <div className="space-y-6 pb-8">
      <header>
        <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
          Wellness & calm
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Tend to your sleep, breath, and inner balance at an unhurried pace.
        </p>
      </header>

      {/* Breathing Studio + Sleep Logger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center gap-1 p-1 rounded-full bg-sand self-start">
            {[
              { id: '4-4-4-4' as const, label: 'Box (4-4-4)' },
              { id: '4-7-8' as const, label: 'Relax (4-7-8)' },
              { id: '4-2-4' as const, label: 'Balance (4-2-4)' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setBreathPattern(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  breathPattern === p.id ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex-1">
            <BreatheWidget compact={false} pattern={breathPattern} />
          </div>
        </div>

        <section className="lg:col-span-7 daybloom-card p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl text-ink">Sleep tracker</h2>
              <p className="text-sm text-ink-muted tabular-nums mt-0.5">
                Average: {avgSleep}h across {sleepLogs.length} nights
              </p>
            </div>
            <div className="rounded-2xl bg-[#3A406B] text-[#F4EFE4] px-4 py-2 text-center shrink-0">
              <p className="font-editorial text-2xl tabular-nums leading-none">{computedHours}h</p>
              <p className="text-[10px] opacity-80 mt-0.5">Tonight’s calc</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveSleep(e)} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" value={sleepDate} onChange={(e) => setSleepDate(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Bedtime</label>
              <input type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Wake up</label>
              <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Quality (1–5)</label>
              <select value={quality} onChange={(e) => setQuality(Number(e.target.value))} className={inputClass}>
                {[1, 2, 3, 4, 5].map((q) => (
                  <option key={q} value={q}>{q} / 5</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <input
                type="text"
                value={sleepNote}
                onChange={(e) => setSleepNote(e.target.value)}
                placeholder="Notes (tea, late screen, restful dream...)"
                className={inputClass}
              />
            </div>
            <button type="submit" className={primaryBtnClass}>
              Log sleep
            </button>
          </form>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sleepChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="hours" name="Hours slept" fill="#7D6FA3" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Life Balance Check-in */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 daybloom-card p-6 space-y-5">
          <div>
            <h2 className="font-editorial text-2xl text-ink">Rate your life balance</h2>
            <p className="text-sm text-ink-muted mt-0.5">Slide each area to reflect how nourished it feels right now.</p>
          </div>
          <div className="space-y-4">
            {[
              { label: 'Body', value: body, set: setBody, color: '#B8845F' },
              { label: 'Mind', value: mind, set: setMind, color: '#9D8CBA' },
              { label: 'Work', value: work, set: setWork, color: '#5E7287' },
              { label: 'Relationships', value: relationships, set: setRelationships, color: '#B87A6D' },
              { label: 'Personal growth', value: growth, set: setGrowth, color: '#789783' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-ink font-medium">{item.label}</span>
                  <span className="text-ink-muted tabular-nums">{item.value}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={item.value}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full cursor-pointer"
                  style={{ accentColor: item.color }}
                />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => void handleSaveBalance()} className={`${primaryBtnClass} w-full`}>
            Save balance check-in
          </button>
        </section>

        <section className="lg:col-span-4 daybloom-card p-6 flex flex-col">
          <h2 className="font-editorial text-2xl text-ink mb-2">Balance wheel</h2>
          <div className="flex-1 min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(136,107,84,0.2)" />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12, fill: '#7F7A6E' }} />
                <Radar dataKey="score" stroke="#789783" fill="#789783" fillOpacity={0.35} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="lg:col-span-3">
          <LifeBalanceWidget balance={{ id: today, ownerId: '', date: today, body, mind, work, relationships, growth }} />
        </div>
      </div>

      <ConsistencyHeatmap
        habitLogs={habitLogs}
        journalEntries={journalEntries}
        moodLogs={moodLogs}
        weeks={37}
      />
    </div>
  );
}

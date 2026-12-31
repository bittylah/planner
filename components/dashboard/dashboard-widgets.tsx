'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { format, subDays } from 'date-fns';
import { Plus, ArrowRight, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { BookCover } from '@/components/library/book-cover';
import { BookDetailModal, type BookDetailTarget } from '@/components/library/book-detail-modal';
import { AuthorModal } from '@/components/library/author-modal';
import { useDaybloom } from '@/components/providers/app-providers';
import type { Book, HabitLog, PlannerEvent, SleepLog, LifeBalanceLog, MoodLog, JournalEntry } from '@/lib/types';
import { dateKey, formatHour } from '@/lib/format';

/* ----------------------------- Cozy Bookshelf ----------------------------- */
export function LibraryShelfWidget({ books }: { books: Book[] }) {
  const { saveBook, deleteBook } = useDaybloom();
  const [detailTarget, setDetailTarget] = useState<BookDetailTarget | null>(null);
  const [authorModalName, setAuthorModalName] = useState<string | null>(null);

  const finishedCount = books.filter((b) => b.status === 'finished').length;
  const readingBooks = books.filter((b) => b.status === 'reading').slice(0, 2);
  const yearLabel = new Date().getFullYear();

  return (
    <>
      <div className="daybloom-card p-6 flex flex-col justify-between h-full">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h2 className="font-editorial text-2xl text-ink leading-tight">Library</h2>
            <p className="text-sm text-ink-muted tabular-nums">
              {finishedCount} finished this year
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/library"
              aria-label="Open library"
              className="w-9 h-9 rounded-full bg-sand hover:bg-soft-peach flex items-center justify-center text-ink transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Illustrated wooden bookshelf */}
        <div className="rounded-2xl bg-[#4E3629] p-4 pb-3 shadow-inner space-y-3 border border-[#3C281E]">
          {/* Upper shelf: currently reading */}
          <div className="relative flex items-end gap-3 px-2 pt-3 pb-0 border-b-[8px] border-[#6E4D3A] min-h-[116px]">
            {readingBooks.length > 0 ? (
              readingBooks.map((book) => {
                const pct = book.totalPages > 0 ? Math.round((book.currentPage / book.totalPages) * 100) : 0;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => setDetailTarget({ savedBook: book })}
                    aria-label={`Open details for ${book.title} by ${book.author}`}
                    className="flex items-end gap-2.5 group min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B675] rounded-md"
                  >
                    <BookCover
                      src={book.coverUrl}
                      title={book.title}
                      author={book.author}
                      isbn={book.isbn}
                      coverColor={book.coverColor}
                      spineAccent={book.spineAccent}
                      compact
                      autoResolve
                      className="w-14 sm:w-[60px] h-[88px] sm:h-[92px] rounded-b-[2px] shadow-[0_6px_14px_rgba(0,0,0,0.42)] ring-1 ring-white/10 transition-transform group-hover:-translate-y-1"
                    />
                    <div className="min-w-0 pb-2 hidden sm:block flex-1">
                      <p className="text-xs font-medium text-[#F5EFE3] truncate group-hover:text-[#F2D59A] transition-colors">
                        {book.title}
                      </p>
                      <p className="text-[11px] text-[#CEBFA9] tabular-nums">
                        Page {book.currentPage} of {book.totalPages}
                      </p>
                      <div className="h-1 w-full max-w-[110px] rounded-full bg-black/30 overflow-hidden mt-1.5">
                        <div className="h-full rounded-full bg-[#D9B675]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <Link href="/library" className="text-xs text-[#E5D7C3] py-4">
                Add a book you’re reading to fill this shelf.
              </Link>
            )}
          </div>

          {/* Lower shelf: vertical spines flush on rail that open on hover + pinned count badge & candle */}
          <div className="relative flex items-end justify-between gap-3 px-2 pt-3 pb-0 border-b-[8px] border-[#6E4D3A] min-h-[104px]">
            <div className="flex-1 min-w-0 flex items-end gap-[3px] overflow-x-auto overflow-y-hidden pb-0 pt-1 pr-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {books.length === 0 ? (
                <span className="text-[11px] text-[#CEBFA9]/80 pb-3 whitespace-nowrap">
                  Your shelf is waiting for its first book.
                </span>
              ) : (
                books.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setDetailTarget({ savedBook: b })}
                    title={`${b.title} by ${b.author}`}
                    aria-label={`Open details for ${b.title} by ${b.author}`}
                    className="group/spine relative shrink-0 w-[24px] h-[90px] rounded-t-[3px] rounded-b-none overflow-hidden cursor-pointer transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:w-[60px] focus-visible:w-[60px] hover:shadow-[0_6px_16px_rgba(0,0,0,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B675] focus-visible:ring-inset"
                    style={{ backgroundColor: b.coverColor }}
                  >
                    {/* Closed vertical spine face */}
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-between py-2 bg-gradient-to-r from-black/25 via-white/15 to-black/20 transition-opacity duration-200 group-hover/spine:opacity-0 group-focus-visible/spine:opacity-0"
                      style={{ color: b.spineAccent || '#F7F4EC' }}
                    >
                      <span className="w-3/4 h-[1px] bg-current opacity-35 shrink-0" />
                      <span className="text-[8px] font-medium tracking-wide truncate max-w-[66px] -rotate-90 whitespace-nowrap leading-none">
                        {b.title}
                      </span>
                      <span className="w-3/4 h-[1px] bg-current opacity-35 shrink-0" />
                    </div>

                    {/* Real front cover revealed smoothly as spine widens (uniform 60x90, object-cover) */}
                    <div className="pointer-events-none absolute inset-y-0 left-0 w-[60px] h-[90px] opacity-0 transition-opacity duration-300 delay-[40ms] group-hover/spine:opacity-100 group-focus-visible/spine:opacity-100">
                      <BookCover
                        src={b.coverUrl}
                        title={b.title}
                        author={b.author}
                        isbn={b.isbn}
                        coverColor={b.coverColor}
                        spineAccent={b.spineAccent}
                        compact
                        autoResolve
                        className="w-[60px] h-[90px] rounded-t-[3px] rounded-b-none shadow-none"
                      />
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="flex items-end gap-3 shrink-0 pl-1">
              <div className="w-12 h-14 rounded-t-sm rounded-b-none bg-[#F5EFE3] border-4 border-[#B8986B] border-b-2 flex flex-col items-center justify-center shadow-md">
                <span className="font-editorial text-lg leading-none text-[#49463F] tabular-nums">
                  {finishedCount}
                </span>
                <span className="text-[8px] text-[#7F7A6E] mt-0.5 tabular-nums">{yearLabel}</span>
              </div>
              {/* Little cozy warm candle */}
              <div className="hidden sm:flex flex-col items-center">
                <div className="w-2 h-3 rounded-full bg-[#F5C66E] shadow-[0_0_8px_#F5C66E] animate-twinkle" />
                <div className="w-3.5 h-6 rounded-t-sm bg-[#F2EAE0]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <BookDetailModal
        target={detailTarget}
        savedBooks={books}
        onClose={() => setDetailTarget(null)}
        onSave={saveBook}
        onDelete={deleteBook}
        onSelectAuthor={(name) => setAuthorModalName(name)}
        onSelectRelated={(book) => setDetailTarget({ openLibraryBook: book })}
      />

      <AuthorModal
        authorName={authorModalName}
        savedBooks={books}
        onClose={() => setAuthorModalName(null)}
        onSelectBook={(book) => {
          setAuthorModalName(null);
          setDetailTarget({ openLibraryBook: book });
        }}
      />
    </>
  );
}

/* ----------------------------- Twilight Sleep Card ----------------------------- */
export function SleepMoonWidget({
  sleepLog,
  onSaveHours,
}: {
  sleepLog?: SleepLog;
  onSaveHours: (hours: number) => void;
}) {
  const [localDraft, setLocalDraft] = useState<number | null>(null);
  const draft = localDraft ?? sleepLog?.hours ?? 7.5;
  const setDraft = (val: number) => setLocalDraft(val);

  const qualityLabel =
    draft >= 8 ? 'Well rested' : draft >= 7 ? 'Steady rest' : draft >= 6 ? 'A bit light' : 'Need extra rest';

  return (
    <div className="rounded-[1.5rem] p-6 text-[#F4EFE4] flex flex-col justify-between h-full relative overflow-hidden shadow-[var(--shadow-card)] bg-gradient-to-b from-[#2E335A] via-[#3A406B] to-[#564B77]">
      {/* Stars */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-65" viewBox="0 0 300 280" aria-hidden="true">
        {[
          [32, 38], [86, 24], [248, 42], [272, 92], [58, 128], [218, 134], [120, 62], [260, 178],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 2 === 0 ? 1.8 : 1.1}
            fill="#F6EED9"
            className="animate-twinkle"
            style={{ animationDelay: `${i * 0.45}s` }}
          />
        ))}
        {/* Soft dashed arc */}
        <path d="M24 210 Q150 92 276 210" fill="none" stroke="rgba(246,238,217,0.22)" strokeDasharray="4 5" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <h2 className="font-editorial text-2xl leading-tight">Sleep</h2>
        <span className="text-xs text-[#D9D4EB]">{qualityLabel}</span>
      </div>

      <div className="relative z-10 my-5 text-center">
        <p className="font-editorial text-5xl tabular-nums tracking-tight">{draft}h</p>
        <p className="text-xs text-[#D4CEE8] mt-1">Slide to log last night</p>
      </div>

      <div className="relative z-10 space-y-2.5">
        <input
          type="range"
          min="3"
          max="12"
          step="0.5"
          value={draft}
          aria-label="Hours slept last night"
          onChange={(e) => setDraft(Number(e.target.value))}
          onMouseUp={() => onSaveHours(draft)}
          onTouchEnd={() => onSaveHours(draft)}
          className="w-full accent-[#E8D29B] cursor-pointer"
        />
        <div className="flex items-center justify-between text-[11px] text-[#CFC9E2] tabular-nums">
          <span>3h</span>
          <button
            type="button"
            onClick={() => onSaveHours(draft)}
            className="underline underline-offset-2 hover:text-white transition-colors"
          >
            Save sleep
          </button>
          <span>12h</span>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Today's Schedule Ribbon ----------------------------- */
export function TodayScheduleRibbon({
  events,
  timeFormat = '12h',
}: {
  events: PlannerEvent[];
  timeFormat?: '12h' | '24h';
}) {
  const startH = 7;
  const endH = 21;
  const span = endH - startH;
  const sorted = [...events].sort((a, b) => a.startHour - b.startHour);
  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;
  const nowPct = Math.max(0, Math.min(100, ((nowHour - startH) / span) * 100));

  const nextEvent = sorted.find((e) => e.startHour + e.durationHours >= nowHour);

  return (
    <div
      className="relative rounded-[1.5rem] border border-line overflow-hidden p-6 flex flex-col justify-between h-full shadow-[var(--shadow-card)]"
      style={{
        background:
          'linear-gradient(90deg, #E2ECF2 0%, #DFEBDF 34%, #F2E2CE 68%, #9D96B2 100%)',
      }}
    >
      {/* Subtle landscape contour */}
      <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none opacity-45" aria-hidden="true">
        <path d="M0 135 Q120 110 240 130 T480 120 T600 138 V180 H0 Z" fill="#9BB39F" />
        <path d="M0 152 Q160 132 340 150 T600 144 V180 H0 Z" fill="#6F8C78" />
      </svg>

      <div className="relative z-10 flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-editorial text-2xl text-[#2F3330] leading-tight">
            Today’s schedule
          </h2>
          <p className="text-sm text-[#4A504B] mt-0.5 tabular-nums">
            {nextEvent
              ? `Next: ${nextEvent.title} at ${formatHour(nextEvent.startHour, timeFormat)}`
              : sorted.length > 0
              ? 'All scheduled blocks complete'
              : 'Open day ahead'}
          </p>
        </div>
        <Link
          href="/planner"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/80 hover:bg-white text-[#3F3C36] text-xs font-medium px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          Open day
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Horizontal Time Ribbon */}
      <div className="relative z-10 mt-2 mb-6 min-h-[112px]">
        {/* Current time vertical marker */}
        {nowHour >= startH && nowHour <= endH && (
          <div
            className="absolute top-0 bottom-0 w-[1.5px] bg-[#B67D62]/80 pointer-events-none"
            style={{ left: `${nowPct}%` }}
          />
        )}

        {sorted.length === 0 ? (
          <div className="h-24 flex items-center justify-center">
            <Link
              href="/planner"
              className="rounded-xl bg-white/75 px-4 py-2 text-sm text-[#49463F] hover:bg-white transition-colors"
            >
              + Schedule a focus block or event
            </Link>
          </div>
        ) : (
          <div className="relative h-28">
            {sorted.slice(0, 5).map((ev, idx) => {
              const clampedStart = Math.max(startH, ev.startHour);
              const clampedEnd = Math.min(endH, ev.startHour + Math.max(0.25, ev.durationHours));
              const leftPct = Math.max(0, Math.min(86, ((clampedStart - startH) / span) * 100));
              const rawWidthPct = Math.max(0, ((clampedEnd - clampedStart) / span) * 100);
              const widthPct = Math.max(14, Math.min(100 - leftPct, rawWidthPct));
              const topPx = (idx % 2) * 52;
              return (
                <Link
                  key={ev.id}
                  href="/planner"
                  className="absolute rounded-xl bg-white/88 backdrop-blur-xs border border-black/5 px-3 py-2 shadow-xs hover:bg-white transition-colors overflow-hidden"
                  style={{ left: `${leftPct}%`, width: `${widthPct}%`, top: `${topPx}px` }}
                >
                  <p className="text-xs font-semibold text-[#3C3933] truncate">{ev.title}</p>
                  <p className="text-[11px] text-[#787268] tabular-nums truncate">
                    {formatHour(ev.startHour, timeFormat)}
                    {widthPct >= 22 ? ` – ${formatHour(ev.startHour + ev.durationHours, timeFormat)}` : ''}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Hour labels */}
      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-[#2F3330]/80 tabular-nums border-t border-black/10 pt-2">
        <span>{formatHour(7, timeFormat)}</span>
        <span>{formatHour(10, timeFormat)}</span>
        <span>Noon</span>
        <span>{formatHour(15, timeFormat)}</span>
        <span>{formatHour(18, timeFormat)}</span>
        <span>{formatHour(21, timeFormat)}</span>
      </div>
    </div>
  );
}

/* ----------------------------- Orchard / Bloom Tree ----------------------------- */
export function OrchardWidget({ totalCompletions }: { totalCompletions: number }) {
  const xpTotal = totalCompletions * 15;
  const level = Math.max(1, Math.floor(xpTotal / 120) + 1);
  const nextLevelXp = level * 120;
  const progress = Math.min(100, Math.round(((xpTotal % 120) / 120) * 100));
  const blossoms = Math.min(16, Math.max(4, Math.floor(totalCompletions / 2) + 4));

  const blossomCoords = [
    [95, 78], [116, 62], [134, 76], [82, 96], [108, 92], [142, 95],
    [126, 48], [92, 54], [74, 114], [122, 108], [154, 112], [100, 42],
    [146, 68], [76, 76], [132, 120], [88, 122],
  ];

  return (
    <div className="daybloom-card p-6 flex flex-col justify-between h-full overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl text-ink leading-tight">Orchard</h2>
          <p className="text-sm text-ink-muted tabular-nums mt-0.5">
            Level {level} · {nextLevelXp - xpTotal} XP to next bloom
          </p>
        </div>
        <span className="text-xs font-medium text-ink-muted tabular-nums">
          {xpTotal} XP
        </span>
      </div>

      <div className="flex items-center justify-center my-1">
        <svg viewBox="0 0 220 175" className="w-48 h-40" aria-hidden="true">
          {/* Meadow mound */}
          <ellipse cx="110" cy="158" rx="88" ry="16" fill="#DCE8D9" />
          <path d="M58 158 Q110 144 162 158" fill="#B6CFAF" />
          {/* Trunk & branches */}
          <path d="M104 156 Q106 116 110 88 Q114 116 118 156 Z" fill="#7D5D48" />
          <path d="M110 112 Q88 100 78 86" stroke="#7D5D48" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M112 104 Q134 94 148 80" stroke="#7D5D48" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          {/* Canopy */}
          <circle cx="110" cy="78" r="38" fill="#9EBF99" opacity="0.45" />
          <circle cx="84" cy="96" r="24" fill="#A6C5A1" opacity="0.55" />
          <circle cx="138" cy="94" r="24" fill="#8FAE8A" opacity="0.5" />
          {/* Blossoms growing with completions */}
          {blossomCoords.slice(0, blossoms).map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={idx % 3 === 0 ? 7 : 5.5} fill={idx % 2 === 0 ? '#E8AEB2' : '#F3C8C5'} />
              <circle cx={cx} cy={cy} r={2} fill="#F7E4A6" />
            </g>
          ))}
        </svg>
      </div>

      <div className="space-y-1.5">
        <div className="h-2 rounded-full bg-sand overflow-hidden">
          <div
            className="h-full rounded-full bg-[#789783] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-xs text-ink-muted tabular-nums">
          {totalCompletions} rituals tended across your garden
        </p>
      </div>
    </div>
  );
}

/* ----------------------------- Breathing Exercise Widget ----------------------------- */
export function BreatheWidget({
  compact = true,
  pattern = '4-4-4-4',
}: {
  compact?: boolean;
  pattern?: '4-4-4-4' | '4-7-8' | '4-2-4';
}) {
  const [minutes, setMinutes] = useState(1);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [phase, setPhase] = useState<'Ready' | 'Inhale' | 'Hold' | 'Exhale'>('Ready');
  const [remainingSec, setRemainingSec] = useState(60);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const phases = useMemo(() => {
    if (pattern === '4-7-8') {
      return [
        { label: 'Inhale' as const, secs: 4 },
        { label: 'Hold' as const, secs: 7 },
        { label: 'Exhale' as const, secs: 8 },
      ];
    }
    if (pattern === '4-2-4') {
      return [
        { label: 'Inhale' as const, secs: 4 },
        { label: 'Hold' as const, secs: 2 },
        { label: 'Exhale' as const, secs: 4 },
      ];
    }
    return [
      { label: 'Inhale' as const, secs: 4 },
      { label: 'Hold' as const, secs: 4 },
      { label: 'Exhale' as const, secs: 4 },
    ];
  }, [pattern]);

  const playChime = (freq: number) => {
    if (!soundOn || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.95);
    } catch {
      // ignore audio restrictions
    }
  };

  useEffect(() => {
    if (!running) return;
    let totalElapsed = 0;
    const cycleTotal = phases.reduce((acc, p) => acc + p.secs, 0);
    let lastPhase = '';

    const timer = setInterval(() => {
      totalElapsed += 1;
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setPhase('Ready');
          return minutes * 60;
        }
        return prev - 1;
      });
      const mod = totalElapsed % cycleTotal;
      let cursor = 0;
      for (const p of phases) {
        cursor += p.secs;
        if (mod < cursor) {
          if (lastPhase !== p.label) {
            lastPhase = p.label;
            setPhase(p.label);
            playChime(p.label === 'Inhale' ? 396 : p.label === 'Hold' ? 440 : 330);
          }
          break;
        }
      }
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, minutes, phases, soundOn]);

  const toggleRun = () => {
    if (running) {
      setRunning(false);
    } else {
      if (remainingSec === 0) setRemainingSec(minutes * 60);
      setPhase('Inhale');
      playChime(396);
      setRunning(true);
    }
  };

  const reset = () => {
    setRunning(false);
    setPhase('Ready');
    setRemainingSec(minutes * 60);
  };

  const scaleClass = !running
    ? 'scale-100'
    : phase === 'Inhale'
    ? 'scale-125'
    : phase === 'Hold'
    ? 'scale-125'
    : 'scale-90';

  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div
      className={`rounded-[1.5rem] border border-line p-6 flex flex-col justify-between h-full shadow-[var(--shadow-card)] bg-gradient-to-br from-[#EAF2EF] via-[#E5EEF1] to-[#E9E8F2] dark:from-[#263130] dark:via-[#252D35] dark:to-[#2D2A38]`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl text-ink leading-tight">Breathe</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            {running ? `${mins}:${secs} remaining` : 'A minute is enough'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? 'Mute chimes' : 'Enable gentle chimes'}
          className="w-8 h-8 rounded-full bg-white/60 dark:bg-black/25 flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Concentric petal breathing ring */}
      <button
        type="button"
        onClick={toggleRun}
        className={`relative mx-auto my-5 flex items-center justify-center focus:outline-none ${
          compact ? 'w-32 h-32' : 'w-48 h-48'
        }`}
      >
        {[0, 30, 60].map((rot) => (
          <div
            key={rot}
            className={`absolute inset-2 rounded-full bg-[#789783]/22 dark:bg-[#8CAE97]/25 transition-transform duration-[3800ms] ease-in-out ${scaleClass}`}
            style={{ transform: `rotate(${rot}deg) scale(${running ? (phase === 'Exhale' ? 0.88 : 1.18) : 1})` }}
          />
        ))}
        <div
          className={`relative z-10 rounded-full bg-white/75 dark:bg-card/85 flex flex-col items-center justify-center shadow-sm transition-transform duration-[3800ms] ease-in-out ${
            compact ? 'w-20 h-20' : 'w-28 h-28'
          } ${scaleClass}`}
        >
          <span className="font-editorial text-base sm:text-lg text-ink">
            {running ? phase : 'Begin'}
          </span>
        </div>
      </button>

      <div className="space-y-3">
        <div className="flex items-center justify-center gap-1.5">
          {[1, 3, 5, 10].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMinutes(m);
                setRemainingSec(m * 60);
                setRunning(false);
                setPhase('Ready');
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors tabular-nums ${
                minutes === m
                  ? 'bg-[#49463F] text-white dark:bg-[#F2EEE4] dark:text-[#1C1B18]'
                  : 'bg-white/60 dark:bg-black/25 text-ink-muted hover:text-ink'
              }`}
            >
              {m} min
            </button>
          ))}
        </div>
        {!compact && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={toggleRun}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#789783] text-white text-xs font-medium hover:bg-[#5C7B67]"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {running ? 'Pause' : 'Start session'}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/65 dark:bg-black/25 text-ink text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Life Balance Concentric Rings ----------------------------- */
export function LifeBalanceWidget({
  balance,
}: {
  balance?: LifeBalanceLog;
}) {
  const body = balance?.body ?? 81;
  const mind = balance?.mind ?? 68;
  const life = Math.round(((balance?.work ?? 64) + (balance?.relationships ?? 78) + (balance?.growth ?? 60)) / 3);
  const avg = Math.round((body + mind + life) / 3);

  const rings = [
    { label: 'Body', value: body, r: 58, color: '#B8845F' },
    { label: 'Mind', value: mind, r: 44, color: '#9D8CBA' },
    { label: 'Life', value: life, r: 30, color: '#C4A85B' },
  ];

  return (
    <div className="daybloom-card p-6 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-editorial text-2xl text-ink leading-tight">Life balance</h2>
        <Link href="/wellness" className="text-xs font-medium text-ink-muted hover:text-ink transition-colors">
          Adjust
        </Link>
      </div>

      <div className="flex items-center justify-between gap-4 my-auto">
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            {rings.map((ring) => {
              const circ = 2 * Math.PI * ring.r;
              const off = circ - (Math.max(0, Math.min(100, ring.value)) / 100) * circ;
              return (
                <g key={ring.label}>
                  <circle cx="70" cy="70" r={ring.r} fill="none" stroke="rgba(136,107,84,0.12)" strokeWidth="9" />
                  <circle
                    cx="70"
                    cy="70"
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={off}
                    className="transition-all duration-500"
                  />
                </g>
              );
            })}
          </svg>
          <span className="absolute font-editorial text-2xl text-ink tabular-nums">{avg}%</span>
        </div>

        <div className="space-y-3 flex-1">
          {rings.map((ring) => (
            <div key={ring.label} className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-ink-muted">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ring.color }} />
                {ring.label}
              </span>
              <span className="font-medium text-ink tabular-nums">{ring.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- 37-Week Consistency Heatmap ----------------------------- */
export function ConsistencyHeatmap({
  habitLogs,
  journalEntries,
  moodLogs,
  weeks = 37,
}: {
  habitLogs: HabitLog[];
  journalEntries: JournalEntry[];
  moodLogs: MoodLog[];
  weeks?: number;
}) {
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const hl of habitLogs) {
      if (hl.completed) map.set(hl.date, (map.get(hl.date) || 0) + 1);
    }
    for (const j of journalEntries) {
      map.set(j.date, (map.get(j.date) || 0) + 1);
    }
    for (const m of moodLogs) {
      map.set(m.date, (map.get(m.date) || 0) + 1);
    }
    return map;
  }, [habitLogs, journalEntries, moodLogs]);

  const totalDays = weeks * 7;
  const grid = useMemo(() => {
    const today = new Date();
    const cells: { key: string; label: string; count: number }[] = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = subDays(today, i);
      const key = dateKey(d);
      cells.push({
        key,
        label: format(d, 'MMM d, yyyy'),
        count: counts.get(key) || 0,
      });
    }
    return cells;
  }, [totalDays, counts]);

  const tone = (c: number) => {
    if (c === 0) return 'bg-sand';
    if (c <= 1) return 'bg-[#D7C3B0] dark:bg-[#4A3B31]';
    if (c <= 3) return 'bg-[#B9987E] dark:bg-[#6E5443]';
    if (c <= 5) return 'bg-[#947056] dark:bg-[#9C765C]';
    return 'bg-[#6F503B] dark:bg-[#C39E7E]';
  };

  return (
    <div className="daybloom-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="font-editorial text-2xl text-ink leading-tight">
          Consistency, last {weeks} weeks
        </h2>
        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span>Less</span>
          <span className="w-3 h-3 rounded-[3px] bg-sand" />
          <span className="w-3 h-3 rounded-[3px] bg-[#D7C3B0] dark:bg-[#4A3B31]" />
          <span className="w-3 h-3 rounded-[3px] bg-[#B9987E] dark:bg-[#6E5443]" />
          <span className="w-3 h-3 rounded-[3px] bg-[#947056] dark:bg-[#9C765C]" />
          <span className="w-3 h-3 rounded-[3px] bg-[#6F503B] dark:bg-[#C39E7E]" />
          <span>More</span>
        </div>
      </div>
      <div className="overflow-x-auto pb-1">
        <div
          className="grid gap-1.5 min-w-[680px]"
          style={{
            gridTemplateRows: 'repeat(7, minmax(0, 1fr))',
            gridAutoFlow: 'column',
          }}
        >
          {grid.map((cell) => (
            <div
              key={cell.key}
              title={`${cell.label}: ${cell.count} recorded`}
              className={`w-3.5 h-3.5 rounded-[4px] ${tone(cell.count)} transition-transform hover:scale-125`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Quick Add Inline Helper Export ----------------------------- */
export { Plus };

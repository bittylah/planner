'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  ConfirmDialog,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { todayKey } from '@/lib/format';
import {
  FOCUS_PRESET_CATEGORIES,
  getFocusCategoryColor,
  type FocusSession,
} from '@/lib/types';
import {
  formatClock,
  formatFocusDuration,
  formatTimeShort,
  playCompletionChime,
} from './focus-utils';

const PRESET_DURATIONS = [25, 45, 60, 90] as const;
const BREAK_PRESETS = [0, 5, 10, 15] as const;

type TimerPhase = 'focus' | 'break' | 'complete';
type TimerStatus = 'idle' | 'running' | 'paused';

export function FocusView() {
  const { focusSessions, saveFocusSession, deleteFocusSession, notify } = useDaybloom();

  // Session setup state
  const [selectedCategory, setSelectedCategory] = useState<string>('Work');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [taskName, setTaskName] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState<number>(25);
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [customDurationInput, setCustomDurationInput] = useState('35');
  const [breakMinutes, setBreakMinutes] = useState<number>(0);
  const [soundOn, setSoundOn] = useState(true);

  // Timer runtime state
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [remainingSec, setRemainingSec] = useState<number>(25 * 60);
  const [elapsedFocusSec, setElapsedFocusSec] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [lastCompleted, setLastCompleted] = useState<{
    taskName: string;
    category: string;
    seconds: number;
  } | null>(null);
  const [deletingSession, setDeletingSession] = useState<FocusSession | null>(null);

  // Refs for drift-free wall-clock countdown math
  const phaseEndMsRef = useRef<number>(0);
  const runStartMsRef = useRef<number>(0);
  const sessionStartedAtMsRef = useRef<number>(0);
  const accumulatedFocusSecRef = useRef<number>(0);
  const completionSavedRef = useRef<boolean>(false);

  const activeCategory = useMemo(() => {
    const clean = isCustomCategory ? customCategory.trim() : selectedCategory;
    return (clean || 'Focus').slice(0, 50);
  }, [isCustomCategory, customCategory, selectedCategory]);

  const activeColor = useMemo(
    () => getFocusCategoryColor(activeCategory),
    [activeCategory]
  );

  const totalPhaseSec = useMemo(() => {
    if (phase === 'break') return Math.max(60, breakMinutes * 60);
    return Math.max(60, plannedMinutes * 60);
  }, [phase, breakMinutes, plannedMinutes]);

  const progressRatio = useMemo(() => {
    if (phase === 'complete') return 1;
    if (totalPhaseSec <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - remainingSec / totalPhaseSec));
  }, [phase, remainingSec, totalPhaseSec]);

  const today = todayKey();
  const todaySessions = useMemo(
    () => focusSessions.filter((s) => s.date === today),
    [focusSessions, today]
  );
  const todayTotalSec = useMemo(
    () => todaySessions.reduce((sum, s) => sum + (s.durationSeconds || s.durationMinutes * 60 || 0), 0),
    [todaySessions]
  );

  const isLocked = status !== 'idle' && phase === 'focus';

  // Keep latest values in refs so interval callback stays clean
  const metaRef = useRef({
    activeCategory,
    taskName,
    plannedMinutes,
    breakMinutes,
    soundOn,
    phase,
  });
  useEffect(() => {
    metaRef.current = {
      activeCategory,
      taskName,
      plannedMinutes,
      breakMinutes,
      soundOn,
      phase,
    };
  }, [activeCategory, taskName, plannedMinutes, breakMinutes, soundOn, phase]);

  const saveRef = useRef(saveFocusSession);
  useEffect(() => {
    saveRef.current = saveFocusSession;
  }, [saveFocusSession]);

  // Update browser tab title during active countdown
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (status === 'running') {
      const label = phase === 'break' ? 'Break' : metaRef.current.activeCategory;
      document.title = `${formatClock(remainingSec)} · ${label} — Daybloom`;
    } else {
      document.title = 'Daybloom — Personal Life Planner & Habit Tracker';
    }
    return () => {
      document.title = 'Daybloom — Personal Life Planner & Habit Tracker';
    };
  }, [status, remainingSec, phase]);

  // Main drift-free countdown loop
  useEffect(() => {
    if (status !== 'running') return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const left = Math.max(0, Math.ceil((phaseEndMsRef.current - now) / 1000));
      setRemainingSec(left);

      const m = metaRef.current;
      if (m.phase === 'focus') {
        const runningSlice = Math.max(0, Math.floor((now - runStartMsRef.current) / 1000));
        setElapsedFocusSec(accumulatedFocusSecRef.current + runningSlice);
      }

      if (left <= 0) {
        window.clearInterval(timer);

        if (m.phase === 'focus' && !completionSavedRef.current) {
          completionSavedRef.current = true;
          const totalSec = Math.max(1, m.plannedMinutes * 60);
          const cleanTask = (m.taskName.trim() || `${m.activeCategory} session`).slice(0, 160);
          const startedAt = sessionStartedAtMsRef.current || now - totalSec * 1000;

          if (m.soundOn) playCompletionChime('focus');

          setLastCompleted({
            taskName: cleanTask,
            category: m.activeCategory,
            seconds: totalSec,
          });
          setElapsedFocusSec(totalSec);

          void saveRef.current({
            category: m.activeCategory,
            taskName: cleanTask,
            durationSeconds: Math.min(43200, totalSec),
            durationMinutes: Math.min(720, Math.round((totalSec / 60) * 10) / 10),
            plannedMinutes: m.plannedMinutes,
            breakMinutes: m.breakMinutes,
            startedAtMs: startedAt,
            endedAtMs: now,
            date: todayKey(),
            completed: true,
          });

          if (m.breakMinutes > 0) {
            setPhase('break');
            setStatus('idle');
            setRemainingSec(m.breakMinutes * 60);
          } else {
            setPhase('complete');
            setStatus('idle');
            setRemainingSec(0);
          }
        } else if (m.phase === 'break') {
          if (m.soundOn) playCompletionChime('break');
          notify('Break complete — ready for another round!');
          setPhase('focus');
          setStatus('idle');
          setRemainingSec(m.plannedMinutes * 60);
          setElapsedFocusSec(0);
          accumulatedFocusSecRef.current = 0;
          sessionStartedAtMsRef.current = 0;
          completionSavedRef.current = false;
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [status, notify]);

  const selectDuration = (mins: number) => {
    const safe = Math.max(1, Math.min(360, Math.round(mins)));
    setPlannedMinutes(safe);
    if (status === 'idle' && phase === 'focus') {
      setRemainingSec(safe * 60);
      setElapsedFocusSec(0);
    }
  };

  const handleStartPause = () => {
    const now = Date.now();
    if (status === 'running') {
      // Pause and bank elapsed focus time
      if (phase === 'focus') {
        accumulatedFocusSecRef.current += Math.max(0, Math.floor((now - runStartMsRef.current) / 1000));
        setElapsedFocusSec(accumulatedFocusSecRef.current);
      }
      setStatus('paused');
      return;
    }

    // Starting fresh from complete screen
    if (phase === 'complete') {
      setPhase('focus');
      setRemainingSec(plannedMinutes * 60);
      setElapsedFocusSec(0);
      accumulatedFocusSecRef.current = 0;
      completionSavedRef.current = false;
      sessionStartedAtMsRef.current = now;
      runStartMsRef.current = now;
      phaseEndMsRef.current = now + plannedMinutes * 60 * 1000;
      setLastCompleted(null);
      setStatus('running');
      return;
    }

    // Resume or initial start
    if (phase === 'focus' && status === 'idle') {
      completionSavedRef.current = false;
      accumulatedFocusSecRef.current = 0;
      sessionStartedAtMsRef.current = now;
      setLastCompleted(null);
    }

    runStartMsRef.current = now;
    phaseEndMsRef.current = now + Math.max(1, remainingSec) * 1000;
    setStatus('running');
  };

  const handleReset = () => {
    setStatus('idle');
    setPhase('focus');
    setRemainingSec(plannedMinutes * 60);
    setElapsedFocusSec(0);
    setLastCompleted(null);
    accumulatedFocusSecRef.current = 0;
    sessionStartedAtMsRef.current = 0;
    completionSavedRef.current = false;
  };

  const handleSkipBreak = () => {
    handleReset();
  };

  const handleFinishEarly = async () => {
    if (phase !== 'focus' || status === 'idle') return;
    const now = Date.now();
    const extraSec =
      status === 'running' ? Math.max(0, Math.floor((now - runStartMsRef.current) / 1000)) : 0;
    const totalSec = Math.min(43200, accumulatedFocusSecRef.current + extraSec);

    if (totalSec < 5) {
      notify('Run the timer for at least 5 seconds to save a session.', 'info');
      return;
    }

    setSaving(true);
    setStatus('paused');
    const cleanTask = (taskName.trim() || `${activeCategory} session`).slice(0, 160);
    const startedAt = sessionStartedAtMsRef.current || now - totalSec * 1000;

    try {
      completionSavedRef.current = true;
      await saveFocusSession({
        category: activeCategory,
        taskName: cleanTask,
        durationSeconds: totalSec,
        durationMinutes: Math.min(720, Math.round((totalSec / 60) * 10) / 10),
        plannedMinutes,
        breakMinutes,
        startedAtMs: startedAt,
        endedAtMs: now,
        date: todayKey(),
        completed: totalSec >= plannedMinutes * 60,
      });

      if (soundOn) playCompletionChime('focus');
      setLastCompleted({
        taskName: cleanTask,
        category: activeCategory,
        seconds: totalSec,
      });
      setPhase('complete');
      setStatus('idle');
      setRemainingSec(0);
      setElapsedFocusSec(totalSec);
    } finally {
      setSaving(false);
    }
  };

  // Ring math
  const radius = 126;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progressRatio);
  const ringStrokeColor = phase === 'break' ? '#628FB8' : phase === 'complete' ? '#5C7B67' : activeColor;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
            Focus
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Deep work, reading, gaming, or any session—calmly timed and saved to your insights.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            aria-label={soundOn ? 'Mute completion chime' : 'Enable completion chime'}
            title={soundOn ? 'Completion chime on' : 'Completion chime muted'}
            className={secondaryBtnClass}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundOn ? 'Chime on' : 'Muted'}
          </button>
          <Link href="/statistics" className={secondaryBtnClass}>
            View insights
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Calm Countdown Dial */}
        <section className="lg:col-span-7 daybloom-card p-6 sm:p-10 flex flex-col items-center justify-between text-center min-h-[460px]">
          <div className="space-y-1.5">
            <p
              className="text-xs font-medium inline-flex items-center gap-1.5"
              style={{ color: ringStrokeColor }}
            >
              {phase === 'break' ? (
                <>
                  <Coffee className="w-3.5 h-3.5" /> Break interval
                </>
              ) : phase === 'complete' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Session saved
                </>
              ) : (
                <>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeColor }}
                  />
                  {activeCategory}
                </>
              )}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-ink text-balance max-w-md mx-auto">
              {phase === 'break'
                ? 'Rest your eyes for a moment'
                : phase === 'complete' && lastCompleted
                ? lastCompleted.taskName
                : taskName.trim() || `Ready for ${activeCategory.toLowerCase()}`}
            </h2>
          </div>

          {/* Circular Progress Dial */}
          <div className="relative w-72 h-72 sm:w-80 sm:h-80 my-6 flex items-center justify-center">
            <svg viewBox="0 0 290 290" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="145"
                cy="145"
                r={radius}
                fill="none"
                stroke="rgba(136,107,84,0.12)"
                strokeWidth="12"
              />
              <circle
                cx="145"
                cy="145"
                r={radius}
                fill="none"
                stroke={ringStrokeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-editorial text-6xl sm:text-[4.25rem] leading-none text-ink tabular-nums tracking-tight">
                {phase === 'complete' && lastCompleted
                  ? formatFocusDuration(lastCompleted.seconds)
                  : formatClock(remainingSec)}
              </span>
              <span className="text-xs text-ink-muted mt-3 tabular-nums">
                {phase === 'break'
                  ? `${breakMinutes}m break timer`
                  : phase === 'complete'
                  ? 'Logged to Statistics'
                  : status === 'idle'
                  ? `${plannedMinutes} min planned${breakMinutes > 0 ? ` · ${breakMinutes}m break` : ''}`
                  : status === 'paused'
                  ? `Paused · ${formatFocusDuration(elapsedFocusSec)} elapsed`
                  : `${formatFocusDuration(elapsedFocusSec)} focused so far`}
              </span>
            </div>
          </div>

          {/* Clean Completion Callout (when just finished) */}
          {lastCompleted && (phase === 'complete' || phase === 'break') && (
            <div className="w-full max-w-md rounded-2xl bg-soft-green/60 dark:bg-[#2B3B2E] border border-[#5C7B67]/20 px-4 py-3 mb-5 text-sm text-[#2F5038] dark:text-[#D9EBDC]">
              Saved <strong>{formatFocusDuration(lastCompleted.seconds)}</strong> of{' '}
              <strong>{lastCompleted.category}</strong> to your Statistics.
              {phase === 'break' && ' Take a quick break below or skip to start fresh.'}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleStartPause}
              className={`${primaryBtnClass} px-7 py-3 text-sm`}
            >
              {status === 'running' ? (
                <>
                  <Pause className="w-4 h-4" /> Pause
                </>
              ) : phase === 'complete' ? (
                <>
                  <Play className="w-4 h-4" /> Start another
                </>
              ) : phase === 'break' ? (
                <>
                  <Play className="w-4 h-4" /> Start break
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> {status === 'paused' ? 'Resume' : 'Start focus'}
                </>
              )}
            </button>

            {phase === 'focus' && status !== 'idle' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinishEarly()}
                className={secondaryBtnClass}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {saving ? 'Saving...' : 'Finish & save'}
              </button>
            )}

            {phase === 'break' ? (
              <button type="button" onClick={handleSkipBreak} className={secondaryBtnClass}>
                Skip break
              </button>
            ) : (
              (status !== 'idle' || phase === 'complete') && (
                <button type="button" onClick={handleReset} className={secondaryBtnClass}>
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              )
            )}
          </div>
        </section>

        {/* Right: Session Setup Panel */}
        <section className="lg:col-span-5 daybloom-card p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div>
              <h3 className="font-editorial text-xl text-ink">Session setup</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {isLocked ? 'Finish or reset to switch timer duration.' : 'Pick a label, task, and duration before starting.'}
              </p>
            </div>

            {/* Category Picker */}
            <div>
              <label className={labelClass}>Category</label>
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_PRESET_CATEGORIES.map((cat) => {
                  const active = !isCustomCategory && selectedCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        setIsCustomCategory(false);
                        setSelectedCategory(cat.name);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors border whitespace-nowrap disabled:opacity-50 ${
                        active
                          ? `${cat.bgClass} ${cat.textClass} border-black/10 dark:border-white/15`
                          : 'bg-sand/60 text-ink-muted border-transparent hover:bg-sand hover:text-ink'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => setIsCustomCategory(true)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border whitespace-nowrap disabled:opacity-50 ${
                    isCustomCategory
                      ? 'bg-ink text-cream border-ink'
                      : 'bg-sand/60 text-ink-muted border-transparent hover:bg-sand hover:text-ink'
                  }`}
                >
                  Custom
                </button>
              </div>
              {isCustomCategory && (
                <input
                  type="text"
                  maxLength={50}
                  disabled={isLocked}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Music practice, Coding, Language..."
                  className={`${inputClass} mt-2`}
                />
              )}
            </div>

            {/* Task Name */}
            <div>
              <label className={labelClass}>What are you doing?</label>
              <input
                type="text"
                maxLength={160}
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="e.g. Finish chapter 4, Ranked match, Design review"
                className={inputClass}
              />
            </div>

            {/* Preset Durations */}
            <div>
              <label className={labelClass}>Duration</label>
              <div className="grid grid-cols-5 gap-1.5">
                {PRESET_DURATIONS.map((mins) => {
                  const active = !isCustomDuration && plannedMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        setIsCustomDuration(false);
                        selectDuration(mins);
                      }}
                      className={`py-2 rounded-xl text-xs font-medium tabular-nums transition-colors disabled:opacity-50 ${
                        active
                          ? 'bg-[#789783] text-white shadow-xs'
                          : 'bg-sand/70 text-ink hover:bg-sand'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    setIsCustomDuration(true);
                    const parsed = Number(customDurationInput);
                    if (!Number.isNaN(parsed) && parsed >= 1) {
                      selectDuration(parsed);
                    }
                  }}
                  className={`py-2 rounded-xl text-xs font-medium transition-colors disabled:opacity-50 ${
                    isCustomDuration
                      ? 'bg-[#789783] text-white shadow-xs'
                      : 'bg-sand/70 text-ink hover:bg-sand'
                  }`}
                >
                  Custom
                </button>
              </div>
              {isCustomDuration && (
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="number"
                    min={1}
                    max={360}
                    disabled={isLocked}
                    value={customDurationInput}
                    onChange={(e) => {
                      setCustomDurationInput(e.target.value);
                      const v = Number(e.target.value);
                      if (!Number.isNaN(v) && v >= 1 && v <= 360) {
                        selectDuration(v);
                      }
                    }}
                    className={`${inputClass} w-28 tabular-nums`}
                  />
                  <span className="text-xs text-ink-muted">minutes (1–360)</span>
                </div>
              )}
            </div>

            {/* Optional Break Interval */}
            <div>
              <label className={labelClass}>Optional break interval</label>
              <div className="grid grid-cols-4 gap-1.5">
                {BREAK_PRESETS.map((mins) => {
                  const active = breakMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={isLocked}
                      onClick={() => setBreakMinutes(mins)}
                      className={`py-2 rounded-xl text-xs font-medium tabular-nums transition-colors disabled:opacity-50 ${
                        active
                          ? 'bg-[#DCE7F0] dark:bg-[#263542] text-[#2E4A62] dark:text-[#B5D0E6] ring-1 ring-[#628FB8]/35'
                          : 'bg-sand/70 text-ink-muted hover:text-ink hover:bg-sand'
                      }`}
                    >
                      {mins === 0 ? 'None' : `${mins}m`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Today Summary Footer */}
          <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-ink-muted">Focused today</p>
              <p className="font-editorial text-2xl text-ink tabular-nums">
                {formatFocusDuration(todayTotalSec)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-ink-muted">Sessions</p>
              <p className="font-editorial text-2xl text-ink tabular-nums">
                {todaySessions.length}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Recent Focus Sessions List */}
      <section className="daybloom-card p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-[#789783]" />
            <h2 className="font-editorial text-2xl text-ink">Recent sessions</h2>
          </div>
          <Link
            href="/statistics"
            className="text-xs font-medium text-[#5C7B67] dark:text-[#A5C4AF] hover:underline inline-flex items-center gap-1"
          >
            Full breakdown <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {focusSessions.length === 0 ? (
          <p className="text-sm text-ink-muted py-6 text-center">
            No sessions logged yet. Start a timer above and it will automatically appear here and in Statistics.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {focusSessions.slice(0, 6).map((s) => {
              const dot = getFocusCategoryColor(s.category);
              return (
                <div
                  key={s.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dot }}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate">{s.taskName}</p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {s.category} · {s.date} · {formatTimeShort(s.startedAtMs)}–
                        {formatTimeShort(s.endedAtMs)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-ink-muted">
                      {s.completed ? 'Completed' : 'Ended early'}
                    </span>
                    <span className="font-medium text-ink tabular-nums min-w-[3.2rem] text-right">
                      {formatFocusDuration(s.durationSeconds || s.durationMinutes * 60)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeletingSession(s)}
                      aria-label="Delete session"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-[#F8E7E4] hover:text-[#B25C4F] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingSession)}
        onClose={() => setDeletingSession(null)}
        title="Delete focus session?"
        message={`This removes "${deletingSession?.taskName || 'this session'}" from your history and Statistics totals.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingSession) await deleteFocusSession(deletingSession.id);
        }}
      />
    </div>
  );
}

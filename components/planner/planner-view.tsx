'use client';

import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Trash2,
  Star,
  Clock,
  MapPin,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  Modal,
  ConfirmDialog,
  EmptyState,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import {
  dateKey,
  formatDuration,
  formatHour,
  formatTimeString,
  hourFloatToTimeInput,
  timeInputToHourFloat,
  todayKey,
} from '@/lib/format';
import { EVENT_CATEGORIES, EVENT_COLORS, type PlannerEvent, type Task } from '@/lib/types';
import { OverdueTasksSection } from '@/components/planner/overdue-tasks-section';
import { RemainingTimeStrip } from '@/components/planner/remaining-time-strip';
import { sfx } from '@/lib/sound-engine';

type CalendarView = 'day' | 'week' | 'month' | 'agenda';
const HOURS = Array.from({ length: 24 }, (_, i) => i); // 12:00 AM – 11:59 PM (rows cover 0:00 – 24:00)
const GRID_START_HOUR = HOURS[0];
const GRID_END_HOUR = HOURS[HOURS.length - 1] + 1;
const HOUR_ROW_HEIGHT = 64; // matches Tailwind h-16
const MIN_EVENT_HEIGHT = 22; // enough for a readable single-line label
const EVENT_VERTICAL_GAP = 2;
const GRID_TOTAL_HEIGHT = (GRID_END_HOUR - GRID_START_HOUR) * HOUR_ROW_HEIGHT;

interface PositionedEvent {
  event: PlannerEvent;
  topPx: number;
  heightPx: number;
  col: number;
  colCount: number;
}

function layoutDayEvents(dayEvents: PlannerEvent[]): PositionedEvent[] {
  const timed = dayEvents
    .filter((ev) => !ev.allDay)
    .map((ev) => {
      const start = Math.max(GRID_START_HOUR, ev.startHour);
      const end = Math.min(GRID_END_HOUR, ev.startHour + Math.max(1 / 60, ev.durationHours));
      if (end <= start) return null;
      const rawTop = (start - GRID_START_HOUR) * HOUR_ROW_HEIGHT;
      const rawHeight = (end - start) * HOUR_ROW_HEIGHT;
      const heightPx = Math.max(MIN_EVENT_HEIGHT, rawHeight - EVENT_VERTICAL_GAP);
      const topPx = Math.max(0, Math.min(GRID_TOTAL_HEIGHT - heightPx, rawTop));
      const visualBottom = topPx + heightPx + EVENT_VERTICAL_GAP;
      return { ev, topPx, heightPx, visualBottom };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.topPx - b.topPx || b.heightPx - a.heightPx);

  const positioned: PositionedEvent[] = [];
  let cluster: {
    ev: PlannerEvent;
    topPx: number;
    heightPx: number;
    visualBottom: number;
    col: number;
  }[] = [];
  let clusterBottom = -Infinity;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colCount = Math.max(...cluster.map((c) => c.col)) + 1;
    for (const item of cluster) {
      positioned.push({
        event: item.ev,
        topPx: item.topPx,
        heightPx: item.heightPx,
        col: item.col,
        colCount,
      });
    }
    cluster = [];
    clusterBottom = -Infinity;
  };

  // Detect collisions against rendered pixel bounds (not just mathematical end times)
  // so short events enforced with MIN_EVENT_HEIGHT never cover adjacent events.
  for (const item of timed) {
    if (cluster.length > 0 && item.topPx >= clusterBottom - 0.5) {
      flushCluster();
    }
    const usedCols = new Set(
      cluster.filter((c) => c.visualBottom > item.topPx + 0.5).map((c) => c.col)
    );
    let col = 0;
    while (usedCols.has(col)) col++;
    cluster.push({ ...item, col });
    clusterBottom = Math.max(clusterBottom, item.visualBottom);
  }
  flushCluster();

  return positioned;
}

export function PlannerView() {
  const {
    account,
    events,
    tasks,
    saveEvent,
    deleteEvent,
    saveTask,
    toggleTask,
    deleteTask,
    rescheduleTasksToDate,
  } = useDaybloom();

  const weekStartsOn = account?.weekStartsOn ?? 1;
  const timeFmt = account?.timeFormat ?? '12h';
  const [view, setView] = useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [dragEventId, setDragEventId] = useState<string | null>(null);

  // Event modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evDate, setEvDate] = useState(todayKey());
  const [evStartTime, setEvStartTime] = useState('09:00');
  const [evEndTime, setEvEndTime] = useState('10:00');
  const [evTimeError, setEvTimeError] = useState<string | null>(null);
  const [evCategory, setEvCategory] = useState('Work');
  const [evRecurrence, setEvRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [evLocation, setEvLocation] = useState('');
  const [evAllDay, setEvAllDay] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState<PlannerEvent | null>(null);

  // Task form & edit modal
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCat, setNewTaskCat] = useState('Personal');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newTaskDate, setNewTaskDate] = useState(todayKey());
  const [showCompletedTasks, setShowCompletedTasks] = useState(true);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [tkTitle, setTkTitle] = useState('');
  const [tkDesc, setTkDesc] = useState('');
  const [tkNotes, setTkNotes] = useState('');
  const [tkDate, setTkDate] = useState(todayKey());
  const [tkStartTime, setTkStartTime] = useState('');
  const [tkEndTime, setTkEndTime] = useState('');
  const [tkTimeError, setTkTimeError] = useState<string | null>(null);
  const [tkCategory, setTkCategory] = useState('Personal');
  const [tkPriority, setTkPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [tkCompleted, setTkCompleted] = useState(false);
  const [tkTopThree, setTkTopThree] = useState(false);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursorDate, weekStartsOn]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate, weekStartsOn]);

  const filteredEvents = useMemo(
    () =>
      events.filter((e) => categoryFilter === 'All' || e.category === categoryFilter),
    [events, categoryFilter]
  );

  const todayStr = todayKey();

  const {
    overdueTasks,
    todayTasks,
    todayDoneCount,
    todayTotalCount,
    upcomingTasks,
    earlierCompletedTasks,
  } = useMemo(() => {
    const byCategory = tasks.filter(
      (t) => categoryFilter === 'All' || t.category === categoryFilter
    );
    const overdue = byCategory
      .filter((t) => !t.completed && t.date < todayStr)
      .sort((a, b) => a.date.localeCompare(b.date));
    const allToday = byCategory.filter((t) => t.date === todayStr);
    const todayDone = allToday.filter((t) => t.completed).length;
    const visibleToday = allToday
      .filter((t) => showCompletedTasks || !t.completed)
      .sort((a, b) => Number(a.completed) - Number(b.completed));
    const upcoming = byCategory
      .filter((t) => t.date > todayStr && (showCompletedTasks || !t.completed))
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.date.localeCompare(b.date));
    const earlierDone = showCompletedTasks
      ? byCategory
          .filter((t) => t.completed && t.date < todayStr)
          .sort((a, b) => b.date.localeCompare(a.date))
      : [];

    return {
      overdueTasks: overdue,
      todayTasks: visibleToday,
      todayDoneCount: todayDone,
      todayTotalCount: allToday.length,
      upcomingTasks: upcoming,
      earlierCompletedTasks: earlierDone,
    };
  }, [tasks, categoryFilter, showCompletedTasks, todayStr]);

  const openCreateEvent = (dateStr?: string, startHour?: number) => {
    const startH = startHour ?? 9;
    const endH = Math.min(23 + 59 / 60, startH + 1);
    setEditingEvent(null);
    setEvTitle('');
    setEvDesc('');
    setEvDate(dateStr || todayKey());
    setEvStartTime(hourFloatToTimeInput(startH));
    setEvEndTime(hourFloatToTimeInput(endH));
    setEvTimeError(null);
    setEvCategory('Personal');
    setEvRecurrence('none');
    setEvLocation('');
    setEvAllDay(false);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: PlannerEvent) => {
    const endH = Math.min(23 + 59 / 60, ev.startHour + Math.max(1 / 60, ev.durationHours));
    setEditingEvent(ev);
    setEvTitle(ev.title);
    setEvDesc(ev.description || '');
    setEvDate(ev.date);
    setEvStartTime(hourFloatToTimeInput(ev.startHour));
    setEvEndTime(hourFloatToTimeInput(endH));
    setEvTimeError(null);
    setEvCategory(ev.category);
    setEvRecurrence(ev.recurrence);
    setEvLocation(ev.location || '');
    setEvAllDay(ev.allDay);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;

    let startHour = 0;
    let durationHours = 24;
    if (!evAllDay) {
      const parsedStart = timeInputToHourFloat(evStartTime);
      const parsedEnd = timeInputToHourFloat(evEndTime);
      if (parsedStart === null || parsedEnd === null) {
        setEvTimeError('Enter valid start and end times.');
        return;
      }
      const startMins = Math.round(parsedStart * 60);
      const endMins = Math.round(parsedEnd * 60);
      if (endMins <= startMins) {
        setEvTimeError('End time must be after start time.');
        return;
      }
      startHour = startMins / 60;
      durationHours = (endMins - startMins) / 60;
    }

    setEvTimeError(null);
    await saveEvent(
      {
        title: evTitle.trim().slice(0, 160),
        description: evDesc.trim().slice(0, 600),
        date: evDate,
        startHour,
        durationHours,
        category: evCategory,
        color: EVENT_COLORS[evCategory] || '#789783',
        allDay: evAllDay,
        recurrence: evRecurrence,
        location: evLocation.trim().slice(0, 200),
      },
      editingEvent?.id
    );
    setEventModalOpen(false);
  };

  const handleDropEvent = async (targetDate: string, targetHour: number) => {
    if (!dragEventId) return;
    const ev = events.find((item) => item.id === dragEventId);
    setDragEventId(null);
    if (!ev) return;
    await saveEvent(
      {
        title: ev.title,
        description: ev.description,
        date: targetDate,
        startHour: targetHour,
        durationHours: ev.durationHours,
        category: ev.category,
        color: ev.color,
        allDay: ev.allDay,
        recurrence: ev.recurrence,
        location: ev.location,
        reminder: ev.reminder,
        notes: ev.notes,
      },
      ev.id
    );
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await saveTask({
      title: newTaskTitle.trim().slice(0, 160),
      date: newTaskDate,
      category: newTaskCat,
      priority: newTaskPriority,
      color: EVENT_COLORS[newTaskCat] || '#789783',
      completed: false,
      isTopThree: false,
    });
    setNewTaskTitle('');
  };

  const openEditTask = (t: Task) => {
    sfx.microTick(1.02);
    setEditingTask(t);
    setTkTitle(t.title);
    setTkDesc(t.description || '');
    setTkNotes(t.notes || '');
    setTkDate(t.date);
    setTkStartTime(t.startTime || '');
    setTkEndTime(t.endTime || '');
    setTkTimeError(null);
    setTkCategory(t.category || 'Personal');
    setTkPriority(t.priority || 'medium');
    setTkCompleted(Boolean(t.completed));
    setTkTopThree(Boolean(t.isTopThree));
    setTaskModalOpen(true);
  };

  const handleSaveTaskEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !tkTitle.trim()) return;

    if (tkStartTime && tkEndTime) {
      const s = timeInputToHourFloat(tkStartTime);
      const en = timeInputToHourFloat(tkEndTime);
      if (s !== null && en !== null && Math.round(en * 60) <= Math.round(s * 60)) {
        setTkTimeError('End time must be after start time.');
        return;
      }
    }

    setTkTimeError(null);
    await saveTask(
      {
        title: tkTitle.trim().slice(0, 160),
        description: tkDesc.trim().slice(0, 600),
        date: tkDate,
        startTime: tkStartTime.trim().slice(0, 10),
        endTime: tkEndTime.trim().slice(0, 10),
        category: tkCategory,
        priority: tkPriority,
        color: EVENT_COLORS[tkCategory] || editingTask.color || '#789783',
        completed: tkCompleted,
        isTopThree: tkTopThree,
        linkedGoalId: editingTask.linkedGoalId,
        notes: tkNotes.trim().slice(0, 600),
      },
      editingTask.id
    );
    setTaskModalOpen(false);
    setEditingTask(null);
  };

  const toggleTopThree = async (t: Task) => {
    await saveTask(
      {
        title: t.title,
        description: t.description,
        date: t.date,
        startTime: t.startTime,
        endTime: t.endTime,
        category: t.category,
        priority: t.priority,
        color: t.color,
        completed: t.completed,
        isTopThree: !t.isTopThree,
        linkedGoalId: t.linkedGoalId,
        notes: t.notes,
      },
      t.id
    );
  };

  const navigate = (dir: -1 | 1) => {
    sfx.microTick(dir === 1 ? 1.05 : 0.94);
    if (view === 'day') setCursorDate((d) => (dir === -1 ? subDays(d, 1) : addDays(d, 1)));
    else if (view === 'month') setCursorDate((d) => addMonths(d, dir));
    else setCursorDate((d) => addWeeks(d, dir));
  };

  const headerTitle =
    view === 'month'
      ? format(cursorDate, 'MMMM yyyy')
      : view === 'day'
      ? format(cursorDate, 'EEEE, d MMM')
      : `${format(weekDays[0], 'd MMM')} – ${format(weekDays[6], 'd MMM')}`;

  const eventsOnDate = (dk: string) =>
    filteredEvents.filter((e) => e.date === dk).sort((a, b) => a.startHour - b.startHour);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Toolbar */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
            {headerTitle}
          </h1>
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous period"
              className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink-muted hover:text-ink"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.microTick(1.02);
                setCursorDate(new Date());
              }}
              className="px-3 py-1.5 rounded-full bg-card border border-line text-xs font-medium text-ink hover:bg-sand"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next period"
              className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink-muted hover:text-ink"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-full bg-card border border-line px-3.5 py-2 text-xs font-medium text-ink focus:outline-none"
          >
            <option value="All">All categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 rounded-full bg-sand">
            {(['day', 'week', 'month', 'agenda'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  sfx.microTick(1.04);
                  setView(v);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                  view === v ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openCreateEvent(dateKey(cursorDate), 9)}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            Event
          </button>
        </div>
      </header>

      {/* Live Remaining Time Strip */}
      <RemainingTimeStrip weekStartsOn={weekStartsOn} />

      {/* Main Split: Calendar + Tasks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Calendar Panel */}
        <section className="xl:col-span-9 daybloom-card overflow-hidden">
          {view === 'week' && (
            <div className="overflow-x-auto">
              <div className="min-w-[780px]">
                {/* Day Headers */}
                <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-line bg-cream/60">
                  <div className="p-3 text-[11px] text-ink-muted flex items-end justify-center">
                    Time
                  </div>
                  {weekDays.map((d) => {
                    const isToday = isSameDay(d, new Date());
                    const dk = dateKey(d);
                    const count = eventsOnDate(dk).length;
                    return (
                      <div
                        key={dk}
                        className="p-3 text-center border-l border-line"
                      >
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                          {format(d, 'EEE')}
                        </p>
                        <p
                          className={`mt-1 inline-flex items-center justify-center w-8 h-8 rounded-full font-editorial text-lg tabular-nums ${
                            isToday ? 'bg-[#886B54] text-white' : 'text-ink'
                          }`}
                        >
                          {format(d, 'd')}
                        </p>
                        {count > 0 && (
                          <div className="mt-1 flex justify-center gap-0.5">
                            {Array.from({ length: Math.min(4, count) }).map((_, i) => (
                              <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#B67D62]/70" />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Time Grid */}
                <div className="grid grid-cols-[64px_repeat(7,1fr)] relative">
                  <div>
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="h-16 pr-2 pt-1 text-right text-[11px] text-ink-muted tabular-nums border-b border-line/60"
                      >
                        {formatHour(h, timeFmt)}
                      </div>
                    ))}
                  </div>
                  {weekDays.map((d) => {
                    const dk = dateKey(d);
                    const positionedEvs = layoutDayEvents(eventsOnDate(dk));
                    return (
                      <div key={dk} className="relative border-l border-line">
                        {HOURS.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => openCreateEvent(dk, h)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => void handleDropEvent(dk, h)}
                            aria-label={`Add event on ${dk} at ${formatHour(h, timeFmt)}`}
                            className="block w-full h-16 border-b border-line/60 hover:bg-soft-green/25 transition-colors text-left"
                          />
                        ))}
                        {positionedEvs.map(({ event: ev, topPx, heightPx, col, colCount }) => {
                          const widthPct = 100 / colCount;
                          const leftPct = col * widthPct;
                          const isCompact = heightPx < 36;
                          const isNarrow = colCount > 1;
                          const inset = isNarrow ? 2 : 4;
                          const timeRange = `${formatHour(ev.startHour, timeFmt)} – ${formatHour(
                            ev.startHour + ev.durationHours,
                            timeFmt
                          )}`;
                          return (
                            <div
                              key={ev.id}
                              draggable
                              title={`${ev.title} · ${timeRange} (${formatDuration(ev.durationHours)})`}
                              onDragStart={() => setDragEventId(ev.id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditEvent(ev);
                              }}
                              className={`absolute border border-white/15 text-white shadow-xs cursor-pointer hover:brightness-105 hover:z-10 transition-all overflow-hidden ${
                                isCompact
                                  ? 'rounded-lg px-1.5 py-0 flex items-center gap-1'
                                  : 'rounded-xl px-2.5 py-1.5'
                              }`}
                              style={{
                                top: `${topPx}px`,
                                height: `${heightPx}px`,
                                left: `calc(${leftPct}% + ${inset}px)`,
                                width: `calc(${widthPct}% - ${inset * 2}px)`,
                                backgroundColor: ev.color || '#789783',
                              }}
                            >
                              <p
                                className={`font-semibold truncate ${
                                  isCompact ? 'text-[11px] leading-none min-w-0' : 'text-xs leading-tight'
                                }`}
                              >
                                {ev.title}
                              </p>
                              {!(isNarrow && isCompact) && (
                                <p
                                  className={`text-[10px] opacity-85 tabular-nums truncate ${
                                    isCompact ? 'shrink-0 leading-none' : ''
                                  }`}
                                >
                                  {isCompact ? formatHour(ev.startHour, timeFmt) : timeRange}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === 'day' && (() => {
            const dk = dateKey(cursorDate);
            const dayEvs = eventsOnDate(dk);
            const allDayEvs = dayEvs.filter((e) => e.allDay);
            const positionedEvs = layoutDayEvents(dayEvs);
            return (
              <div className="p-4 sm:p-6 space-y-3">
                {allDayEvs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-line/60">
                    <span className="w-16 text-[11px] uppercase tracking-wider text-ink-muted shrink-0">
                      All day
                    </span>
                    <div className="flex flex-wrap gap-2 flex-1">
                      {allDayEvs.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditEvent(ev)}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:brightness-105 transition-all"
                          style={{ backgroundColor: ev.color || '#789783' }}
                        >
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-[64px_1fr] relative">
                  {/* Hour labels column */}
                  <div>
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="h-16 pr-3 pt-1 text-right text-xs text-ink-muted tabular-nums border-b border-line/60"
                      >
                        {formatHour(h, timeFmt)}
                      </div>
                    ))}
                  </div>

                  {/* Interactive slots + duration-spanning event overlay */}
                  <div className="relative border-l border-line">
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => openCreateEvent(dk, h)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => void handleDropEvent(dk, h)}
                        aria-label={`Add event on ${dk} at ${formatHour(h, timeFmt)}`}
                        className="group flex items-center justify-end w-full h-16 px-3 border-b border-line/60 hover:bg-soft-green/25 transition-colors text-left"
                      >
                        <span className="text-xs text-ink-muted opacity-0 group-hover:opacity-100 transition-opacity">
                          + Add
                        </span>
                      </button>
                    ))}

                    {positionedEvs.map(({ event: ev, topPx, heightPx, col, colCount }) => {
                      const widthPct = 100 / colCount;
                      const leftPct = col * widthPct;
                      const isCompact = heightPx < 38;
                      const showMeta = heightPx >= 46;
                      const inset = colCount > 1 ? 3 : 6;
                      const timeRange = `${formatHour(ev.startHour, timeFmt)} – ${formatHour(
                        ev.startHour + ev.durationHours,
                        timeFmt
                      )}`;
                      return (
                        <div
                          key={ev.id}
                          draggable
                          title={`${ev.title} · ${timeRange} (${formatDuration(ev.durationHours)})`}
                          onDragStart={() => setDragEventId(ev.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditEvent(ev);
                          }}
                          className={`absolute border border-white/15 text-white shadow-sm cursor-pointer hover:brightness-105 hover:z-10 transition-all overflow-hidden ${
                            isCompact
                              ? 'rounded-lg px-2.5 py-0 flex items-center gap-2'
                              : 'rounded-xl px-3.5 py-2 flex flex-col justify-start'
                          }`}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: `calc(${leftPct}% + ${inset}px)`,
                            width: `calc(${widthPct}% - ${inset * 2}px)`,
                            backgroundColor: ev.color || '#789783',
                          }}
                        >
                          <p
                            className={`font-semibold truncate ${
                              isCompact ? 'text-xs leading-none min-w-0' : 'text-sm leading-snug'
                            }`}
                          >
                            {ev.title}
                          </p>
                          <p
                            className={`opacity-90 tabular-nums truncate ${
                              isCompact ? 'text-[11px] leading-none shrink-0' : 'text-xs'
                            }`}
                          >
                            {timeRange}
                            {showMeta ? ` · ${formatDuration(ev.durationHours)} · ${ev.category}` : ''}
                          </p>
                          {ev.location && heightPx >= 72 && (
                            <p className="text-[11px] opacity-80 truncate mt-0.5 inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {ev.location}
                            </p>
                          )}
                          {ev.description && heightPx >= 98 && (
                            <p className="text-xs opacity-80 line-clamp-2 mt-1 leading-snug">
                              {ev.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {view === 'month' && (
            <div className="p-4 sm:p-5">
              <div className="grid grid-cols-7 text-center text-xs font-medium text-ink-muted pb-2">
                {Array.from({ length: 7 }, (_, i) =>
                  format(addDays(startOfWeek(new Date(), { weekStartsOn }), i), 'EEE')
                ).map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthDays.map((d) => {
                  const dk = dateKey(d);
                  const inMonth = isSameMonth(d, cursorDate);
                  const isToday = isSameDay(d, new Date());
                  const dayEvs = eventsOnDate(dk);
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => openCreateEvent(dk, 9)}
                      className={`min-h-[86px] rounded-xl p-2 text-left border transition-colors ${
                        inMonth ? 'bg-cream/60 border-line hover:bg-sand/60' : 'bg-transparent border-transparent opacity-45'
                      }`}
                    >
                      <span
                        className={`inline-flex w-6 h-6 items-center justify-center rounded-full text-xs tabular-nums ${
                          isToday ? 'bg-[#886B54] text-white font-semibold' : 'text-ink'
                        }`}
                      >
                        {format(d, 'd')}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {dayEvs.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditEvent(ev);
                            }}
                            className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-white truncate"
                            style={{ backgroundColor: ev.color }}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {dayEvs.length > 2 && (
                          <p className="text-[10px] text-ink-muted pl-1">
                            +{dayEvs.length - 2} more
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'agenda' && (
            <div className="p-6 space-y-3">
              {filteredEvents.length === 0 ? (
                <EmptyState
                  title="No events scheduled"
                  description="Plan your week by adding appointments, deep work blocks, or joyful outings."
                  actionLabel="Schedule event"
                  onAction={() => openCreateEvent(todayKey(), 10)}
                />
              ) : (
                [...filteredEvents]
                  .sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour)
                  .map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => openEditEvent(ev)}
                      className="w-full text-left flex items-center justify-between gap-4 p-4 rounded-2xl bg-sand/55 hover:bg-sand transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-3 h-10 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color }}
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate">{ev.title}</p>
                          <p className="text-xs text-ink-muted flex items-center gap-2 mt-0.5 tabular-nums flex-wrap">
                            <span>{format(parseISO(ev.date), 'EEE, MMM d')}</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatHour(ev.startHour, timeFmt)} –{' '}
                              {formatHour(ev.startHour + ev.durationHours, timeFmt)} ·{' '}
                              {formatDuration(ev.durationHours)}
                            </span>
                            {ev.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {ev.location}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-ink-muted shrink-0">{ev.category}</span>
                    </button>
                  ))
              )}
            </div>
          )}
        </section>

        {/* Right: Tasks Panel */}
        <aside className="xl:col-span-3 daybloom-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl text-ink">Tasks</h2>
            <button
              type="button"
              onClick={() => setShowCompletedTasks((v) => !v)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              {showCompletedTasks ? 'Hide done' : 'Show done'}
            </button>
          </div>

          <form onSubmit={(e) => void handleAddTask(e)} className="space-y-2.5">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a task..."
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newTaskCat}
                onChange={(e) => setNewTaskCat(e.target.value)}
                className={inputClass}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                className={inputClass}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                value={newTaskDate}
                onChange={(e) => setNewTaskDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
              <button type="submit" className="px-4 rounded-xl bg-[#789783] text-white text-sm font-medium hover:bg-[#5C7B67] shrink-0">
                Add
              </button>
            </div>
          </form>

          <div className="space-y-4 pt-2 border-t border-line max-h-[580px] overflow-y-auto pr-0.5">
            <OverdueTasksSection
              tasks={overdueTasks}
              defaultExpanded
              timeFormat={timeFmt}
              onMoveAllToToday={() =>
                rescheduleTasksToDate(
                  overdueTasks.map((t) => t.id),
                  todayStr
                )
              }
              onMoveOneToToday={(taskId) => rescheduleTasksToDate([taskId], todayStr)}
              onToggleTask={toggleTask}
              onToggleTopThree={toggleTopThree}
              onDeleteTask={deleteTask}
              onEditTask={openEditTask}
            />

            {/* Today */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Today
                </h3>
                <span className="text-[11px] text-ink-muted tabular-nums">
                  {todayDoneCount}/{todayTotalCount} done
                </span>
              </div>
              {todayTasks.length > 0 ? (
                <ul className="space-y-2">
                  {todayTasks.map((t) => (
                    <li
                      key={t.id}
                      className={`group flex items-start gap-2.5 p-3 rounded-xl border transition-colors ${
                        t.completed
                          ? 'bg-sand/40 border-transparent opacity-70'
                          : 'bg-cream/60 border-line hover:border-ink-muted/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTask(t.id)}
                        aria-label={t.completed ? 'Mark task incomplete' : 'Mark task complete'}
                        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                          t.completed
                            ? 'bg-[#789783] border-[#789783] text-white'
                            : 'border-ink-muted/40 hover:border-[#789783]'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </button>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openEditTask(t)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditTask(t);
                          }
                        }}
                        title="Click to edit task"
                        className="flex-1 min-w-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60"
                      >
                        <p
                          className={`text-sm leading-snug ${
                            t.completed ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
                          {t.startTime && (
                            <span className="inline-flex items-center gap-0.5 font-medium text-ink/80">
                              <Clock className="w-2.5 h-2.5" />
                              {formatTimeString(t.startTime, timeFmt)}
                              {t.endTime ? `–${formatTimeString(t.endTime, timeFmt)}` : ''}
                              {' ·'}
                            </span>
                          )}
                          <span>
                            {t.category} · {t.priority}
                          </span>
                        </p>
                        {t.description && (
                          <p className="text-[11px] text-ink-muted/85 mt-1 line-clamp-1">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void toggleTopThree(t)}
                          title="Pin to Top 3"
                          aria-label="Toggle Top 3 priority"
                          className={`w-6 h-6 rounded-full flex items-center justify-center ${
                            t.isTopThree ? 'text-[#C2945B]' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${t.isTopThree ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteTask(t.id)}
                          aria-label="Delete task"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:text-[#B25C4F]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted px-0.5 py-2">
                  Nothing scheduled for today.
                </p>
              )}
            </div>

            {/* Upcoming */}
            {upcomingTasks.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-line/60">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Upcoming
                  </h3>
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {upcomingTasks.length}
                  </span>
                </div>
                <ul className="space-y-2">
                  {upcomingTasks.map((t) => (
                    <li
                      key={t.id}
                      className={`group flex items-start gap-2.5 p-3 rounded-xl border transition-colors ${
                        t.completed
                          ? 'bg-sand/40 border-transparent opacity-70'
                          : 'bg-cream/60 border-line hover:border-ink-muted/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTask(t.id)}
                        aria-label={t.completed ? 'Mark task incomplete' : 'Mark task complete'}
                        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                          t.completed
                            ? 'bg-[#789783] border-[#789783] text-white'
                            : 'border-ink-muted/40 hover:border-[#789783]'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </button>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openEditTask(t)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditTask(t);
                          }
                        }}
                        title="Click to edit task"
                        className="flex-1 min-w-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60"
                      >
                        <p
                          className={`text-sm leading-snug ${
                            t.completed ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
                          {t.startTime && (
                            <span className="inline-flex items-center gap-0.5 font-medium text-ink/80">
                              <Clock className="w-2.5 h-2.5" />
                              {formatTimeString(t.startTime, timeFmt)}
                              {t.endTime ? `–${formatTimeString(t.endTime, timeFmt)}` : ''}
                              {' ·'}
                            </span>
                          )}
                          <span>
                            {t.category} · {t.priority} · {t.date}
                          </span>
                        </p>
                        {t.description && (
                          <p className="text-[11px] text-ink-muted/85 mt-1 line-clamp-1">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void toggleTopThree(t)}
                          title="Pin to Top 3"
                          aria-label="Toggle Top 3 priority"
                          className={`w-6 h-6 rounded-full flex items-center justify-center ${
                            t.isTopThree ? 'text-[#C2945B]' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${t.isTopThree ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteTask(t.id)}
                          aria-label="Delete task"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:text-[#B25C4F]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Earlier completed */}
            {earlierCompletedTasks.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-line/60">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Earlier completed
                  </h3>
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {earlierCompletedTasks.length}
                  </span>
                </div>
                <ul className="space-y-2">
                  {earlierCompletedTasks.map((t) => (
                    <li
                      key={t.id}
                      className="group flex items-start gap-2.5 p-3 rounded-xl border bg-sand/40 border-transparent opacity-70 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTask(t.id)}
                        aria-label="Mark task incomplete"
                        className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 bg-[#789783] border-[#789783] text-white transition-colors"
                      >
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </button>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openEditTask(t)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditTask(t);
                          }
                        }}
                        title="Click to edit task"
                        className="flex-1 min-w-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60"
                      >
                        <p className="text-sm leading-snug line-through text-ink-muted">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                          {t.startTime ? `${formatTimeString(t.startTime, timeFmt)} · ` : ''}
                          {t.category} · {t.priority} · {t.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void deleteTask(t.id)}
                          aria-label="Delete task"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:text-[#B25C4F]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {overdueTasks.length === 0 &&
              todayTasks.length === 0 &&
              upcomingTasks.length === 0 &&
              earlierCompletedTasks.length === 0 && (
                <p className="text-sm text-ink-muted text-center py-6">
                  No tasks matching this view.
                </p>
              )}
          </div>
        </aside>
      </div>

      {/* Create/Edit Event Modal */}
      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingEvent ? 'Edit event' : 'Schedule event'}
      >
        <form onSubmit={(e) => void handleSaveEvent(e)} className="space-y-4">
          <div>
            <label className={labelClass}>Event title</label>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="e.g. Deep work block"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value)}
                className={inputClass}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="ev-start-time" className={labelClass}>Start time</label>
                <input
                  id="ev-start-time"
                  type="time"
                  step={60}
                  disabled={evAllDay}
                  required={!evAllDay}
                  value={evStartTime}
                  onChange={(e) => {
                    setEvStartTime(e.target.value);
                    if (evTimeError) setEvTimeError(null);
                  }}
                  className={`${inputClass} tabular-nums disabled:opacity-50`}
                />
              </div>
              <div>
                <label htmlFor="ev-end-time" className={labelClass}>End time</label>
                <input
                  id="ev-end-time"
                  type="time"
                  step={60}
                  disabled={evAllDay}
                  required={!evAllDay}
                  value={evEndTime}
                  onChange={(e) => {
                    setEvEndTime(e.target.value);
                    if (evTimeError) setEvTimeError(null);
                  }}
                  className={`${inputClass} tabular-nums disabled:opacity-50`}
                />
              </div>
              <div>
                <label htmlFor="ev-repeat" className={labelClass}>Repeat</label>
                <select
                  id="ev-repeat"
                  value={evRecurrence}
                  onChange={(e) =>
                    setEvRecurrence(e.target.value as 'none' | 'daily' | 'weekly' | 'monthly')
                  }
                  className={inputClass}
                >
                  <option value="none">None</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
            {evTimeError ? (
              <p className="text-[11px] font-medium text-[#B25C4F] dark:text-[#F0AEA2]">
                {evTimeError}
              </p>
            ) : !evAllDay ? (
              (() => {
                const s = timeInputToHourFloat(evStartTime);
                const en = timeInputToHourFloat(evEndTime);
                if (s !== null && en !== null && Math.round(en * 60) > Math.round(s * 60)) {
                  return (
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      Duration: {formatDuration((Math.round(en * 60) - Math.round(s * 60)) / 60)}
                    </p>
                  );
                }
                return null;
              })()
            ) : null}
          </div>

          <div>
            <label className={labelClass}>Location (optional)</label>
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Home studio, café..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Notes (optional)</label>
            <textarea
              rows={2}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingEvent ? (
              <button
                type="button"
                onClick={() => {
                  setEventModalOpen(false);
                  setDeletingEvent(editingEvent);
                }}
                className="text-sm text-[#B25C4F] hover:underline"
              >
                Delete event
              </button>
            ) : (
              <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={evAllDay}
                  onChange={(e) => setEvAllDay(e.target.checked)}
                  className="accent-[#789783]"
                />
                All-day event
              </label>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="px-4 py-2 text-sm text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button type="submit" className={primaryBtnClass}>
                Save event
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        title="Delete event?"
        message={`Remove "${deletingEvent?.title}" from your calendar?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingEvent) await deleteEvent(deletingEvent.id);
        }}
      />

      {/* Edit Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        title="Edit task"
      >
        <form onSubmit={(e) => void handleSaveTaskEdit(e)} className="space-y-4">
          <div>
            <label htmlFor="tk-title" className={labelClass}>Task title</label>
            <input
              id="tk-title"
              type="text"
              required
              maxLength={160}
              value={tkTitle}
              onChange={(e) => setTkTitle(e.target.value)}
              placeholder="e.g. Finish design review"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="tk-date" className={labelClass}>Date</label>
              <input
                id="tk-date"
                type="date"
                required
                value={tkDate}
                onChange={(e) => setTkDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tk-category" className={labelClass}>Category</label>
              <select
                id="tk-category"
                value={tkCategory}
                onChange={(e) => setTkCategory(e.target.value)}
                className={inputClass}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="tk-priority" className={labelClass}>Priority</label>
              <select
                id="tk-priority"
                value={tkPriority}
                onChange={(e) => setTkPriority(e.target.value as 'low' | 'medium' | 'high')}
                className={inputClass}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tk-start-time" className={labelClass}>Start time (optional)</label>
                <input
                  id="tk-start-time"
                  type="time"
                  step={60}
                  value={tkStartTime}
                  onChange={(e) => {
                    setTkStartTime(e.target.value);
                    if (tkTimeError) setTkTimeError(null);
                  }}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="tk-end-time" className={labelClass}>End time (optional)</label>
                <input
                  id="tk-end-time"
                  type="time"
                  step={60}
                  value={tkEndTime}
                  onChange={(e) => {
                    setTkEndTime(e.target.value);
                    if (tkTimeError) setTkTimeError(null);
                  }}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
            {tkTimeError && (
              <p className="text-[11px] font-medium text-[#B25C4F] dark:text-[#F0AEA2]">
                {tkTimeError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tk-desc" className={labelClass}>Details (optional)</label>
            <textarea
              id="tk-desc"
              rows={2}
              maxLength={600}
              value={tkDesc}
              onChange={(e) => setTkDesc(e.target.value)}
              placeholder="Add context or next steps..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="tk-notes" className={labelClass}>Notes (optional)</label>
            <textarea
              id="tk-notes"
              rows={2}
              maxLength={600}
              value={tkNotes}
              onChange={(e) => setTkNotes(e.target.value)}
              placeholder="Links, reminders, or extra notes..."
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={tkTopThree}
                onChange={(e) => setTkTopThree(e.target.checked)}
                className="accent-[#C2945B]"
              />
              Pin to Top 3
            </label>
            <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={tkCompleted}
                onChange={(e) => setTkCompleted(e.target.checked)}
                className="accent-[#789783]"
              />
              Completed
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-line/70">
            {editingTask ? (
              <button
                type="button"
                onClick={() => {
                  setTaskModalOpen(false);
                  setDeletingTask(editingTask);
                }}
                className="text-sm text-[#B25C4F] hover:underline"
              >
                Delete task
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTaskModalOpen(false);
                  setEditingTask(null);
                }}
                className="px-4 py-2 text-sm text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button type="submit" className={primaryBtnClass}>
                Save task
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        title="Delete task?"
        message={`Remove "${deletingTask?.title}" from your planner?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingTask) {
            await deleteTask(deletingTask.id);
            setEditingTask(null);
          }
        }}
      />
    </div>
  );
}

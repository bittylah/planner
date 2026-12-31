'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarArrowUp, Check, ChevronDown, Clock, Star, Trash2 } from 'lucide-react';
import { formatOverdueLabel, formatTimeString } from '@/lib/format';
import type { Task } from '@/lib/types';

interface OverdueTasksSectionProps {
  tasks: Task[];
  defaultExpanded?: boolean;
  compact?: boolean;
  timeFormat?: '12h' | '24h';
  onMoveAllToToday: () => Promise<void>;
  onMoveOneToToday: (taskId: string) => Promise<void>;
  onToggleTask: (taskId: string) => Promise<void>;
  onToggleTopThree?: (task: Task) => Promise<void>;
  onDeleteTask?: (taskId: string) => Promise<void>;
  onEditTask?: (task: Task) => void;
}

export function OverdueTasksSection({
  tasks,
  defaultExpanded = true,
  compact = false,
  timeFormat = '12h',
  onMoveAllToToday,
  onMoveOneToToday,
  onToggleTask,
  onToggleTopThree,
  onDeleteTask,
  onEditTask,
}: OverdueTasksSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [movingAll, setMovingAll] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);

  const handleMoveAll = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (movingAll || tasks.length === 0) return;
    setMovingAll(true);
    try {
      await onMoveAllToToday();
    } finally {
      setMovingAll(false);
    }
  };

  const handleMoveOne = async (taskId: string) => {
    if (movingAll || movingId === taskId) return;
    setMovingId(taskId);
    try {
      await onMoveOneToToday(taskId);
    } finally {
      setMovingId((cur) => (cur === taskId ? null : cur));
    }
  };

  return (
    <AnimatePresence initial={false}>
      {tasks.length > 0 && (
        <motion.div
          key="overdue-tasks-group"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={`overflow-hidden ${compact ? 'mb-3' : ''}`}
        >
          <div className="rounded-2xl border border-[#E6CBC4] bg-[#FBF1EE]/90 dark:border-[#634039] dark:bg-[#382926]/85 p-2.5 sm:p-3">
            {/* Collapsible Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="flex items-center gap-1.5 text-left min-w-0 group focus:outline-none"
              >
                <ChevronDown
                  className={`w-4 h-4 text-[#9E4E42] dark:text-[#E9AEA4] shrink-0 transition-transform duration-200 ${
                    expanded ? 'rotate-0' : '-rotate-90'
                  }`}
                />
                <Clock className="w-3.5 h-3.5 text-[#B25C4F] dark:text-[#E59C90] shrink-0" />
                <span className="text-xs font-semibold tracking-wide text-[#7C372D] dark:text-[#F4D0CA] whitespace-nowrap">
                  Late tasks
                </span>
                <span
                  className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full bg-[#B25C4F] text-white text-[11px] font-semibold tabular-nums leading-none shrink-0"
                  aria-label={`${tasks.length} overdue ${tasks.length === 1 ? 'task' : 'tasks'}`}
                >
                  {tasks.length}
                </span>
              </button>

              <button
                type="button"
                disabled={movingAll}
                onClick={(e) => void handleMoveAll(e)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 text-[#8F3F33] border border-[#E2BFB7] hover:bg-[#B25C4F] hover:text-white hover:border-[#B25C4F] dark:bg-[#4A322E] dark:text-[#F6D3CD] dark:border-[#784E46] dark:hover:bg-[#B25C4F] dark:hover:text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
              >
                <CalendarArrowUp className="w-3 h-3 shrink-0" />
                <span>{movingAll ? 'Moving...' : 'Move all to today'}</span>
              </button>
            </div>

            {/* Expandable List */}
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.ul
                  key="overdue-list"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden mt-2 pt-2 border-t border-[#E6CBC4]/70 dark:border-[#634039]/80 space-y-1.5"
                >
                  <AnimatePresence initial={false}>
                    {tasks.map((t) => {
                      const isMovingThis = movingAll || movingId === t.id;
                      return (
                        <motion.li
                          key={t.id}
                          layout
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 12, height: 0, marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
                          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                          className="group flex items-start gap-2 p-2.5 rounded-xl bg-white/85 dark:bg-[#2C211F]/90 border border-[#ECD6D0] dark:border-[#563833] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => void onToggleTask(t.id)}
                            aria-label={`Mark "${t.title}" complete`}
                            className="mt-0.5 w-4.5 h-4.5 rounded-full flex items-center justify-center border border-[#C98E84] dark:border-[#9E675E] hover:border-[#789783] hover:bg-[#789783]/10 shrink-0 transition-colors"
                          >
                            {t.completed && <Check className="w-3 h-3 stroke-[2.5] text-[#789783]" />}
                          </button>

                          <div
                            className={`flex-1 min-w-0 ${onEditTask ? 'cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60' : ''}`}
                            role={onEditTask ? 'button' : undefined}
                            tabIndex={onEditTask ? 0 : undefined}
                            onClick={onEditTask ? () => onEditTask(t) : undefined}
                            onKeyDown={
                              onEditTask
                                ? (e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onEditTask(t);
                                    }
                                  }
                                : undefined
                            }
                            title={onEditTask ? 'Click to edit task' : undefined}
                          >
                            <p className={`${compact ? 'text-xs' : 'text-sm'} font-medium text-ink leading-snug truncate`}>
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[#A24E41] dark:text-[#E8A59A] mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium">{formatOverdueLabel(t.date)}</span>
                              {t.startTime && (
                                <span className="text-ink-muted">
                                  · {formatTimeString(t.startTime, timeFormat)}
                                  {t.endTime ? `–${formatTimeString(t.endTime, timeFormat)}` : ''}
                                </span>
                              )}
                              {!compact && (
                                <span className="text-ink-muted">
                                  · {t.category} · {t.priority}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isMovingThis}
                              onClick={() => void handleMoveOne(t.id)}
                              title="Move to today"
                              aria-label={`Move "${t.title}" to today`}
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F5E4DF] text-[#8F3F33] hover:bg-[#789783] hover:text-white dark:bg-[#49322E] dark:text-[#F4CDC6] dark:hover:bg-[#789783] dark:hover:text-white transition-colors disabled:opacity-50"
                            >
                              {movingId === t.id ? '...' : 'Today'}
                            </button>

                            {onToggleTopThree && (
                              <button
                                type="button"
                                onClick={() => void onToggleTopThree(t)}
                                title="Pin to Top 3"
                                aria-label="Toggle Top 3 priority"
                                className={`w-6 h-6 rounded-full flex items-center justify-center opacity-70 group-hover:opacity-100 transition-opacity ${
                                  t.isTopThree ? 'text-[#C2945B] opacity-100' : 'text-ink-muted hover:text-ink'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${t.isTopThree ? 'fill-current' : ''}`} />
                              </button>
                            )}

                            {onDeleteTask && (
                              <button
                                type="button"
                                onClick={() => void onDeleteTask(t.id)}
                                aria-label="Delete task"
                                className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:text-[#B25C4F] opacity-70 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

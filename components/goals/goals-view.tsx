'use client';

import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, Minus, Check, Edit3, Trash2, Link2 } from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  Modal,
  ConfirmDialog,
  EmptyState,
  ProgressRing,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { formatMoney, safeId } from '@/lib/format';
import { GOAL_CATEGORIES, type Goal, type GoalMilestone } from '@/lib/types';

const GOAL_COLORS = ['#9587B8', '#6E9A7B', '#B87A6D', '#C2945B', '#6287A8', '#7D9E8E'];

export function GoalsView() {
  const { account, goals, habits, saveGoal, deleteGoal, notify } = useDaybloom();
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'archived' | 'all'>('active');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  // Form state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<string>('Health');
  const [color, setColor] = useState('#6E9A7B');
  const [targetDate, setTargetDate] = useState('');
  const [targetValue, setTargetValue] = useState('10');
  const [currentValue, setCurrentValue] = useState('0');
  const [unit, setUnit] = useState('sessions');
  const [linkedHabitId, setLinkedHabitId] = useState('');
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>('active');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () => goals.filter((g) => statusFilter === 'all' || g.status === statusFilter),
    [goals, statusFilter]
  );

  const activeCount = goals.filter((g) => g.status === 'active').length;
  const completedCount = goals.filter((g) => g.status === 'completed').length;

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSubtitle('');
    setCategory('Health');
    setColor(GOAL_COLORS[1]);
    setTargetDate('');
    setTargetValue('10');
    setCurrentValue('0');
    setUnit('sessions');
    setLinkedHabitId('');
    setStatus('active');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setSubtitle(g.subtitle || '');
    setCategory(g.category);
    setColor(g.color);
    setTargetDate(g.targetDate || '');
    setTargetValue(String(g.targetValue));
    setCurrentValue(String(g.currentValue));
    setUnit(g.unit || '');
    setLinkedHabitId(g.linkedHabitId || '');
    setStatus(g.status);
    setNotes(g.notes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tVal = Math.max(1, Number(targetValue) || 1);
    const cVal = Math.max(0, Number(currentValue) || 0);
    await saveGoal(
      {
        title: title.trim().slice(0, 160),
        subtitle: subtitle.trim().slice(0, 200),
        category,
        color,
        targetDate: targetDate || undefined,
        startValue: editing?.startValue ?? 0,
        targetValue: tVal,
        currentValue: cVal,
        unit: unit.trim().slice(0, 40),
        linkedHabitId: linkedHabitId || undefined,
        status: cVal >= tVal && status === 'active' ? 'completed' : status,
        notes: notes.trim().slice(0, 800),
        milestones: editing?.milestones ?? [],
      },
      editing?.id
    );
    setModalOpen(false);
  };

  const stepProgress = async (g: Goal, dir: -1 | 1) => {
    const step = g.unit === 'currency' ? 100 : g.targetValue >= 50 ? 1 : 1;
    const nextVal = Math.max(0, Math.min(g.targetValue * 2, g.currentValue + dir * step));
    const nextStatus = nextVal >= g.targetValue ? 'completed' : g.status === 'completed' ? 'active' : g.status;
    if (nextVal >= g.targetValue && g.currentValue < g.targetValue) {
      notify(`Goal achieved: ${g.title}!`);
    }
    await saveGoal(
      {
        title: g.title,
        subtitle: g.subtitle,
        description: g.description,
        category: g.category,
        color: g.color,
        targetDate: g.targetDate,
        startValue: g.startValue,
        targetValue: g.targetValue,
        currentValue: nextVal,
        unit: g.unit,
        linkedHabitId: g.linkedHabitId,
        status: nextStatus,
        notes: g.notes,
        milestones: g.milestones,
      },
      g.id
    );
  };

  const toggleMilestone = async (g: Goal, msId: string) => {
    const next: GoalMilestone[] = g.milestones.map((m) =>
      m.id === msId ? { ...m, completed: !m.completed } : m
    );
    await saveGoal(
      {
        title: g.title,
        subtitle: g.subtitle,
        description: g.description,
        category: g.category,
        color: g.color,
        targetDate: g.targetDate,
        startValue: g.startValue,
        targetValue: g.targetValue,
        currentValue: g.currentValue,
        unit: g.unit,
        linkedHabitId: g.linkedHabitId,
        status: g.status,
        notes: g.notes,
        milestones: next,
      },
      g.id
    );
  };

  const addMilestone = async (g: Goal) => {
    const text = (milestoneInputs[g.id] || '').trim();
    if (!text) return;
    if (g.milestones.length >= 30) {
      notify('Maximum 30 milestones per goal.', 'info');
      return;
    }
    const next: GoalMilestone[] = [
      ...g.milestones,
      { id: safeId('ms'), title: text.slice(0, 120), completed: false },
    ];
    setMilestoneInputs((prev) => ({ ...prev, [g.id]: '' }));
    await saveGoal(
      {
        title: g.title,
        subtitle: g.subtitle,
        description: g.description,
        category: g.category,
        color: g.color,
        targetDate: g.targetDate,
        startValue: g.startValue,
        targetValue: g.targetValue,
        currentValue: g.currentValue,
        unit: g.unit,
        linkedHabitId: g.linkedHabitId,
        status: g.status,
        notes: g.notes,
        milestones: next,
      },
      g.id
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl sm:text-[2.75rem] text-ink tracking-tight leading-tight">
            Where you’re headed
          </h1>
          <p className="text-sm text-ink-muted mt-1.5 tabular-nums">
            {activeCount} active · {completedCount} achieved
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-full bg-sand">
            {(['active', 'completed', 'archived', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                  statusFilter === st ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button type="button" onClick={openCreate} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Goal
          </button>
        </div>
      </header>

      {filtered.length === 0 ? (
        <EmptyState
          title="No goals in this view"
          description="Set a meaningful milestone for your health, learning, creativity, or savings."
          actionLabel="Create a goal"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((g) => {
            const pct = g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0;
            const linkedHabit = g.linkedHabitId
              ? habits.find((h) => h.id === g.linkedHabitId)
              : null;
            const valLabel =
              g.unit === 'currency'
                ? `${formatMoney(g.currentValue, account?.currency)} of ${formatMoney(g.targetValue, account?.currency)}`
                : `${g.currentValue} ${g.unit || ''} of ${g.targetValue} ${g.unit || ''}`.trim();

            return (
              <article key={g.id} className="daybloom-card p-6 sm:p-7 flex flex-col gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted mb-1">
                      {g.category}
                      {g.targetDate && (
                        <>
                          <span className="mx-1.5">·</span>
                          by {format(parseISO(g.targetDate), 'MMM yyyy')}
                        </>
                      )}
                    </p>
                    <h2 className="font-editorial text-2xl text-ink leading-snug">{g.title}</h2>
                    {g.subtitle && (
                      <p className="text-sm text-ink-muted italic mt-1">“{g.subtitle}”</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <ProgressRing value={pct} color={g.color} size={64} stroke={6} />
                  </div>
                </div>

                {/* Progress Bar + Steppers */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-ink tabular-nums">{valLabel}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void stepProgress(g, -1)}
                        aria-label={`Decrease progress on ${g.title}`}
                        className="w-8 h-8 rounded-full bg-sand hover:opacity-80 flex items-center justify-center text-ink"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void stepProgress(g, 1)}
                        aria-label={`Increase progress on ${g.title}`}
                        className="w-8 h-8 rounded-full bg-sand hover:opacity-80 flex items-center justify-center text-ink"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full bg-sand overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: g.color }}
                    />
                  </div>
                  {linkedHabit && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <Link2 className="w-3.5 h-3.5" />
                      Counting <span className="font-medium text-ink">{linkedHabit.name}</span> automatically
                    </p>
                  )}
                </div>

                {/* Milestones */}
                <div className="space-y-2 pt-3 border-t border-line">
                  {g.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void toggleMilestone(g, m.id)}
                      className="w-full flex items-center gap-2.5 text-left py-1 group"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          m.completed
                            ? 'text-white border-transparent'
                            : 'border-ink-muted/40 group-hover:border-ink'
                        }`}
                        style={m.completed ? { backgroundColor: g.color } : undefined}
                      >
                        {m.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <span className={`text-sm ${m.completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {m.title}
                      </span>
                    </button>
                  ))}

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={milestoneInputs[g.id] || ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void addMilestone(g);
                        }
                      }}
                      placeholder="+ Add a milestone"
                      className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none py-1"
                    />
                    {(milestoneInputs[g.id] || '').trim() && (
                      <button
                        type="button"
                        onClick={() => void addMilestone(g)}
                        className="text-xs font-medium text-[#5C7B67] hover:underline"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-end gap-1 pt-2 border-t border-line">
                  <button
                    type="button"
                    onClick={() => openEdit(g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-ink-muted hover:bg-sand hover:text-ink"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Goal Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit goal' : 'New goal'}
        description="Define a clear milestone and optionally connect it to a daily habit."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className={labelClass}>Goal title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Meditate 100 times"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Personal motto (optional)</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="A quieter head, one breath at a time."
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Target date</label>
              <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Current</label>
              <input type="number" min="0" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Target</label>
              <input type="number" min="1" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Unit</label>
              <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="books, sessions, currency" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Link habit (optional)</label>
              <select value={linkedHabitId} onChange={(e) => setLinkedHabitId(e.target.value)} className={inputClass}>
                <option value="">None</option>
                {habits.filter((h) => !h.archived).map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'completed' | 'archived')} className={inputClass}>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Accent color</label>
            <div className="flex gap-2">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 ${color === c ? 'border-ink scale-105' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-ink-muted hover:text-ink">
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              {editing ? 'Save goal' : 'Create goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete goal?"
        message={`Remove "${deleting?.title}" and its milestones?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteGoal(deleting.id);
        }}
      />
    </div>
  );
}

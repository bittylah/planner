'use client';

import React, { useState } from 'react';
import { Modal, inputClass, labelClass, primaryBtnClass } from '@/components/ui/primitives';
import { HABIT_PALETTE, type Habit, type HabitIconKey } from '@/lib/types';
import { todayKey } from '@/lib/format';
import { HabitPlantIllustration } from '@/components/illustrations/botanical-icons';

const ICON_OPTIONS: { key: HabitIconKey; label: string }[] = [
  { key: 'water', label: 'Water' },
  { key: 'workout', label: 'Workout' },
  { key: 'sleep', label: 'Sleep' },
  { key: 'meditation', label: 'Calm' },
  { key: 'book', label: 'Read' },
  { key: 'focus', label: 'Focus' },
  { key: 'skincare-am', label: 'Morning' },
  { key: 'skincare-pm', label: 'Evening' },
  { key: 'wallet', label: 'Finance' },
  { key: 'phone', label: 'Connect' },
  { key: 'steps', label: 'Steps' },
  { key: 'journal', label: 'Journal' },
];

function HabitFormBody({
  habit,
  onClose,
  onSave,
}: {
  habit?: Habit | null;
  onClose: () => void;
  onSave: (data: Omit<Habit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
}) {
  const [name, setName] = useState(habit?.name || '');
  const [description, setDescription] = useState(habit?.description || '');
  const [category, setCategory] = useState(habit?.category || 'Health');
  const [icon, setIcon] = useState<HabitIconKey>(habit?.icon || 'meditation');
  const [color, setColor] = useState<string>(habit?.color || HABIT_PALETTE[3].bg);
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'custom'>(habit?.frequency || 'daily');
  const [targetType, setTargetType] = useState<'boolean' | 'numeric'>(habit?.targetType || 'boolean');
  const [targetValue, setTargetValue] = useState(String(habit?.targetValue ?? 1));
  const [unit, setUnit] = useState(habit?.unit || '');
  const [reminderTime, setReminderTime] = useState(habit?.reminderTime || '');
  const [xpValue, setXpValue] = useState(String(habit?.xpValue ?? 15));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim().slice(0, 100),
          description: description.trim().slice(0, 300),
          category: category.trim().slice(0, 40),
          icon,
          color,
          frequency,
          targetType,
          targetValue: targetType === 'boolean' ? 1 : Math.max(1, Number(targetValue) || 1),
          unit: unit.trim().slice(0, 30),
          reminderTime: reminderTime.trim().slice(0, 10),
          startDate: habit?.startDate || todayKey(),
          archived: habit?.archived ?? false,
          sortOrder: habit?.sortOrder ?? 50,
          xpValue: Math.max(0, Math.min(500, Number(xpValue) || 15)),
        },
        habit?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Habit name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Evening stretch"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
            {['Health', 'Mind', 'Fitness', 'Growth', 'Work', 'Self-care', 'Finance', 'Relationships'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelClass}>Short note (optional)</label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Why this matters to you"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Frequency</label>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly' | 'custom')} className={inputClass}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Tracking type</label>
          <select value={targetType} onChange={(e) => setTargetType(e.target.value as 'boolean' | 'numeric')} className={inputClass}>
            <option value="boolean">Check off</option>
            <option value="numeric">Numeric target</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>XP reward</label>
          <input type="number" min="0" max="500" value={xpValue} onChange={(e) => setXpValue(e.target.value)} className={`${inputClass} tabular-nums`} />
        </div>
      </div>

      {targetType === 'numeric' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Target amount</label>
            <input type="number" min="1" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Unit</label>
            <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="glasses, m, pages, steps" className={inputClass} />
          </div>
        </div>
      )}

      <div>
        <label className={labelClass}>Reminder time (optional)</label>
        <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className={inputClass} />
      </div>

      <div>
        <label className={labelClass}>Card pastel color</label>
        <div className="flex flex-wrap gap-2">
          {HABIT_PALETTE.map((swatch) => (
            <button
              key={swatch.bg}
              type="button"
              onClick={() => setColor(swatch.bg)}
              title={swatch.name}
              aria-label={swatch.name}
              className={`w-9 h-9 rounded-xl border-2 transition-transform ${
                color === swatch.bg ? 'border-ink scale-105' : 'border-black/5 hover:scale-105'
              }`}
              style={{ backgroundColor: swatch.bg }}
            />
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Botanical illustration</label>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {ICON_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setIcon(opt.key)}
              className={`flex flex-col items-center p-2 rounded-xl border transition-colors ${
                icon === opt.key ? 'border-[#789783] bg-soft-green/40' : 'border-line hover:bg-sand'
              }`}
            >
              <HabitPlantIllustration icon={opt.key} completed={icon === opt.key} className="w-8 h-9" />
              <span className="text-[11px] text-ink-muted mt-1">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-ink-muted hover:text-ink">
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryBtnClass}>
          {saving ? 'Saving...' : habit ? 'Save changes' : 'Plant habit'}
        </button>
      </div>
    </form>
  );
}

export function HabitFormModal({
  open,
  onClose,
  habit,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  habit?: Habit | null;
  onSave: (data: Omit<Habit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? 'Edit habit' : 'Plant a new habit'}
      description="Choose a gentle daily ritual, target, and botanical card identity."
      maxWidth="max-w-xl"
    >
      {open && <HabitFormBody key={habit?.id || 'new'} habit={habit} onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

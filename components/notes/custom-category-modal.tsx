'use client';

import React, { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import {
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { sfx } from '@/lib/sound-engine';
import {
  NOTE_CATEGORIES,
  NOTE_COLOR_MAP,
  NOTE_COLOR_PALETTE,
  type CustomNoteCategory,
  type NoteColorKey,
} from '@/lib/types';

interface CustomCategoryFormProps {
  editing?: CustomNoteCategory | null;
  existingCategories: CustomNoteCategory[];
  affectedNoteCount: number;
  onClose: () => void;
  onSave: (payload: { name: string; colorKey: NoteColorKey }, id?: string) => Promise<void>;
  onRequestDelete?: (category: CustomNoteCategory) => void;
}

function CustomCategoryFormInner({
  editing,
  existingCategories,
  affectedNoteCount,
  onClose,
  onSave,
  onRequestDelete,
}: CustomCategoryFormProps) {
  const [name, setName] = useState(editing?.name || '');
  const [colorKey, setColorKey] = useState<NoteColorKey>(editing?.colorKey || 'teal');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeMeta = NOTE_COLOR_MAP[colorKey] || NOTE_COLOR_MAP.teal;
  const trimmedName = name.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedName) {
      setError('Enter a category name.');
      return;
    }
    if (trimmedName.length > 40) {
      setError('Keep the name under 40 characters.');
      return;
    }
    const lower = trimmedName.toLowerCase();
    if (lower === 'all') {
      setError('"All" is reserved for viewing every note.');
      return;
    }
    const builtInConflict = NOTE_CATEGORIES.some((c) => c.toLowerCase() === lower);
    if (builtInConflict) {
      setError(`"${trimmedName}" already exists as a built-in category.`);
      return;
    }
    const customConflict = existingCategories.some(
      (c) => c.id !== editing?.id && c.name.toLowerCase() === lower
    );
    if (customConflict) {
      setError(`"${trimmedName}" already exists.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({ name: trimmedName, colorKey }, editing?.id);
      sfx.taskAdd();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save category.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Live Preview Pill */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line/80 bg-cream/60 px-4 py-3">
        <span className="text-xs text-ink-muted">Preview</span>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-black/10 dark:border-white/15 ${activeMeta.bgClass} ${activeMeta.textClass}`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: activeMeta.dotColor }}
          />
          {trimmedName || 'Category name'}
        </span>
      </div>

      {/* Name Field */}
      <div>
        <label htmlFor="custom-note-category-name" className={labelClass}>
          Name
        </label>
        <input
          id="custom-note-category-name"
          type="text"
          value={name}
          maxLength={40}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Travel, Recipes, Poetry..."
          className={inputClass}
        />
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
          {error ? (
            <span className="text-[#B25C4F] dark:text-[#F0AEA2] font-medium">
              {error}
            </span>
          ) : (
            <span className="text-ink-muted">Appears across Notes filters and editor</span>
          )}
          <span className="text-ink-muted tabular-nums shrink-0">{name.length}/40</span>
        </div>
      </div>

      {/* Color Palette */}
      <div>
        <span className={labelClass}>Dot color</span>
        <div className="grid grid-cols-4 gap-2">
          {NOTE_COLOR_PALETTE.map((swatch) => {
            const selected = swatch.key === colorKey;
            return (
              <button
                key={swatch.key}
                type="button"
                onClick={() => {
                  sfx.microTick(1.04);
                  setColorKey(swatch.key);
                }}
                aria-pressed={selected}
                aria-label={swatch.label}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all active:scale-[0.97] ${
                  selected
                    ? `${swatch.bgClass} ${swatch.textClass} border-black/15 dark:border-white/25 ring-2 ring-offset-1 ring-offset-card ring-[#789783]/60`
                    : 'bg-card border-line text-ink-muted hover:bg-sand hover:text-ink'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center shadow-inner"
                  style={{ backgroundColor: swatch.dotColor }}
                >
                  {selected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                </span>
                <span className="text-xs font-medium truncate">{swatch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-2 border-t border-line/70 flex items-center justify-between gap-3">
        {editing && onRequestDelete ? (
          <button
            type="button"
            onClick={() => {
              sfx.microTick(0.84);
              onRequestDelete(editing);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B25C4F] hover:text-[#8E3F34] dark:text-[#F0AEA2] dark:hover:text-[#F7CEC6] px-2.5 py-2 rounded-full hover:bg-[#F8E7E4] dark:hover:bg-[#422B27] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
            {affectedNoteCount > 0 && (
              <span className="opacity-80 tabular-nums">({affectedNoteCount})</span>
            )}
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.microTick(0.92);
              onClose();
            }}
            className={secondaryBtnClass}
            disabled={saving}
          >
            Cancel
          </button>
          <button type="submit" className={primaryBtnClass} disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Create category'}
          </button>
        </div>
      </div>
    </form>
  );
}

interface CustomCategoryModalProps {
  open: boolean;
  editing?: CustomNoteCategory | null;
  existingCategories: CustomNoteCategory[];
  affectedNoteCount?: number;
  onClose: () => void;
  onSave: (payload: { name: string; colorKey: NoteColorKey }, id?: string) => Promise<void>;
  onRequestDelete?: (category: CustomNoteCategory) => void;
}

export function CustomCategoryModal({
  open,
  editing,
  existingCategories,
  affectedNoteCount = 0,
  onClose,
  onSave,
  onRequestDelete,
}: CustomCategoryModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit category' : 'New category'}
      description={
        editing
          ? 'Rename or recolor this shelf tag. Existing notes update automatically.'
          : 'Add a custom shelf tag with a calm earthy dot color.'
      }
      maxWidth="max-w-md"
    >
      <CustomCategoryFormInner
        key={`${open ? 'open' : 'closed'}_${editing?.id || 'new'}`}
        editing={editing}
        existingCategories={existingCategories}
        affectedNoteCount={affectedNoteCount}
        onClose={onClose}
        onSave={onSave}
        onRequestDelete={onRequestDelete}
      />
    </Modal>
  );
}

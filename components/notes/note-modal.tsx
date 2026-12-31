'use client';

import React, { useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Eye,
  Heading2,
  Italic,
  List,
  ListOrdered,
  PenLine,
  Pin,
  Quote,
} from 'lucide-react';
import {
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import {
  getAllNoteCategories,
  getNoteCategoryMeta,
  type CustomNoteCategory,
  type NoteCategory,
  type NoteItem,
} from '@/lib/types';
import { MarkdownPreview } from './markdown-preview';

function NoteFormInner({
  initial,
  defaultCategory,
  customCategories = [],
  onSave,
  onCancel,
}: {
  initial: NoteItem | null;
  defaultCategory: NoteCategory;
  customCategories?: CustomNoteCategory[];
  onSave: (payload: {
    title: string;
    content: string;
    category: NoteCategory;
    pinned: boolean;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [category, setCategory] = useState<NoteCategory>(
    initial?.category || defaultCategory
  );
  const [pinned, setPinned] = useState(Boolean(initial?.pinned));
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const applyFormat = (
    kind: 'bold' | 'italic' | 'h2' | 'ul' | 'ol' | 'check' | 'quote' | 'code'
  ) => {
    setMode('write');
    const el = textareaRef.current;
    const start = el ? el.selectionStart : content.length;
    const end = el ? el.selectionEnd : content.length;
    const selected = content.slice(start, end);

    let insert = '';
    if (kind === 'bold') insert = `**${selected || 'bold text'}**`;
    else if (kind === 'italic') insert = `*${selected || 'italic text'}*`;
    else if (kind === 'code') insert = `\`${selected || 'code'}\``;
    else if (kind === 'h2') insert = `\n## ${selected || 'Section title'}`;
    else if (kind === 'ul') insert = `\n- ${selected || 'List item'}`;
    else if (kind === 'ol') insert = `\n1. ${selected || 'First step'}`;
    else if (kind === 'check') insert = `\n- [ ] ${selected || 'To-do item'}`;
    else if (kind === 'quote') insert = `\n> ${selected || 'Quote or takeaway'}`;

    const next = `${content.slice(0, start)}${insert}${content.slice(end)}`;
    setContent(next);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const cursor = start + insert.length;
        textareaRef.current.setSelectionRange(cursor, cursor);
      }
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, 200);
    if (!cleanTitle) {
      setError('Give your note a short title.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave({
        title: cleanTitle,
        content: content.slice(0, 12000),
        category,
        pinned,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <label className={labelClass}>Title</label>
          <input
            type="text"
            autoFocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Morning mobility notes"
            className={`${inputClass} font-editorial text-lg py-2.5`}
          />
        </div>
        <div className="pt-6 shrink-0">
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            title={pinned ? 'Unpin note' : 'Pin note to top'}
            aria-label={pinned ? 'Unpin note' : 'Pin note to top'}
            className={`h-[46px] px-3.5 rounded-xl border inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              pinned
                ? 'bg-soft-peach/70 border-[#B67D62]/40 text-[#7A4F38] dark:text-[#F0C8AE]'
                : 'bg-sand/60 border-line text-ink-muted hover:text-ink'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${pinned ? 'fill-current' : ''}`} />
            {pinned ? 'Pinned' : 'Pin'}
          </button>
        </div>
      </div>

      {/* Category Picker */}
      <div>
        <label className={labelClass}>Category</label>
        <div className="flex flex-wrap gap-1.5">
          {getAllNoteCategories(customCategories).map((cat) => {
            const meta = getNoteCategoryMeta(cat, customCategories);
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
                  active
                    ? `${meta.bgClass} ${meta.textClass} border-black/10 dark:border-white/15 ring-1 ring-ink/20`
                    : 'bg-sand/50 text-ink-muted border-transparent hover:bg-sand hover:text-ink'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.dotColor }}
                />
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor Toolbar + Write / Preview Toggle */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 bg-sand/70 border border-line rounded-xl p-1">
            {[
              { id: 'bold' as const, icon: Bold, label: 'Bold' },
              { id: 'italic' as const, icon: Italic, label: 'Italic' },
              { id: 'h2' as const, icon: Heading2, label: 'Heading' },
              { id: 'ul' as const, icon: List, label: 'Bullet list' },
              { id: 'ol' as const, icon: ListOrdered, label: 'Numbered list' },
              { id: 'check' as const, icon: CheckSquare, label: 'Checklist' },
              { id: 'quote' as const, icon: Quote, label: 'Quote' },
              { id: 'code' as const, icon: Code, label: 'Inline code' },
            ].map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => applyFormat(id)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:bg-card hover:text-ink transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-sand/70 border border-line rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode('write')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                mode === 'write' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <PenLine className="w-3 h-3" /> Write
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                mode === 'preview' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Eye className="w-3 h-3" /> Preview
            </button>
          </div>
        </div>

        {mode === 'write' ? (
          <textarea
            ref={textareaRef}
            rows={10}
            maxLength={12000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Write freely in Markdown...\n\n- Bullet list item\n1. Numbered step\n- [ ] Checklist task\n**Bold**, *italic*, or > quote`}
            className={`${inputClass} min-h-[220px] font-sans leading-relaxed resize-y`}
          />
        ) : (
          <div className="min-h-[220px] max-h-[340px] overflow-y-auto rounded-xl bg-sand/40 border border-line p-4">
            <MarkdownPreview content={content} />
          </div>
        )}
      </div>

      {error && <p className="text-xs text-[#B25C4F]">{error}</p>}

      <div className="flex items-center justify-between gap-2 pt-2">
        <span className="text-xs text-ink-muted tabular-nums">
          {content.length.toLocaleString()} / 12,000 characters
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-full text-sm text-ink-muted hover:bg-sand transition-colors"
          >
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryBtnClass}>
            {saving ? 'Saving...' : initial ? 'Save changes' : 'Save note'}
          </button>
        </div>
      </div>
    </form>
  );
}

export function NoteModal({
  open,
  onClose,
  editing,
  defaultCategory = 'Ideas',
  customCategories = [],
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editing: NoteItem | null;
  defaultCategory?: NoteCategory;
  customCategories?: CustomNoteCategory[];
  onSave: (payload: {
    title: string;
    content: string;
    category: NoteCategory;
    pinned: boolean;
  }) => Promise<void>;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit note' : 'New note'}
      description="Supports Markdown, bulleted or numbered lists, checklists, and quotes."
      maxWidth="max-w-2xl"
    >
      <NoteFormInner
        key={`${open ? 'open' : 'closed'}_${editing?.id || 'new'}_${defaultCategory}`}
        initial={editing}
        defaultCategory={defaultCategory}
        customCategories={customCategories}
        onSave={async (payload) => {
          await onSave(payload);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}

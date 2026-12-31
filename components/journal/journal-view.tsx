'use client';

import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, Search, Trash2, Edit3, RefreshCw } from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import { MoodFace } from '@/components/illustrations/botanical-icons';
import {
  Modal,
  ConfirmDialog,
  EmptyState,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { todayKey } from '@/lib/format';
import { JOURNAL_PROMPTS, type JournalEntry, type MoodType } from '@/lib/types';

const MOODS: MoodType[] = ['happy', 'calm', 'motivated', 'grateful', 'tired', 'stressed', 'sad'];

export function JournalView() {
  const { journalEntries, saveJournalEntry, deleteJournalEntry } = useDaybloom();
  const [search, setSearch] = useState('');
  const [moodFilter, setMoodFilter] = useState('all');
  const [promptIndex, setPromptIndex] = useState(() => new Date().getDate() % JOURNAL_PROMPTS.length);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [deleting, setDeleting] = useState<JournalEntry | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey());
  const [mood, setMood] = useState<MoodType>('calm');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [activePrompt, setActivePrompt] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return journalEntries
      .filter((e) => moodFilter === 'all' || e.mood === moodFilter)
      .filter(
        (e) =>
          !q ||
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q))
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [journalEntries, search, moodFilter]);

  const openNew = (withPrompt?: string) => {
    setEditing(null);
    setTitle('');
    setDate(todayKey());
    setMood('calm');
    setContent('');
    setTagsText('');
    setActivePrompt(withPrompt || '');
    setModalOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditing(entry);
    setTitle(entry.title);
    setDate(entry.date);
    setMood((MOODS.includes(entry.mood as MoodType) ? entry.mood : 'calm') as MoodType);
    setContent(entry.content);
    setTagsText(entry.tags.join(', '));
    setActivePrompt(entry.prompt || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    await saveJournalEntry(
      {
        date,
        title: title.trim().slice(0, 200),
        content: content.trim().slice(0, 8000),
        mood,
        prompt: activePrompt || undefined,
        tags,
      },
      editing?.id
    );
    setModalOpen(false);
  };

  const currentPrompt = JOURNAL_PROMPTS[promptIndex];

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">Journal</h1>
          <p className="text-sm text-ink-muted mt-1">
            A quiet shelf of memories, gratitude notes, and honest check-ins.
          </p>
        </div>
        <button type="button" onClick={() => openNew()} className={primaryBtnClass}>
          <Plus className="w-4 h-4" />
          New entry
        </button>
      </header>

      {/* Daily reflection prompt */}
      <section className="daybloom-card p-6 sm:p-7 bg-soft-peach/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#9A6A49]">Daily reflection prompt</p>
          <h2 className="font-editorial text-xl sm:text-2xl text-ink leading-snug">
            “{currentPrompt}”
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPromptIndex((i) => (i + 1) % JOURNAL_PROMPTS.length)}
            aria-label="Next reflection prompt"
            className="w-10 h-10 rounded-full bg-card border border-line flex items-center justify-center text-ink-muted hover:text-ink"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openNew(currentPrompt)}
            className={primaryBtnClass}
          >
            Write response
          </button>
        </div>
      </section>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries or tags..."
            className={`${inputClass} pl-10`}
          />
        </div>
        <select
          value={moodFilter}
          onChange={(e) => setMoodFilter(e.target.value)}
          className="rounded-xl bg-card border border-line px-4 py-2.5 text-sm text-ink focus:outline-none sm:w-44"
        >
          <option value="all">All moods</option>
          {MOODS.map((m) => (
            <option key={m} value={m} className="capitalize">{m}</option>
          ))}
        </select>
      </div>

      {/* Entries */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No journal entries yet"
          description="Capture a quiet moment, gratitude list, or daily reflection."
          actionLabel="Write first entry"
          onAction={() => openNew(currentPrompt)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((entry) => (
            <article key={entry.id} className="daybloom-card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {format(parseISO(entry.date), 'EEEE, MMM d, yyyy')}
                    </p>
                    <h3 className="font-editorial text-2xl text-ink mt-0.5 leading-snug">
                      {entry.title}
                    </h3>
                  </div>
                  <MoodFace
                    mood={(MOODS.includes(entry.mood as MoodType) ? entry.mood : 'calm') as MoodType}
                    selected
                    size={34}
                  />
                </div>
                {entry.prompt && (
                  <p className="text-xs italic text-ink-muted">Prompt: “{entry.prompt}”</p>
                )}
                <p className="text-sm text-ink/90 leading-relaxed whitespace-pre-wrap line-clamp-6">
                  {entry.content}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-line">
                <p className="text-xs text-ink-muted truncate">
                  {entry.tags.length > 0 ? entry.tags.join(' · ') : entry.mood}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(entry)}
                    aria-label="Edit entry"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(entry)}
                    aria-label="Delete entry"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit entry' : 'New journal entry'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {activePrompt && (
            <p className="text-xs italic text-ink-muted bg-soft-peach/40 rounded-xl px-3.5 py-2.5">
              “{activePrompt}”
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give today a quiet title"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Mood</label>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-sand shrink-0"
                >
                  <MoodFace mood={m} selected={mood === m} size={32} />
                  <span className="text-[10px] capitalize text-ink-muted">{m}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>Entry</label>
            <textarea
              rows={7}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Tags (comma separated)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="gratitude, morning, travel"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-ink-muted hover:text-ink">
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Save entry
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete journal entry?"
        message={`This permanently removes "${deleting?.title}".`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteJournalEntry(deleting.id);
        }}
      />
    </div>
  );
}

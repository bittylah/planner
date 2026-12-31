'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { FileText, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  ConfirmDialog,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { sfx } from '@/lib/sound-engine';
import {
  NOTE_CATEGORIES,
  getNoteCategoryMeta,
  type CustomNoteCategory,
  type NoteCategory,
  type NoteColorKey,
  type NoteItem,
} from '@/lib/types';
import { CategoryPickerModal } from './category-picker-modal';
import { CustomCategoryModal } from './custom-category-modal';
import { MarkdownPreview } from './markdown-preview';
import { PlatenDesk } from './platen-desk';

type EditorSession =
  | { key: number; mode: 'edit'; note: NoteItem }
  | { key: number; mode: 'new'; category: NoteCategory };

function formatUpdatedTime(ms?: number): string {
  if (!ms || Number.isNaN(ms)) return 'Recently';
  try {
    const diffMs = Date.now() - ms;
    if (diffMs < 45_000) return 'Just now';
    return formatDistanceToNow(new Date(ms), { addSuffix: true });
  } catch {
    return 'Recently';
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function NoteCard({
  note,
  customCategories,
  onOpen,
  onTogglePin,
  onDelete,
}: {
  note: NoteItem;
  customCategories: CustomNoteCategory[];
  onOpen: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}) {
  const meta = getNoteCategoryMeta(note.category, customCategories);
  const words = useMemo(() => countWords(note.content || ''), [note.content]);

  return (
    <article
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`group daybloom-card daybloom-card-interactive p-5 flex flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60 transition-transform active:scale-[0.99] ${meta.cardTintClass}`}
    >
      <div className="space-y-3">
        {/* Top Row: Category Label + Updated Stamp + Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap ${meta.textClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: meta.dotColor }}
              />
              {note.category}
            </span>
            <span className="text-ink-muted/40 text-[11px]" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] text-ink-muted tabular-nums whitespace-nowrap">
              {formatUpdatedTime(note.updatedAtMs)}
            </span>
          </div>

          <div
            className="flex items-center gap-0.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onTogglePin}
              title={note.pinned ? 'Unpin note' : 'Pin note'}
              aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                note.pinned
                  ? 'text-[#B67D62] bg-soft-peach/60'
                  : 'text-ink-muted/70 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-sand hover:text-ink'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              title="Delete note"
              aria-label="Delete note"
              className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted/70 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#F8E7E4] hover:text-[#B25C4F] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Title */}
        <h3 className="font-editorial text-xl text-ink leading-snug line-clamp-2">
          {note.title}
        </h3>

        {/* Formatted Preview */}
        <div className="max-h-44 overflow-hidden relative">
          <MarkdownPreview content={note.content} compact />
        </div>
      </div>

      {/* Paper Card Footer Stamp: Word Count + Pinned */}
      <div className="pt-3.5 mt-4 border-t border-line/70 flex items-center justify-between text-[11px] text-ink-muted">
        <span className="font-courier-prime tabular-nums">
          {words} {words === 1 ? 'word' : 'words'}
        </span>
        {note.pinned && (
          <span className="inline-flex items-center gap-1 text-[#9E6A52] dark:text-[#E5B89A] font-medium">
            Pinned
          </span>
        )}
      </div>
    </article>
  );
}

export function NotesView() {
  const {
    notes,
    customNoteCategories,
    saveNote,
    deleteNote,
    saveCustomNoteCategory,
    deleteCustomNoteCategory,
    notify,
  } = useDaybloom();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | NoteCategory>('All');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CustomNoteCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<CustomNoteCategory | null>(null);
  const [session, setSession] = useState<EditorSession | null>(null);
  const [deletingNote, setDeletingNote] = useState<NoteItem | null>(null);

  // Lock background page scroll cleanly while the sheet editor or modals are open
  useEffect(() => {
    if (!session && !pickerOpen && !categoryModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [session, pickerOpen, categoryModalOpen]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      counts.set(n.category, (counts.get(n.category) || 0) + 1);
    }
    return counts;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (selectedCategory !== 'All' && note.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      });
  }, [notes, searchQuery, selectedCategory]);

  const pinnedNotes = useMemo(() => filteredNotes.filter((n) => n.pinned), [filteredNotes]);
  const otherNotes = useMemo(() => filteredNotes.filter((n) => !n.pinned), [filteredNotes]);

  const sessionCounterRef = React.useRef(1);

  const handleOpenAddPicker = () => {
    sfx.platenDrawer(true);
    setPickerOpen(true);
  };

  const handleSelectNewCategory = (category: NoteCategory) => {
    setPickerOpen(false);
    sfx.platenSheetIn();
    sessionCounterRef.current += 1;
    setSession({ key: sessionCounterRef.current, mode: 'new', category });
  };

  const handleOpenNote = (note: NoteItem) => {
    sfx.platenSheetIn();
    sessionCounterRef.current += 1;
    setSession({ key: sessionCounterRef.current, mode: 'edit', note });
  };

  const handleTogglePin = async (note: NoteItem) => {
    sfx.microTick(note.pinned ? 0.88 : 1.1);
    await saveNote(
      {
        title: note.title,
        content: note.content,
        category: note.category,
        pinned: !note.pinned,
        updatedAtMs: note.updatedAtMs ?? 0,
      },
      note.id,
      true
    );
  };

  const openCreateCategory = () => {
    sfx.microTick(1.02);
    setEditingCategory(null);
    setCategoryModalOpen(true);
  };

  const openEditCategory = (cat: CustomNoteCategory) => {
    sfx.microTick(1.02);
    setEditingCategory(cat);
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (
    payload: { name: string; colorKey: NoteColorKey },
    id?: string
  ) => {
    const previous = id ? customNoteCategories.find((c) => c.id === id) : undefined;
    await saveCustomNoteCategory(payload, id);
    if (previous && previous.name !== payload.name && selectedCategory === previous.name) {
      setSelectedCategory(payload.name);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Editorial Shelf Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight text-balance">
            Things worth keeping
          </h1>
          <p className="text-sm text-ink-muted mt-1 tabular-nums">
            {notes.length === 0
              ? 'A calm shelf for letters, ideas, and everyday notes.'
              : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} saved`}
            {pinnedNotes.length > 0 && ` · ${pinnedNotes.length} pinned`}
          </p>
        </div>

        <button type="button" onClick={handleOpenAddPicker} className={primaryBtnClass}>
          <Plus className="w-4 h-4" />
          Add Note
        </button>
      </header>

      {/* Search Bar & Category Filter Pills */}
      <div className="space-y-3">
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes by title, keyword, or list item..."
            className={`${inputClass} pl-10 pr-9 bg-card`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                sfx.microTick(0.92);
                setSearchQuery('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.microTick(0.98);
              setSelectedCategory('All');
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              selectedCategory === 'All'
                ? 'bg-ink text-cream border-ink'
                : 'bg-card text-ink-muted border-line hover:bg-sand hover:text-ink'
            }`}
          >
            All
            <span className="tabular-nums opacity-70">{notes.length}</span>
          </button>

          {NOTE_CATEGORIES.map((cat) => {
            const meta = getNoteCategoryMeta(cat, customNoteCategories);
            const count = categoryCounts.get(cat) || 0;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  sfx.microTick(1.02);
                  setSelectedCategory(cat);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? `${meta.bgClass} ${meta.textClass} border-black/10 dark:border-white/15`
                    : 'bg-card text-ink-muted border-line hover:bg-sand hover:text-ink'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.dotColor }}
                />
                {cat}
                {count > 0 && <span className="tabular-nums opacity-70">{count}</span>}
              </button>
            );
          })}

          {customNoteCategories.map((custom) => {
            const meta = getNoteCategoryMeta(custom.name, customNoteCategories);
            const count = categoryCounts.get(custom.name) || 0;
            const active = selectedCategory === custom.name;
            return (
              <div
                key={custom.id}
                className={`group/pill inline-flex items-center rounded-full border transition-colors shrink-0 ${
                  active
                    ? `${meta.bgClass} ${meta.textClass} border-black/10 dark:border-white/15`
                    : 'bg-card text-ink-muted border-line hover:bg-sand hover:text-ink'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    sfx.microTick(1.02);
                    setSelectedCategory(custom.name);
                  }}
                  className="pl-3.5 pr-1.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: meta.dotColor }}
                  />
                  {custom.name}
                  {count > 0 && <span className="tabular-nums opacity-70">{count}</span>}
                </button>
                <button
                  type="button"
                  onClick={() => openEditCategory(custom)}
                  aria-label={`Edit category ${custom.name}`}
                  title={`Rename, recolor, or delete ${custom.name}`}
                  className="mr-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/8 dark:hover:bg-white/12 transition-opacity"
                >
                  <Pencil className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={openCreateCategory}
            className="px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 border border-dashed border-line bg-transparent text-ink-muted hover:bg-sand/70 hover:text-ink hover:border-ink-muted/50"
          >
            <Plus className="w-3 h-3" />
            New Category
          </button>
        </div>
      </div>

      {/* Empty States or Tactile Paper Cards Grid */}
      {notes.length === 0 ? (
        <div className="daybloom-card p-10 sm:p-14 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-lavender/70 flex items-center justify-center text-[#5A4F7A] dark:text-[#D0C6E6] mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="font-editorial text-2xl text-ink mb-1.5">
            Capture your first note
          </h2>
          <p className="text-sm text-ink-muted max-w-md mb-6 leading-relaxed">
            Pick a shelf category to pull up a fresh cream sheet under the warm lamp. Everything saves automatically back here as cards.
          </p>
          <button type="button" onClick={handleOpenAddPicker} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Add Note
          </button>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="daybloom-card p-10 text-center space-y-3">
          <p className="font-editorial text-xl text-ink">No matching notes</p>
          <p className="text-sm text-ink-muted">
            Try another keyword or clear the active category filter.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                sfx.microTick(0.95);
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className={secondaryBtnClass}
            >
              Reset filters
            </button>
            <button type="button" onClick={handleOpenAddPicker} className={primaryBtnClass}>
              <Plus className="w-4 h-4" /> Add Note
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Pinned Section */}
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <Pin className="w-3.5 h-3.5 text-[#B67D62] fill-[#B67D62]" />
                <span>Pinned</span>
                <span className="tabular-nums opacity-70">· {pinnedNotes.length}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {pinnedNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    customCategories={customNoteCategories}
                    onOpen={() => handleOpenNote(note)}
                    onTogglePin={() => void handleTogglePin(note)}
                    onDelete={() => {
                      sfx.microTick(0.84);
                      setDeletingNote(note);
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Main Notes Grid */}
          {otherNotes.length > 0 && (
            <section className="space-y-3">
              {pinnedNotes.length > 0 && (
                <p className="text-xs font-medium text-ink-muted tabular-nums">
                  {selectedCategory === 'All' ? 'All other notes' : selectedCategory} ·{' '}
                  {otherNotes.length}
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {otherNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    customCategories={customNoteCategories}
                    onOpen={() => handleOpenNote(note)}
                    onTogglePin={() => void handleTogglePin(note)}
                    onDelete={() => {
                      sfx.microTick(0.84);
                      setDeletingNote(note);
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* + Add Note Category Picker (excludes All) */}
      <CategoryPickerModal
        open={pickerOpen}
        customCategories={customNoteCategories}
        onClose={() => setPickerOpen(false)}
        onSelect={handleSelectNewCategory}
        onCreateCategory={openCreateCategory}
      />

      {/* Full-Screen Platen Sheet Editor Overlay (portaled to body so no stacking context can cover it) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {session && (
              <motion.div
                key={session.key}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[60] flex flex-col bg-black/72 backdrop-blur-[3px] overscroll-none"
                role="dialog"
                aria-modal="true"
                aria-label="Note editor"
              >
                <motion.div
                  initial={{ y: 34, opacity: 0.85 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 44, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                  className="relative w-full h-full"
                >
                  <PlatenDesk
                    notes={notes}
                    customCategories={customNoteCategories}
                    overlay
                    initialNote={session.mode === 'edit' ? session.note : null}
                    initialCategory={session.mode === 'new' ? session.category : undefined}
                    onClose={() => setSession(null)}
                    onOpenCreateCategory={openCreateCategory}
                    onSaveNote={saveNote}
                    onRequestDelete={(note) => setDeletingNote(note)}
                    onNotify={notify}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Custom Category Create / Edit Modal (renders at z-[80] above picker & Platen editor) */}
      <CustomCategoryModal
        open={categoryModalOpen}
        editing={editingCategory}
        existingCategories={customNoteCategories}
        affectedNoteCount={
          editingCategory ? categoryCounts.get(editingCategory.name) || 0 : 0
        }
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
        onRequestDelete={(cat) => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
          setDeletingCategory(cat);
        }}
      />

      {/* Delete Confirmation Dialog for Notes */}
      <ConfirmDialog
        open={Boolean(deletingNote)}
        onClose={() => setDeletingNote(null)}
        title="Delete letter?"
        message={`This permanently removes "${deletingNote?.title || 'this note'}" from your Notes.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingNote) {
            const targetId = deletingNote.id;
            sfx.platenSheetOut();
            await deleteNote(targetId);
            if (session?.mode === 'edit' && session.note.id === targetId) {
              setSession(null);
            }
          }
        }}
      />

      {/* Delete Confirmation Dialog for Custom Categories */}
      <ConfirmDialog
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title={`Delete "${deletingCategory?.name || 'category'}"?`}
        message={(() => {
          if (!deletingCategory) return '';
          const count = categoryCounts.get(deletingCategory.name) || 0;
          if (count === 0) {
            return 'This removes the empty category from your Notes filters and picker.';
          }
          return `${count} ${count === 1 ? 'note' : 'notes'} using this category will safely move to Ideas before the category is removed.`;
        })()}
        confirmLabel="Delete category"
        destructive
        onConfirm={async () => {
          if (deletingCategory) {
            const target = deletingCategory;
            setDeletingCategory(null);
            if (selectedCategory === target.name) {
              setSelectedCategory('All');
            }
            await deleteCustomNoteCategory(target.id);
          }
        }}
      />
    </div>
  );
}

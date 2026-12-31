'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Flower2,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getAllNoteCategories,
  getNoteCategoryMeta,
  type CustomNoteCategory,
  type NoteCategory,
  type NoteItem,
} from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

interface PlatenBoxDrawerProps {
  open: boolean;
  notes: NoteItem[];
  customCategories?: CustomNoteCategory[];
  activeNoteId: string | null;
  darkDesk: boolean;
  onClose: () => void;
  onSelectNote: (note: NoteItem) => void;
  onNewSheet: () => void;
  onTogglePin: (note: NoteItem) => void;
  onDeleteNote: (note: NoteItem) => void;
}

interface MonthGroup {
  key: string;
  label: string;
  items: { note: NoteItem; indexNumber: string }[];
}

export function PlatenBoxDrawer({
  open,
  notes,
  customCategories = [],
  activeNoteId,
  darkDesk,
  onClose,
  onSelectNote,
  onNewSheet,
  onTogglePin,
  onDeleteNote,
}: PlatenBoxDrawerProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | NoteCategory>('All');
  const [filterOpen, setFilterOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const allCategories = useMemo(
    () => getAllNoteCategories(customCategories),
    [customCategories]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen && searchQuery) {
          setSearchQuery('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, searchOpen, searchQuery, onClose]);

  useEffect(() => {
    if (searchOpen && open) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen, open]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (selectedCategory !== 'All' && n.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      });
  }, [notes, searchQuery, selectedCategory]);

  // Group sheets chronologically by month with vintage index numbers
  const groups: MonthGroup[] = useMemo(() => {
    const map = new Map<string, { label: string; items: { note: NoteItem; indexNumber: string }[] }>();
    filtered.forEach((note, idx) => {
      const hasDate = typeof note.updatedAtMs === 'number' && note.updatedAtMs > 0;
      const d = hasDate ? new Date(note.updatedAtMs as number) : null;
      const key = note.pinned ? '__pinned__' : d ? format(d, 'yyyy-MM') : '__recent__';
      const label = note.pinned ? 'PINNED' : d ? format(d, 'MMM yyyy').toUpperCase() : 'RECENT';
      const existing = map.get(key) || { label, items: [] };
      const num = String(filtered.length - idx).padStart(3, '0');
      existing.items.push({ note, indexNumber: num });
      map.set(key, existing);
    });
    return Array.from(map.entries()).map(([key, g]) => ({ key, ...g }));
  }, [filtered]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Notes Box"
        >
          {/* Dimmed desk backdrop */}
          <motion.button
            type="button"
            aria-label="Close Box"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className={`absolute inset-0 cursor-default backdrop-blur-[2px] ${
              darkDesk ? 'bg-black/52' : 'bg-[#2C251C]/28'
            }`}
          />

          {/* Sliding physical cream paper Box drawer */}
          <motion.aside
            initial={{ x: '-104%' }}
            animate={{ x: 0 }}
            exit={{ x: '-104%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.85 }}
            className="relative z-10 h-full w-[min(92vw,420px)] bg-[#F2ECE0] text-[#28241E] platen-paper-grain shadow-[16px_0_48px_rgba(0,0,0,0.34)] border-r border-[#D6CCB8] flex flex-col"
            style={{
              paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
              paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
              paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
              paddingRight: '1.25rem',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#D8CEBA]">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h2 className="font-typewriter text-2xl tracking-tight text-[#25211B]">
                  Box
                </h2>
                <span className="text-[11px] font-courier-prime text-[#7B7060] tabular-nums">
                  {notes.length} {notes.length === 1 ? 'letter' : 'letters'}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onNewSheet();
                    onClose();
                  }}
                  aria-label="Pull up new sheet"
                  title="New sheet"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#3B342B] hover:bg-[#E4DCCB] transition-colors active:scale-95"
                >
                  <Plus className="w-5 h-5 stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.microTick(1.04);
                    setSearchOpen((v) => !v);
                  }}
                  aria-label="Search notes"
                  title="Search"
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    searchOpen
                      ? 'bg-[#E1D7C3] text-[#221E18]'
                      : 'text-[#5A5043] hover:bg-[#E4DCCB] hover:text-[#221E18]'
                  }`}
                >
                  <Search className="w-4 h-4 stroke-[1.8]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.microTick(0.95);
                    setFilterOpen((v) => !v);
                  }}
                  aria-label="Filter by collection"
                  title="Filter collection"
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    selectedCategory !== 'All' || filterOpen
                      ? 'bg-[#E1D7C3] text-[#221E18]'
                      : 'text-[#5A5043] hover:bg-[#E4DCCB] hover:text-[#221E18]'
                  }`}
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      filterOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Expandable Search Field */}
            <AnimatePresence initial={false}>
              {searchOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 pb-1 relative">
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search letters..."
                      className="w-full bg-transparent border-b border-[#B9AE99] focus:border-[#4A4237] py-2 pr-8 text-sm font-courier-prime text-[#25211B] placeholder:text-[#8E8372] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-0 top-1/2 -translate-y-1/2 mt-1 w-6 h-6 rounded-full flex items-center justify-center text-[#756A5A] hover:text-[#221E18]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Expandable Collection Stamp Filter */}
            <AnimatePresence initial={false}>
              {filterOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 pb-2 flex flex-wrap gap-x-3 gap-y-1.5 border-b border-[#DED4C2]">
                    {(['All', ...allCategories] as string[]).map((cat) => {
                      const active = selectedCategory === cat;
                      const dot =
                        cat === 'All'
                          ? '#4A4237'
                          : getNoteCategoryMeta(cat, customCategories).dotColor;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            sfx.microTick(1.02);
                            setSelectedCategory(cat);
                          }}
                          className={`inline-flex items-center gap-1.5 py-0.5 text-xs font-courier-prime transition-opacity ${
                            active
                              ? 'text-[#1F1B16] font-bold underline underline-offset-4'
                              : 'text-[#6F6556] hover:text-[#1F1B16]'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: dot }}
                          />
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Scrollable Physical Index Cards */}
            <div className="flex-1 overflow-y-auto py-4 pr-1 space-y-6">
              {groups.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <p className="font-typewriter text-lg text-[#453D33]">
                    {notes.length === 0 ? 'Your box is empty' : 'No matching letters'}
                  </p>
                  <p className="font-courier-prime text-xs text-[#7D7262] max-w-[240px] mx-auto leading-relaxed">
                    {notes.length === 0
                      ? 'Tap + above to pull a fresh sheet into the carriage.'
                      : 'Try another keyword or switch back to All.'}
                  </p>
                </div>
              ) : (
                groups.map((group) => (
                  <section key={group.key} className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-courier-prime tracking-[0.14em] text-[#7A6F5F] px-0.5">
                      <span>
                        {group.label} · {group.items.length}{' '}
                        {group.items.length === 1 ? 'letter' : 'letters'}
                      </span>
                    </div>

                    <ul className="space-y-2">
                      {group.items.map(({ note, indexNumber }) => {
                        const isActive = note.id === activeNoteId;
                        const meta = getNoteCategoryMeta(note.category, customCategories);
                        const preview = note.content
                          .replace(/[#*_`>~]/g, '')
                          .replace(/\s+/g, ' ')
                          .trim();

                        return (
                          <li key={note.id}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                onSelectNote(note);
                                onClose();
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onSelectNote(note);
                                  onClose();
                                }
                              }}
                              className={`group relative rounded-xl p-3.5 text-left transition-all cursor-pointer border ${
                                isActive
                                  ? 'bg-[#E6DEC9]/95 border-[#C4B79F] shadow-[0_2px_10px_rgba(40,34,26,0.08)]'
                                  : 'bg-[#F8F4EA]/72 border-[#E0D6C4] hover:bg-[#ECE4D2]/85 hover:border-[#CEC1AA]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-2 text-[10px] font-courier-prime text-[#8A7E6B] tabular-nums">
                                    <span>{indexNumber}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{note.category}</span>
                                    {note.pinned && (
                                      <Pin className="w-2.5 h-2.5 text-[#B67D62] fill-[#B67D62]" />
                                    )}
                                  </div>

                                  <p className="font-typewriter text-[15px] text-[#24201A] leading-snug truncate">
                                    {note.title || 'Untitled letter'}
                                  </p>

                                  {preview && (
                                    <p className="font-courier-prime text-xs text-[#6B6152] line-clamp-2 leading-relaxed">
                                      {preview}
                                    </p>
                                  )}
                                </div>

                                {/* Tactile stamp accent matching the video's blossom seal */}
                                <div className="flex flex-col items-end justify-between gap-2 shrink-0 self-stretch">
                                  <span
                                    className="w-7 h-7 rounded-full flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.5)]"
                                    style={{
                                      backgroundColor: `${meta.dotColor}22`,
                                      color: meta.dotColor,
                                    }}
                                    title={note.category}
                                  >
                                    <Flower2 className="w-4 h-4" />
                                  </span>

                                  <div
                                    className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onTogglePin(note)}
                                      aria-label={note.pinned ? 'Unpin letter' : 'Pin letter'}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#756A5A] hover:bg-[#DDD3BF] hover:text-[#24201A]"
                                    >
                                      <Pin className={`w-3 h-3 ${note.pinned ? 'fill-current text-[#B67D62]' : ''}`} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteNote(note)}
                                      aria-label="Delete letter"
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#756A5A] hover:bg-[#F3DDD8] hover:text-[#A24E41]"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))
              )}
            </div>

            {/* Footer: Done */}
            <div className="pt-3 border-t border-[#D8CEBA] flex items-center justify-between">
              <span className="text-[11px] font-courier-prime text-[#8A7E6B] tabular-nums">
                {selectedCategory === 'All' ? 'All sheets' : selectedCategory}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-full text-sm font-courier-prime font-bold text-[#25211B] hover:bg-[#E4DCCB] transition-colors"
              >
                Done
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

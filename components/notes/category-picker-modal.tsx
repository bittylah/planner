'use client';

import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flower2, Plus, X } from 'lucide-react';
import {
  getAllNoteCategories,
  getNoteCategoryMeta,
  type CustomNoteCategory,
  type NoteCategory,
} from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

interface CategoryPickerModalProps {
  open: boolean;
  customCategories?: CustomNoteCategory[];
  onClose: () => void;
  onSelect: (category: NoteCategory) => void;
  onCreateCategory?: () => void;
}

export function CategoryPickerModal({
  open,
  customCategories = [],
  onClose,
  onSelect,
  onCreateCategory,
}: CategoryPickerModalProps) {
  const categories = useMemo(
    () => getAllNoteCategories(customCategories),
    [customCategories]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sfx.platenDrawer(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose a category for your new note"
        >
          {/* Dimmed backdrop */}
          <motion.button
            type="button"
            aria-label="Close category picker"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => {
              sfx.platenDrawer(false);
              onClose();
            }}
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px] cursor-default"
          />

          {/* Tactile paper card picker sheet */}
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
            className="relative z-10 w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-card border border-line shadow-[0_24px_70px_rgba(24,20,14,0.28)] overflow-hidden max-h-[85dvh] flex flex-col"
            style={{
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))',
            }}
          >
            <div className="px-6 pt-5 pb-4 border-b border-line/70 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-editorial text-2xl text-ink leading-tight">
                  Start a new sheet
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Pick a shelf category before pulling up fresh paper.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.platenDrawer(false);
                  onClose();
                }}
                aria-label="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto">
              {categories.map((cat) => {
                const meta = getNoteCategoryMeta(cat, customCategories);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      sfx.microTick(1.06);
                      onSelect(cat);
                    }}
                    className="group flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-line/80 bg-cream/60 hover:bg-sand/85 hover:border-line text-left transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${meta.bgClass}`}
                    >
                      <Flower2
                        className="w-4 h-4"
                        style={{ color: meta.dotColor }}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink truncate">
                        {cat}
                      </span>
                      <span className="block text-[11px] text-ink-muted">
                        Fresh sheet
                      </span>
                    </span>
                  </button>
                );
              })}

              {onCreateCategory && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.microTick(1.02);
                    onCreateCategory();
                  }}
                  className="group flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-dashed border-line bg-transparent hover:bg-sand/70 hover:border-ink-muted/50 text-left transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789783]/60"
                >
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-sand/80 text-ink-muted group-hover:text-ink transition-colors">
                    <Plus className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink truncate">
                      New Category
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      Name &amp; dot color
                    </span>
                  </span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

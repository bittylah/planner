'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Star,
  Heart,
  Trash2,
  Compass,
  Library as LibraryIcon,
  Search,
  BookOpen,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  Modal,
  ConfirmDialog,
  EmptyState,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { BookCover } from '@/components/library/book-cover';
import {
  BOOK_SPINE_COLORS,
  BOOK_STATUS_LABELS,
  BookDetailModal,
  type BookDetailTarget,
} from '@/components/library/book-detail-modal';
import { AuthorModal } from '@/components/library/author-modal';
import { LibraryDiscover } from '@/components/library/library-discover';
import { todayKey } from '@/lib/format';
import type { Book, BookStatus } from '@/lib/types';

type LibraryTab = 'shelf' | 'discover';
type ShelfFilter = 'all' | BookStatus | 'favorites';

const STATUS_ORDER: BookStatus[] = ['reading', 'want', 'finished', 'paused'];

export function LibraryView() {
  const { account, books, saveBook, deleteBook } = useDaybloom();
  const [activeTab, setActiveTab] = useState<LibraryTab>('shelf');
  const [statusFilter, setStatusFilter] = useState<ShelfFilter>('all');
  const [shelfSearch, setShelfSearch] = useState('');

  const [detailTarget, setDetailTarget] = useState<BookDetailTarget | null>(null);
  const [authorModalName, setAuthorModalName] = useState<string | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<Book | null>(null);

  const filtered = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (statusFilter === 'favorites' && !b.favorite) return false;
      if (statusFilter !== 'all' && statusFilter !== 'favorites' && b.status !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.category?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [books, statusFilter, shelfSearch]);

  const finishedCount = books.filter((b) => b.status === 'finished').length;
  const readingCount = books.filter((b) => b.status === 'reading').length;
  const favoritesCount = books.filter((b) => b.favorite).length;
  const pagesLogged = books.reduce((sum, b) => sum + (b.currentPage || 0), 0);
  const readingGoal = account?.readingGoalYearly ?? 24;
  const goalPct = Math.min(100, Math.round((finishedCount / Math.max(1, readingGoal)) * 100));

  const bumpPages = async (b: Book, delta: number) => {
    const next = Math.max(0, Math.min(b.totalPages, b.currentPage + delta));
    const nextStatus: BookStatus =
      next >= b.totalPages ? 'finished' : b.status === 'want' ? 'reading' : b.status;
    await saveBook(
      {
        title: b.title,
        author: b.author,
        category: b.category,
        coverColor: b.coverColor,
        spineAccent: b.spineAccent,
        status: nextStatus,
        currentPage: next,
        totalPages: b.totalPages,
        rating: b.rating,
        notes: b.notes,
        startDate: b.startDate || todayKey(),
        completionDate: nextStatus === 'finished' ? todayKey() : b.completionDate,
        workKey: b.workKey,
        coverUrl: b.coverUrl,
        description: b.description,
        firstPublishYear: b.firstPublishYear,
        isbn: b.isbn,
        publisher: b.publisher,
        favorite: b.favorite,
      },
      b.id
    );
  };

  const toggleFavorite = async (b: Book) => {
    await saveBook(
      {
        title: b.title,
        author: b.author,
        category: b.category,
        coverColor: b.coverColor,
        spineAccent: b.spineAccent,
        status: b.status,
        currentPage: b.currentPage,
        totalPages: b.totalPages,
        rating: b.rating,
        notes: b.notes,
        startDate: b.startDate,
        completionDate: b.completionDate,
        workKey: b.workKey,
        coverUrl: b.coverUrl,
        description: b.description,
        firstPublishYear: b.firstPublishYear,
        isbn: b.isbn,
        publisher: b.publisher,
        favorite: !b.favorite,
      },
      b.id
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">Library</h1>
          <p className="text-sm text-ink-muted mt-1 tabular-nums">
            {finishedCount} of {readingGoal} books finished this year ({goalPct}%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-sand">
            <button
              type="button"
              onClick={() => setActiveTab('shelf')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                activeTab === 'shelf' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LibraryIcon className="w-3.5 h-3.5" />
              My shelf ({books.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                activeTab === 'discover'
                  ? 'bg-card text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Discover
            </button>
          </div>

          <button type="button" onClick={() => setManualModalOpen(true)} className={secondaryBtnClass}>
            <Plus className="w-4 h-4" />
            Add manually
          </button>
        </div>
      </header>

      {/* Illustrated Wooden Bookshelf Showcase */}
      <section className="rounded-[1.75rem] bg-[#4E3629] p-6 sm:p-8 shadow-lg border border-[#3C281E]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs text-[#CEBFA9]">Annual reading shelf</p>
            <div className="mt-2 w-60 max-w-full h-2.5 rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#D9B675] transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-end gap-5 text-[#F5EFE3]">
            <div className="text-right">
              <p className="font-editorial text-2xl sm:text-3xl tabular-nums leading-none">
                {books.length}
              </p>
              <p className="text-[11px] text-[#CEBFA9] mt-1">books saved</p>
            </div>
            <div className="text-right hidden sm:block">
              <p className="font-editorial text-2xl sm:text-3xl tabular-nums leading-none">
                {readingCount}
              </p>
              <p className="text-[11px] text-[#CEBFA9] mt-1">reading</p>
            </div>
            <div className="text-right hidden sm:block">
              <p className="font-editorial text-2xl sm:text-3xl tabular-nums leading-none">
                {pagesLogged.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#CEBFA9] mt-1">pages logged</p>
            </div>
          </div>
        </div>

        <div className="flex items-end gap-3 sm:gap-4 border-b-[12px] border-[#6E4D3A] pb-0 px-2 pt-3 overflow-x-auto min-h-[168px]">
          {books.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 w-full py-8">
              <p className="text-sm text-[#E0D2BE]">
                Your walnut bookshelf awaits its first volume.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('discover')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D9B675] text-[#35261D] text-xs font-medium hover:opacity-90 transition-opacity"
              >
                <Compass className="w-3.5 h-3.5" />
                Discover books
              </button>
            </div>
          ) : (
            books.map((b, idx) => {
              const sizeClass = [
                'h-[136px] w-[92px]',
                'h-[126px] w-[86px]',
                'h-[140px] w-[95px]',
                'h-[128px] w-[88px]',
                'h-[134px] w-[90px]',
                'h-[122px] w-[82px]',
              ][idx % 6];
              const tilt = idx % 7 === 2 ? '-rotate-2 origin-bottom' : '';
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setDetailTarget({ savedBook: b })}
                  title={`${b.title} by ${b.author}`}
                  className={`relative group shrink-0 transition-transform duration-200 hover:-translate-y-2 focus:outline-none focus:ring-2 focus:ring-[#D9B675] rounded-[5px] ${tilt}`}
                >
                  <BookCover
                    src={b.coverUrl}
                    title={b.title}
                    author={b.author}
                    isbn={b.isbn}
                    coverColor={b.coverColor}
                    spineAccent={b.spineAccent}
                    compact
                    autoResolve
                    className={`${sizeClass} rounded-b-[2px] shadow-[0_8px_18px_rgba(0,0,0,0.45)] ring-1 ring-white/10`}
                  />
                  {b.favorite && (
                    <span
                      aria-label="Favorite book"
                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#4E3629]/85 text-[#F1B8AC] flex items-center justify-center shadow"
                    >
                      <Heart className="w-2.5 h-2.5 fill-current" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>

      {activeTab === 'discover' ? (
        <LibraryDiscover
          savedBooks={books}
          onSelectBook={(book) => setDetailTarget({ openLibraryBook: book })}
          onSelectAuthor={(name) => setAuthorModalName(name)}
        />
      ) : (
        <div className="space-y-5">
          {/* Shelf Filters + Local Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-full bg-sand overflow-x-auto max-w-full w-fit">
              {(['all', ...STATUS_ORDER, 'favorites'] as ShelfFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {st === 'all'
                    ? 'All books'
                    : st === 'favorites'
                      ? `Favorites (${favoritesCount})`
                      : BOOK_STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            {books.length > 0 && (
              <div className="relative w-full md:w-64">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shelfSearch}
                  onChange={(e) => setShelfSearch(e.target.value)}
                  placeholder="Filter your shelf..."
                  aria-label="Filter saved books"
                  className={`${inputClass} py-2 pl-9 text-xs`}
                />
              </div>
            )}
          </div>

          {/* Book Cards */}
          {filtered.length === 0 ? (
            <EmptyState
              title={
                books.length === 0 ? 'Your library is empty' : 'No books match this filter'
              }
              description={
                books.length === 0
                  ? 'Discover real books through Open Library to see covers, summaries, and author details, or add a book manually.'
                  : 'Try switching shelves, clearing your filter, or discovering a new title.'
              }
              actionLabel={books.length === 0 ? 'Discover books' : 'Show all books'}
              onAction={() => {
                if (books.length === 0) {
                  setActiveTab('discover');
                } else {
                  setStatusFilter('all');
                  setShelfSearch('');
                }
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map((b) => {
                const pct =
                  b.totalPages > 0
                    ? Math.min(100, Math.round((b.currentPage / b.totalPages) * 100))
                    : 0;
                const clickableAuthor =
                  b.author && b.author.toLowerCase() !== 'unknown author';
                return (
                  <article key={b.id} className="daybloom-card p-5 flex gap-4 group">
                    <button
                      type="button"
                      onClick={() => setDetailTarget({ savedBook: b })}
                      className="shrink-0 focus:outline-none focus:ring-2 focus:ring-[#789783] rounded-lg"
                    >
                      <BookCover
                        src={b.coverUrl}
                        title={b.title}
                        author={b.author}
                        isbn={b.isbn}
                        coverColor={b.coverColor}
                        spineAccent={b.spineAccent}
                        compact
                        autoResolve
                        className="w-20 h-28 transition-transform duration-200 group-hover:-translate-y-0.5"
                      />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] text-ink-muted">
                            {BOOK_STATUS_LABELS[b.status]}
                            {b.firstPublishYear ? ` · ${b.firstPublishYear}` : ''}
                          </p>
                          <button
                            type="button"
                            onClick={() => void toggleFavorite(b)}
                            aria-label={
                              b.favorite
                                ? `Remove ${b.title} from favorites`
                                : `Favorite ${b.title}`
                            }
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                              b.favorite
                                ? 'text-[#B25C4F] bg-[#F1DCD7]/70'
                                : 'text-ink-muted/60 hover:bg-sand hover:text-ink'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${b.favorite ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailTarget({ savedBook: b })}
                          className="text-left font-editorial text-lg text-ink leading-snug line-clamp-1 hover:text-[#5C7B67] transition-colors mt-0.5"
                        >
                          {b.title}
                        </button>

                        {clickableAuthor ? (
                          <button
                            type="button"
                            onClick={() => setAuthorModalName(b.author)}
                            className="text-left text-xs text-ink-muted hover:text-[#5C7B67] hover:underline truncate block max-w-full"
                          >
                            {b.author}
                          </button>
                        ) : (
                          <p className="text-xs text-ink-muted truncate">{b.author}</p>
                        )}

                        <div
                          className="flex items-center gap-0.5 mt-1.5"
                          title={b.rating > 0 ? `Your rating: ${b.rating}/5` : 'Not rated yet'}
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                b.rating >= s ? 'fill-[#C99B4E] text-[#C99B4E]' : 'text-line'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 mt-3">
                        <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                          <span>
                            {b.currentPage} / {b.totalPages} pages
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-sand overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: b.coverColor }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-3">
                            {b.status !== 'finished' && (
                              <button
                                type="button"
                                onClick={() => void bumpPages(b, 15)}
                                className="text-xs font-medium text-[#5C7B67] hover:underline"
                              >
                                +15 pages
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailTarget({ savedBook: b })}
                              className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
                            >
                              <BookOpen className="w-3 h-3" />
                              Details
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDeleting(b)}
                            aria-label={`Delete ${b.title}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Rich Book Detail Modal (saved + Open Library books) */}
      <BookDetailModal
        target={detailTarget}
        savedBooks={books}
        onClose={() => setDetailTarget(null)}
        onSave={saveBook}
        onDelete={deleteBook}
        onSelectAuthor={(name) => setAuthorModalName(name)}
        onSelectRelated={(book) => setDetailTarget({ openLibraryBook: book })}
      />

      {/* Real Open Library Author Modal */}
      <AuthorModal
        authorName={authorModalName}
        savedBooks={books}
        onClose={() => setAuthorModalName(null)}
        onSelectBook={(book) => {
          setAuthorModalName(null);
          setDetailTarget({ openLibraryBook: book });
        }}
      />

      {/* Manual Book Entry Modal */}
      <ManualAddBookModal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        onSave={saveBook}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remove book?"
        message={`Remove "${deleting?.title}" from your library?`}
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteBook(deleting.id);
        }}
      />
    </div>
  );
}

function ManualAddBookModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (
    book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<string>;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Add book manually">
      {open && <ManualAddBookForm key="manual-add" onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

function ManualAddBookForm({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (
    book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<string>;
}) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Fiction');
  const [status, setStatus] = useState<BookStatus>('want');
  const [currentPage, setCurrentPage] = useState('0');
  const [totalPages, setTotalPages] = useState('280');
  const [isbn, setIsbn] = useState('');
  const [publisher, setPublisher] = useState('');
  const [rating, setRating] = useState(0);
  const [coverColor, setCoverColor] = useState(BOOK_SPINE_COLORS[0].bg);
  const [spineAccent, setSpineAccent] = useState(BOOK_SPINE_COLORS[0].accent);
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    const total = Math.max(1, Math.min(20000, Number(totalPages) || 1));
    const cur =
      status === 'finished' ? total : Math.max(0, Math.min(total, Number(currentPage) || 0));
    await onSave({
      title: title.trim().slice(0, 200),
      author: author.trim().slice(0, 140),
      category: category.trim().slice(0, 50) || undefined,
      coverColor,
      spineAccent,
      status,
      currentPage: cur,
      totalPages: total,
      rating,
      notes: notes.trim().slice(0, 1000) || undefined,
      isbn: isbn.trim().slice(0, 40) || undefined,
      publisher: publisher.trim().slice(0, 200) || undefined,
      startDate: status === 'reading' ? todayKey() : undefined,
      completionDate: status === 'finished' ? todayKey() : undefined,
      favorite: false,
    });
    onClose();
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Author</label>
          <input
            type="text"
            required
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Shelf status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as BookStatus)}
            className={inputClass}
          >
            {STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {BOOK_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Current page</label>
          <input
            type="number"
            min="0"
            max="20000"
            value={currentPage}
            onChange={(e) => setCurrentPage(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Total pages</label>
          <input
            type="number"
            min="1"
            max="20000"
            value={totalPages}
            onChange={(e) => setTotalPages(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>ISBN (optional)</label>
          <input
            type="text"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Publisher (optional)</label>
          <input
            type="text"
            value={publisher}
            onChange={(e) => setPublisher(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Your rating</label>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setRating(rating === s ? 0 : s)}
              className="p-1.5 rounded-lg hover:bg-sand"
            >
              <Star
                className={`w-5 h-5 ${
                  rating >= s ? 'fill-[#C99B4E] text-[#C99B4E]' : 'text-ink-muted/40'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Spine color</label>
        <div className="flex flex-wrap gap-2">
          {BOOK_SPINE_COLORS.map((sc) => (
            <button
              key={sc.bg}
              type="button"
              onClick={() => {
                setCoverColor(sc.bg);
                setSpineAccent(sc.accent);
              }}
              className={`w-8 h-8 rounded-lg border-2 ${
                coverColor === sc.bg ? 'border-ink scale-105' : 'border-transparent'
              }`}
              style={{ backgroundColor: sc.bg }}
            />
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Notes & favorite quotes</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm text-ink-muted hover:text-ink"
        >
          Cancel
        </button>
        <button type="submit" className={primaryBtnClass}>
          Add to shelf
        </button>
      </div>
    </form>
  );
}

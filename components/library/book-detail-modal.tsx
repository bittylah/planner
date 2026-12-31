'use client';

import React, { useEffect, useState } from 'react';
import {
  Star,
  Heart,
  Trash2,
  Plus,
  Check,
  ExternalLink,
  BookOpen,
  Calendar,
  Hash,
  Building2,
  FileText,
  User,
} from 'lucide-react';
import {
  Modal,
  ConfirmDialog,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { BookCover } from '@/components/library/book-cover';
import {
  findWorkMetadataByTitle,
  getBooksByAuthor,
  getWorkDetails,
  pickSpinePalette,
  type OpenLibraryBookSummary,
} from '@/lib/open-library';
import { todayKey } from '@/lib/format';
import type { Book, BookStatus } from '@/lib/types';

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  reading: 'Currently reading',
  want: 'Want to read',
  finished: 'Finished',
  paused: 'Paused',
};

export const BOOK_SPINE_COLORS = [
  { bg: '#5B7693', accent: '#F2E7CE' },
  { bg: '#C99B4E', accent: '#3F3B34' },
  { bg: '#6E8F78', accent: '#F4EFE3' },
  { bg: '#8B799E', accent: '#F5EEF8' },
  { bg: '#A46D61', accent: '#F7EDE9' },
  { bg: '#3C546B', accent: '#E2D0AD' },
  { bg: '#7A5847', accent: '#EFE0CA' },
  { bg: '#D8CFC2', accent: '#4D443A' },
];

export interface BookDetailTarget {
  savedBook?: Book;
  openLibraryBook?: OpenLibraryBookSummary;
}

interface BookDetailModalProps {
  target: BookDetailTarget | null;
  savedBooks: Book[];
  onClose: () => void;
  onSave: (
    book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<string>;
  onDelete: (id: string) => Promise<void>;
  onSelectAuthor: (authorName: string) => void;
  onSelectRelated: (book: OpenLibraryBookSummary) => void;
}

export function BookDetailModal({
  target,
  savedBooks,
  onClose,
  onSave,
  onDelete,
  onSelectAuthor,
  onSelectRelated,
}: BookDetailModalProps) {
  const modalKey = target
    ? `${target.savedBook?.id || 'new'}|${target.openLibraryBook?.workKey || target.savedBook?.workKey || target.openLibraryBook?.title || target.savedBook?.title}`
    : 'closed';

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={target?.savedBook?.title || target?.openLibraryBook?.title || 'Book details'}
      maxWidth="max-w-3xl"
    >
      {target && (
        <BookDetailBody
          key={modalKey}
          target={target}
          savedBooks={savedBooks}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
          onSelectAuthor={onSelectAuthor}
          onSelectRelated={onSelectRelated}
        />
      )}
    </Modal>
  );
}

function findMatchingSavedBook(
  target: BookDetailTarget,
  savedBooks: Book[]
): Book | undefined {
  if (target.savedBook) return target.savedBook;
  const ol = target.openLibraryBook;
  if (!ol) return undefined;
  if (ol.workKey) {
    const byKey = savedBooks.find((b) => b.workKey && b.workKey === ol.workKey);
    if (byKey) return byKey;
  }
  const titleLower = ol.title.trim().toLowerCase();
  const authorLower = ol.author.trim().toLowerCase();
  return savedBooks.find(
    (b) =>
      b.title.trim().toLowerCase() === titleLower &&
      b.author.trim().toLowerCase() === authorLower
  );
}

function BookDetailBody({
  target,
  savedBooks,
  onClose,
  onSave,
  onDelete,
  onSelectAuthor,
  onSelectRelated,
}: {
  target: BookDetailTarget;
  savedBooks: Book[];
  onClose: () => void;
  onSave: (
    book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<string>;
  onDelete: (id: string) => Promise<void>;
  onSelectAuthor: (authorName: string) => void;
  onSelectRelated: (book: OpenLibraryBookSummary) => void;
}) {
  const existing = findMatchingSavedBook(target, savedBooks);
  const ol = target.openLibraryBook;
  const title = existing?.title || ol?.title || 'Untitled';
  const author = existing?.author || ol?.author || 'Unknown Author';
  const defaultPalette = pickSpinePalette(`${title}${author}`);

  const [status, setStatus] = useState<BookStatus>(existing?.status || 'want');
  const [favorite, setFavorite] = useState<boolean>(Boolean(existing?.favorite));
  const [currentPage, setCurrentPage] = useState<string>(String(existing?.currentPage ?? 0));
  const [totalPages, setTotalPages] = useState<string>(
    String(existing?.totalPages ?? ol?.pageCount ?? 300)
  );
  const [rating, setRating] = useState<number>(existing?.rating ?? 0);
  const [notes, setNotes] = useState<string>(existing?.notes || '');
  const [category, setCategory] = useState<string>(
    existing?.category || ol?.subjects?.[0] || 'General'
  );
  const [coverColor, setCoverColor] = useState<string>(existing?.coverColor || defaultPalette.bg);
  const [spineAccent, setSpineAccent] = useState<string>(
    existing?.spineAccent || defaultPalette.accent
  );

  const [description, setDescription] = useState<string | undefined>(existing?.description);
  const [resolvedMeta, setResolvedMeta] = useState<{
    workKey?: string;
    coverUrl?: string;
    firstPublishYear?: number;
    isbn?: string;
    publisher?: string;
    pageCount?: number;
    subjects?: string[];
  }>({
    workKey: existing?.workKey || ol?.workKey,
    coverUrl: existing?.coverUrl || ol?.coverUrlLarge || ol?.coverUrl,
    firstPublishYear: existing?.firstPublishYear ?? ol?.firstPublishYear,
    isbn: existing?.isbn || ol?.isbn,
    publisher: existing?.publisher || ol?.publisher,
    pageCount: ol?.pageCount,
    subjects: ol?.subjects,
  });

  const [loadingDetails, setLoadingDetails] = useState(true);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [relatedBooks, setRelatedBooks] = useState<OpenLibraryBookSummary[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const initialWorkKey = existing?.workKey || ol?.workKey || '';
  const initialHasDesc = Boolean(existing?.description);
  const initialHasMeta = Boolean(
    (existing?.firstPublishYear || ol?.firstPublishYear) &&
      (existing?.isbn || ol?.isbn) &&
      (existing?.publisher || ol?.publisher)
  );

  useEffect(() => {
    let cancelled = false;

    async function fetchDetails() {
      let workKey = initialWorkKey;
      try {
        // If we lack a workKey or basic metadata (e.g., manual entry or trending/subject item), look up via Open Library search
        if (!workKey || !initialHasMeta) {
          const matched = await findWorkMetadataByTitle(title, author);
          if (!cancelled && matched) {
            workKey = workKey || matched.workKey;
            setResolvedMeta((prev) => ({
              workKey: prev.workKey || matched.workKey || undefined,
              coverUrl: prev.coverUrl || matched.coverUrlLarge || matched.coverUrl,
              firstPublishYear: prev.firstPublishYear ?? matched.firstPublishYear,
              isbn: prev.isbn || matched.isbn,
              publisher: prev.publisher || matched.publisher,
              pageCount: prev.pageCount ?? matched.pageCount,
              subjects: prev.subjects?.length ? prev.subjects : matched.subjects,
            }));
          }
        }

        if (workKey && workKey.startsWith('/works/')) {
          const workDetails = await getWorkDetails(workKey);
          if (!cancelled && workDetails) {
            if (workDetails.description && !initialHasDesc) {
              setDescription(workDetails.description);
            } else if (workDetails.description) {
              setDescription((prev) => prev || workDetails.description);
            }
            if (workDetails.subjects.length > 0) {
              setResolvedMeta((prev) => ({
                ...prev,
                workKey: prev.workKey || workDetails.workKey,
                subjects: prev.subjects?.length ? prev.subjects : workDetails.subjects.slice(0, 6),
              }));
            }
          }
        }
        if (!cancelled) setDetailsError(null);
      } catch {
        if (!cancelled) {
          setDetailsError('Could not retrieve extra details from Open Library right now.');
        }
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    }

    async function fetchRelated() {
      if (!author || author.toLowerCase() === 'unknown author') return;
      setLoadingRelated(true);
      try {
        const byAuthor = await getBooksByAuthor(author, 8);
        if (cancelled) return;
        const currentTitleLower = title.trim().toLowerCase();
        const filtered = byAuthor
          .filter(
            (b) =>
              b.title.trim().toLowerCase() !== currentTitleLower &&
              (!initialWorkKey || b.workKey !== initialWorkKey)
          )
          .slice(0, 4);
        setRelatedBooks(filtered);
      } catch {
        // Non-critical secondary list
      } finally {
        if (!cancelled) setLoadingRelated(false);
      }
    }

    void fetchDetails();
    void fetchRelated();

    return () => {
      cancelled = true;
    };
  }, [title, author, initialWorkKey, initialHasDesc, initialHasMeta]);

  const handleSave = async (overrideStatus?: BookStatus) => {
    const nextStatus = overrideStatus ?? status;
    const total = Math.max(1, Math.min(20000, Number(totalPages) || 300));
    const curRaw = Number(currentPage) || 0;
    const cur = nextStatus === 'finished' ? total : Math.max(0, Math.min(total, curRaw));

    setSaving(true);
    try {
      await onSave(
        {
          title: title.slice(0, 200),
          author: author.slice(0, 140),
          category: category.trim().slice(0, 50) || undefined,
          coverColor,
          spineAccent,
          status: nextStatus,
          currentPage: cur,
          totalPages: total,
          rating: Math.max(0, Math.min(5, rating)),
          notes: notes.trim().slice(0, 1000) || undefined,
          startDate:
            existing?.startDate || (nextStatus === 'reading' ? todayKey() : undefined),
          completionDate:
            nextStatus === 'finished'
              ? existing?.completionDate || todayKey()
              : undefined,
          workKey: resolvedMeta.workKey?.slice(0, 128) || undefined,
          coverUrl: resolvedMeta.coverUrl?.slice(0, 500) || undefined,
          description: description?.slice(0, 4000) || undefined,
          firstPublishYear:
            resolvedMeta.firstPublishYear &&
            resolvedMeta.firstPublishYear >= 0 &&
            resolvedMeta.firstPublishYear <= 2100
              ? resolvedMeta.firstPublishYear
              : undefined,
          isbn: resolvedMeta.isbn?.slice(0, 40) || undefined,
          publisher: resolvedMeta.publisher?.slice(0, 200) || undefined,
          favorite,
        },
        existing?.id
      );
      if (overrideStatus) {
        setStatus(overrideStatus);
        if (overrideStatus === 'finished') setCurrentPage(String(total));
      } else {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const displayPageCount = existing?.totalPages ?? resolvedMeta.pageCount;
  const openLibraryUrl =
    resolvedMeta.workKey && resolvedMeta.workKey.startsWith('/')
      ? `https://openlibrary.org${resolvedMeta.workKey}`
      : null;

  return (
    <div className="space-y-6">
      {/* Top Hero */}
      <div className="flex flex-col sm:flex-row gap-6">
        <div className="flex flex-col items-center sm:items-start gap-3 shrink-0">
          <BookCover
            src={resolvedMeta.coverUrl}
            title={title}
            author={author}
            isbn={resolvedMeta.isbn}
            coverColor={coverColor}
            spineAccent={spineAccent}
            autoResolve
            className="w-36 h-52 sm:w-40 sm:h-60 shadow-lg"
          />
          {existing && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C7B67]">
              <Check className="w-3.5 h-3.5" />
              On your shelf · {BOOK_STATUS_LABELS[existing.status]}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectAuthor(author)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C7B67] hover:underline"
            >
              <User className="w-3.5 h-3.5" />
              {author}
            </button>
            <p className="text-xs text-ink-muted">
              Click the author name to view their biography and more books.
            </p>
          </div>

          {/* Metadata facts — only real values */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-sand/60 px-3 py-2 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-ink-muted">First published</p>
                <p className="font-medium text-ink tabular-nums">
                  {resolvedMeta.firstPublishYear || 'Unavailable'}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-sand/60 px-3 py-2 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-ink-muted">Pages</p>
                <p className="font-medium text-ink tabular-nums">
                  {displayPageCount ? `${displayPageCount} pages` : 'Unavailable'}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-sand/60 px-3 py-2 flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-ink-muted">Publisher</p>
                <p className="font-medium text-ink truncate">
                  {resolvedMeta.publisher || 'Unavailable'}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-sand/60 px-3 py-2 flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-ink-muted">ISBN</p>
                <p className="font-medium text-ink tabular-nums truncate">
                  {resolvedMeta.isbn || 'Unavailable'}
                </p>
              </div>
            </div>
          </div>

          {resolvedMeta.workKey && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span className="truncate">Open Library ID: {resolvedMeta.workKey}</span>
              {openLibraryUrl && (
                <a
                  href={openLibraryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#5C7B67] hover:underline shrink-0"
                >
                  View on Open Library
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {/* Description */}
          <div className="space-y-1.5 pt-1">
            <h3 className="text-xs font-medium text-ink-muted">Summary</h3>
            {loadingDetails && !description ? (
              <div className="space-y-2 animate-pulse">
                <div className="h-3 w-full rounded bg-sand" />
                <div className="h-3 w-11/12 rounded bg-sand" />
                <div className="h-3 w-3/4 rounded bg-sand" />
              </div>
            ) : description ? (
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto pr-1">
                {description}
              </p>
            ) : (
              <p className="text-sm text-ink-muted italic">
                {detailsError || 'No summary is available from Open Library for this edition.'}
              </p>
            )}
          </div>

          {resolvedMeta.subjects && resolvedMeta.subjects.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {resolvedMeta.subjects.slice(0, 6).map((subj) => (
                <span
                  key={subj}
                  className="px-2.5 py-1 rounded-full bg-sand text-[11px] text-ink-muted"
                >
                  {subj}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shelf & Progress Controls */}
      <section className="rounded-2xl bg-sand/45 border border-line p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#5C7B67]" />
            <h3 className="font-editorial text-lg text-ink">
              {existing ? 'Your reading log' : 'Add to your shelf'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setFavorite((f) => !f)}
            aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              favorite
                ? 'bg-[#F1DCD7] border-[#D9A79D] text-[#A44E43]'
                : 'bg-card border-line text-ink-muted hover:text-ink'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favorite ? 'fill-current' : ''}`} />
            {favorite ? 'Favorited' : 'Favorite'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Shelf status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BookStatus)}
              className={inputClass}
            >
              {(['want', 'reading', 'finished', 'paused'] as BookStatus[]).map((st) => (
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
              placeholder="e.g. Fiction, Science"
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
            <label className={labelClass}>
              Total pages {!existing && !resolvedMeta.pageCount ? '(editable estimate)' : ''}
            </label>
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label className={labelClass}>Your rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(rating === s ? 0 : s)}
                  aria-label={`Rate ${s} out of 5`}
                  className="p-1.5 rounded-lg hover:bg-card transition-colors"
                >
                  <Star
                    className={`w-5 h-5 ${
                      rating >= s ? 'fill-[#C99B4E] text-[#C99B4E]' : 'text-ink-muted/35'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs text-ink-muted ml-2">
                {rating > 0 ? `${rating} / 5` : 'Not rated'}
              </span>
            </div>
          </div>

          <div>
            <label className={labelClass}>Spine accent</label>
            <div className="flex flex-wrap gap-1.5">
              {BOOK_SPINE_COLORS.map((sc) => (
                <button
                  key={sc.bg}
                  type="button"
                  onClick={() => {
                    setCoverColor(sc.bg);
                    setSpineAccent(sc.accent);
                  }}
                  aria-label={`Spine color ${sc.bg}`}
                  className={`w-6 h-6 rounded-md border-2 transition-transform ${
                    coverColor === sc.bg ? 'border-ink scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: sc.bg }}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className={labelClass}>Personal notes & favorite quotes</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Save thoughts, key takeaways, or a passage you loved..."
            className={inputClass}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {existing ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B25C4F] hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove from shelf
            </button>
          ) : (
            <span className="text-xs text-ink-muted">Saved securely to your Daybloom library</span>
          )}

          <div className="flex items-center gap-2">
            {!existing && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('reading')}
                className={secondaryBtnClass}
              >
                Start reading
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className={primaryBtnClass}
            >
              {existing ? (
                <>
                  <Check className="w-4 h-4" />
                  Save changes
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add to shelf
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Related books by same author (real Open Library results) */}
      {(loadingRelated || relatedBooks.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-lg text-ink">More by {author}</h3>
            <button
              type="button"
              onClick={() => onSelectAuthor(author)}
              className="text-xs font-medium text-[#5C7B67] hover:underline"
            >
              View author
            </button>
          </div>
          {loadingRelated ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-[2/3] rounded-lg bg-sand" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedBooks.map((rel, idx) => {
                const pal = pickSpinePalette(rel.title + rel.author);
                return (
                  <button
                    key={`${rel.workKey || rel.title}-${idx}`}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-left group flex flex-col gap-1.5 min-w-0"
                  >
                    <BookCover
                      src={rel.coverUrl}
                      title={rel.title}
                      author={rel.author}
                      coverColor={pal.bg}
                      spineAccent={pal.accent}
                      className="w-full aspect-[2/3] transition-transform duration-200 group-hover:-translate-y-1"
                    />
                    <p className="text-xs font-medium text-ink line-clamp-2 leading-snug group-hover:text-[#5C7B67] transition-colors">
                      {rel.title}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {existing && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          onClose={() => setConfirmDeleteOpen(false)}
          title="Remove book?"
          message={`Remove "${existing.title}" from your library?`}
          confirmLabel="Remove"
          destructive
          onConfirm={async () => {
            await onDelete(existing.id);
            onClose();
          }}
        />
      )}
    </div>
  );
}

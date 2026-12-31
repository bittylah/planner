'use client';

import React, { useEffect, useState } from 'react';
import { User, AlertCircle, Check, RefreshCw } from 'lucide-react';
import { Modal } from '@/components/ui/primitives';
import { BookCover } from '@/components/library/book-cover';
import {
  getAuthorInfo,
  getBooksByAuthor,
  pickSpinePalette,
  type OpenLibraryAuthorInfo,
  type OpenLibraryBookSummary,
} from '@/lib/open-library';
import type { Book } from '@/lib/types';

interface AuthorModalProps {
  authorName: string | null;
  savedBooks: Book[];
  onClose: () => void;
  onSelectBook: (book: OpenLibraryBookSummary) => void;
}

export function AuthorModal({ authorName, savedBooks, onClose, onSelectBook }: AuthorModalProps) {
  return (
    <Modal
      open={Boolean(authorName)}
      onClose={onClose}
      title={authorName || 'Author'}
      maxWidth="max-w-3xl"
    >
      {authorName && (
        <AuthorModalBody
          key={authorName}
          authorName={authorName}
          savedBooks={savedBooks}
          onSelectBook={onSelectBook}
        />
      )}
    </Modal>
  );
}

function AuthorModalBody({
  authorName,
  savedBooks,
  onSelectBook,
}: {
  authorName: string;
  savedBooks: Book[];
  onSelectBook: (book: OpenLibraryBookSummary) => void;
}) {
  const [info, setInfo] = useState<OpenLibraryAuthorInfo | null>(null);
  const [works, setWorks] = useState<OpenLibraryBookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [authorInfo, authorBooks] = await Promise.all([
          getAuthorInfo(authorName),
          getBooksByAuthor(authorName, 18),
        ]);
        if (cancelled) return;
        setInfo(authorInfo);
        setWorks(authorBooks);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load author information right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [authorName, retryCount]);

  const savedKeys = new Set(savedBooks.map((b) => b.workKey).filter(Boolean));
  const savedTitles = new Set(savedBooks.map((b) => b.title.trim().toLowerCase()));

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex flex-col sm:flex-row gap-5">
          <div className="w-28 h-28 rounded-2xl bg-sand shrink-0" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-40 rounded bg-sand" />
            <div className="h-3 w-full rounded bg-sand" />
            <div className="h-3 w-5/6 rounded bg-sand" />
            <div className="h-3 w-2/3 rounded bg-sand" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-[2/3] rounded-lg bg-sand" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-[#F6E6E2] dark:bg-[#3A2825] border border-[#DFB9B0] dark:border-[#6A453E] p-5 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#B25C4F] shrink-0 mt-0.5" />
        <div className="space-y-2">
          <p className="text-sm text-ink font-medium">Could not load author details</p>
          <p className="text-xs text-ink-muted">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setRetryCount((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C7B67] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row gap-5">
        <div className="w-28 h-28 rounded-2xl bg-sand overflow-hidden shrink-0 flex items-center justify-center border border-line">
          {info?.photoUrl && !photoFailed ? (
            <img
              src={info.photoUrl}
              alt={info.name || authorName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={() => setPhotoFailed(true)}
              onLoad={(e) => {
                if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth <= 2) {
                  setPhotoFailed(true);
                }
              }}
            />
          ) : (
            <User className="w-10 h-10 text-ink-muted/60" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            {(info?.birthDate || info?.deathDate) && (
              <span>
                {info.birthDate || '?'} {info.deathDate ? `– ${info.deathDate}` : ''}
              </span>
            )}
            {typeof info?.workCount === 'number' && info.workCount > 0 && (
              <span className="tabular-nums">{info.workCount} works on Open Library</span>
            )}
            {info?.topWork && (
              <span>
                Notable work: <strong className="font-medium text-ink">{info.topWork}</strong>
              </span>
            )}
          </div>
          {info?.bio ? (
            <p className="text-sm text-ink-muted leading-relaxed whitespace-pre-line line-clamp-6">
              {info.bio}
            </p>
          ) : (
            <p className="text-sm text-ink-muted italic">
              No biography is available from Open Library for this author.
            </p>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-editorial text-lg text-ink">Books by {info?.name || authorName}</h3>
          <span className="text-xs text-ink-muted tabular-nums">{works.length} found</span>
        </div>

        {works.length === 0 ? (
          <p className="text-sm text-ink-muted py-6 text-center rounded-2xl bg-sand/50">
            No books were returned from Open Library for this author.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {works.map((book, index) => {
              const palette = pickSpinePalette(book.title + book.author);
              const inLibrary =
                (book.workKey && savedKeys.has(book.workKey)) ||
                savedTitles.has(book.title.trim().toLowerCase());
              return (
                <button
                  key={`${book.workKey || book.title}-${index}`}
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="text-left group flex flex-col gap-2 min-w-0"
                >
                  <div className="relative aspect-[2/3] w-full">
                    <BookCover
                      src={book.coverUrl}
                      title={book.title}
                      author={book.author}
                      coverColor={palette.bg}
                      spineAccent={palette.accent}
                      className="w-full h-full transition-transform duration-200 group-hover:-translate-y-1"
                    />
                    {inLibrary && (
                      <span
                        title="In your library"
                        className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#5C7B67] text-white flex items-center justify-center shadow"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink line-clamp-2 leading-snug group-hover:text-[#5C7B67] transition-colors">
                      {book.title}
                    </p>
                    {book.firstPublishYear && (
                      <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                        {book.firstPublishYear}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

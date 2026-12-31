'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  Check,
  TrendingUp,
  Compass,
  Sparkles,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
} from 'lucide-react';
import { BookCover } from '@/components/library/book-cover';
import { inputClass, primaryBtnClass, secondaryBtnClass } from '@/components/ui/primitives';
import {
  ALL_GENRES,
  getBooksBySubject,
  getRecommendationsFromAuthors,
  getTrendingBooks,
  pickSpinePalette,
  searchOpenLibraryBooks,
  type OpenLibraryBookSummary,
  type OpenLibrarySearchResponse,
} from '@/lib/open-library';
import type { Book } from '@/lib/types';

interface LibraryDiscoverProps {
  savedBooks: Book[];
  onSelectBook: (book: OpenLibraryBookSummary) => void;
  onSelectAuthor: (authorName: string) => void;
}

export function LibraryDiscover({
  savedBooks,
  onSelectBook,
  onSelectAuthor,
}: LibraryDiscoverProps) {
  // Search state
  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchResult, setSearchResult] = useState<OpenLibrarySearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Trending state
  const [trending, setTrending] = useState<OpenLibraryBookSummary[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [trendingError, setTrendingError] = useState<string | null>(null);
  const [trendingExpanded, setTrendingExpanded] = useState(false);
  const [trendingRetry, setTrendingRetry] = useState(0);

  // Recommendations state (strictly derived from user's saved authors)
  const [recs, setRecs] = useState<OpenLibraryBookSummary[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);

  // Genre browsing state
  const [selectedGenre, setSelectedGenre] = useState<string>(ALL_GENRES[0].id);
  const [genreBooks, setGenreBooks] = useState<OpenLibraryBookSummary[]>([]);
  const [genreOffset, setGenreOffset] = useState(0);
  const [genreTotal, setGenreTotal] = useState(0);
  const [genreLoading, setGenreLoading] = useState(true);
  const [genreLoadingMore, setGenreLoadingMore] = useState(false);
  const [genreError, setGenreError] = useState<string | null>(null);
  const [genreRetry, setGenreRetry] = useState(0);

  const savedAuthorsKey = useMemo(() => {
    const authors = Array.from(
      new Set(
        savedBooks
          .map((b) => b.author.trim())
          .filter((a) => a.length > 0 && a.toLowerCase() !== 'unknown author')
      )
    )
      .slice(0, 4)
      .sort();
    return authors.join('||');
  }, [savedBooks]);

  const savedTitlesKey = useMemo(
    () => savedBooks.map((b) => b.title.trim().toLowerCase()).sort().join('||'),
    [savedBooks]
  );

  const savedWorkKeys = useMemo(
    () => new Set(savedBooks.map((b) => b.workKey).filter((k): k is string => Boolean(k))),
    [savedBooks]
  );

  const savedTitleAuthors = useMemo(
    () =>
      new Set(
        savedBooks.map((b) => `${b.title.trim().toLowerCase()}|${b.author.trim().toLowerCase()}`)
      ),
    [savedBooks]
  );

  const isInLibrary = useCallback(
    (book: OpenLibraryBookSummary): boolean => {
      if (book.workKey && savedWorkKeys.has(book.workKey)) return true;
      return savedTitleAuthors.has(
        `${book.title.trim().toLowerCase()}|${book.author.trim().toLowerCase()}`
      );
    },
    [savedWorkKeys, savedTitleAuthors]
  );

  // Load trending books
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const items = await getTrendingBooks(15);
        if (cancelled) return;
        setTrending(items);
        setTrendingError(null);
      } catch (err) {
        if (cancelled) return;
        setTrendingError(
          err instanceof Error ? err.message : 'Unable to fetch trending books from Open Library.'
        );
      } finally {
        if (!cancelled) setTrendingLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [trendingRetry]);

  // Load real recommendations derived from user's saved authors
  useEffect(() => {
    if (!savedAuthorsKey) return;
    let cancelled = false;
    const authors = savedAuthorsKey.split('||').filter(Boolean);
    const titles = savedTitlesKey ? savedTitlesKey.split('||').filter(Boolean) : [];

    async function loadRecs() {
      setRecsLoading(true);
      try {
        const items = await getRecommendationsFromAuthors(authors, titles, 10);
        if (cancelled) return;
        setRecs(items);
        setRecsError(null);
      } catch (err) {
        if (cancelled) return;
        setRecsError(
          err instanceof Error ? err.message : 'Unable to load author-based recommendations.'
        );
      } finally {
        if (!cancelled) setRecsLoading(false);
      }
    }

    void loadRecs();
    return () => {
      cancelled = true;
    };
  }, [savedAuthorsKey, savedTitlesKey]);

  // Load selected genre (offset 0)
  useEffect(() => {
    let cancelled = false;

    async function loadGenre() {
      try {
        const res = await getBooksBySubject(selectedGenre, 15, 0);
        if (cancelled) return;
        setGenreBooks(res.books);
        setGenreOffset(res.books.length);
        setGenreTotal(res.totalWorks);
        setGenreError(null);
      } catch (err) {
        if (cancelled) return;
        setGenreError(
          err instanceof Error ? err.message : 'Unable to load books for this genre.'
        );
      } finally {
        if (!cancelled) setGenreLoading(false);
      }
    }

    void loadGenre();
    return () => {
      cancelled = true;
    };
  }, [selectedGenre, genreRetry]);

  const handleLoadMoreGenre = async () => {
    setGenreLoadingMore(true);
    try {
      const res = await getBooksBySubject(selectedGenre, 15, genreOffset);
      setGenreBooks((prev) => {
        const seen = new Set(prev.map((b) => b.workKey || `${b.title}|${b.author}`));
        const additions = res.books.filter((b) => !seen.has(b.workKey || `${b.title}|${b.author}`));
        return [...prev, ...additions];
      });
      setGenreOffset((prev) => prev + res.books.length);
      setGenreTotal(res.totalWorks);
      setGenreError(null);
    } catch (err) {
      setGenreError(err instanceof Error ? err.message : 'Unable to load more books right now.');
    } finally {
      setGenreLoadingMore(false);
    }
  };

  const runSearch = async (query: string, page = 1) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await searchOpenLibraryBooks(trimmed, page, 15);
      setSearchResult(res);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Search failed. Please check your connection and try again.'
      );
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(queryInput, 1);
  };

  const clearSearch = () => {
    setQueryInput('');
    setActiveQuery('');
    setSearchResult(null);
    setSearchError(null);
  };

  const handleSelectGenre = (genreId: string) => {
    if (genreId === selectedGenre) return;
    setSelectedGenre(genreId);
    setGenreLoading(true);
    setGenreError(null);
    setGenreBooks([]);
    setGenreOffset(0);
  };

  const visibleTrending = trendingExpanded ? trending : trending.slice(0, 5);
  const selectedGenreLabel = ALL_GENRES.find((g) => g.id === selectedGenre)?.label || selectedGenre;

  return (
    <div className="space-y-9">
      {/* Search Bar */}
      <section className="daybloom-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl text-ink">Search Open Library</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Search millions of real books by title, author, ISBN, or topic.
            </p>
          </div>
          {activeQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <X className="w-3.5 h-3.5" />
              Clear search
            </button>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Try a title, author name, ISBN (e.g. 9780143127741), or keyword..."
              aria-label="Search Open Library books"
              className={`${inputClass} pl-10 pr-9`}
            />
            {queryInput && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search query"
                className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button type="submit" disabled={searchLoading || !queryInput.trim()} className={primaryBtnClass}>
            {searchLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                Search
              </>
            )}
          </button>
        </form>

        {/* Search Results */}
        {activeQuery && (
          <div className="pt-2 space-y-4">
            {searchLoading ? (
              <DiscoverGridSkeleton count={5} />
            ) : searchError ? (
              <ErrorBanner
                message={searchError}
                onRetry={() => void runSearch(activeQuery, searchResult?.page || 1)}
              />
            ) : searchResult && searchResult.books.length === 0 ? (
              <div className="rounded-2xl bg-sand/50 p-8 text-center">
                <p className="font-editorial text-lg text-ink">No books found</p>
                <p className="text-xs text-ink-muted mt-1">
                  Open Library did not return matches for &ldquo;{activeQuery}&rdquo;. Try checking the spelling or using fewer keywords.
                </p>
              </div>
            ) : searchResult ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular-nums">
                    Showing page {searchResult.page} of {searchResult.totalPages.toLocaleString()} ({searchResult.numFound.toLocaleString()} results for &ldquo;{searchResult.query}&rdquo;)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                  {searchResult.books.map((book, idx) => (
                    <DiscoverBookCard
                      key={`${book.workKey || book.title}-${idx}`}
                      book={book}
                      inLibrary={isInLibrary(book)}
                      onSelect={() => onSelectBook(book)}
                      onSelectAuthor={() => onSelectAuthor(book.author)}
                    />
                  ))}
                </div>

                {searchResult.totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
                    <button
                      type="button"
                      disabled={searchResult.page <= 1 || searchLoading}
                      onClick={() => void runSearch(activeQuery, searchResult.page - 1)}
                      className={`${secondaryBtnClass} disabled:opacity-40`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Previous
                    </button>
                    <span className="text-xs text-ink-muted tabular-nums">
                      Page {searchResult.page} / {searchResult.totalPages.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={searchResult.page >= searchResult.totalPages || searchLoading}
                      onClick={() => void runSearch(activeQuery, searchResult.page + 1)}
                      className={`${secondaryBtnClass} disabled:opacity-40`}
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </section>

      {/* Trending Weekly */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-soft-peach flex items-center justify-center text-[#A06B47]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-editorial text-2xl text-ink leading-tight">Trending this week</h2>
              <p className="text-xs text-ink-muted">Live weekly highlights from Open Library</p>
            </div>
          </div>
          {trending.length > 5 && (
            <button
              type="button"
              onClick={() => setTrendingExpanded((v) => !v)}
              className="text-xs font-medium text-[#5C7B67] hover:underline whitespace-nowrap"
            >
              {trendingExpanded ? 'Show fewer' : `View all ${trending.length}`}
            </button>
          )}
        </div>

        {trendingLoading ? (
          <DiscoverGridSkeleton count={5} />
        ) : trendingError ? (
          <ErrorBanner
            message={trendingError}
            onRetry={() => {
              setTrendingLoading(true);
              setTrendingError(null);
              setTrendingRetry((n) => n + 1);
            }}
          />
        ) : trending.length === 0 ? (
          <p className="text-sm text-ink-muted py-6">No trending books returned right now.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {visibleTrending.map((book, idx) => (
              <DiscoverBookCard
                key={`${book.workKey || book.title}-${idx}`}
                book={book}
                inLibrary={isInLibrary(book)}
                onSelect={() => onSelectBook(book)}
                onSelectAuthor={() => onSelectAuthor(book.author)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recommendations derived strictly from user's saved library authors */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-soft-green flex items-center justify-center text-[#5C7B67]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-editorial text-2xl text-ink leading-tight">More from authors you read</h2>
            <p className="text-xs text-ink-muted">
              Pulled live from Open Library using the authors on your shelf
            </p>
          </div>
        </div>

        {!savedAuthorsKey ? (
          <div className="daybloom-card p-6 text-center">
            <p className="font-editorial text-lg text-ink">Add a book to unlock author picks</p>
            <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">
              Once you save a book to your shelf, Daybloom automatically looks up other real titles by those authors from Open Library.
            </p>
          </div>
        ) : recsLoading ? (
          <DiscoverGridSkeleton count={5} />
        ) : recsError ? (
          <ErrorBanner message={recsError} />
        ) : recs.length === 0 ? (
          <div className="daybloom-card p-6 text-center">
            <p className="text-sm text-ink-muted">
              No additional titles by your saved authors were found on Open Library beyond what you already have.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {recs.map((book, idx) => (
              <DiscoverBookCard
                key={`${book.workKey || book.title}-${idx}`}
                book={book}
                inLibrary={isInLibrary(book)}
                onSelect={() => onSelectBook(book)}
                onSelectAuthor={() => onSelectAuthor(book.author)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Browse by Genre / Subject */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-muted-blue flex items-center justify-center text-[#4F6D88]">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-editorial text-2xl text-ink leading-tight">Browse by genre</h2>
            <p className="text-xs text-ink-muted">
              Explore Open Library subject shelves
              {genreTotal > 0 ? ` · ${genreTotal.toLocaleString()} works in ${selectedGenreLabel}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_GENRES.map((genre) => {
            const active = genre.id === selectedGenre;
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => handleSelectGenre(genre.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#789783] text-white shadow-xs'
                    : 'bg-sand text-ink-muted hover:text-ink hover:bg-sand/80'
                }`}
              >
                {genre.label}
              </button>
            );
          })}
        </div>

        {genreLoading ? (
          <DiscoverGridSkeleton count={10} />
        ) : genreError && genreBooks.length === 0 ? (
          <ErrorBanner
            message={genreError}
            onRetry={() => {
              setGenreLoading(true);
              setGenreError(null);
              setGenreRetry((n) => n + 1);
            }}
          />
        ) : genreBooks.length === 0 ? (
          <div className="daybloom-card p-6 text-center text-sm text-ink-muted">
            No books were returned for {selectedGenreLabel}.
          </div>
        ) : (
          <div className="space-y-5">
            {genreError && <ErrorBanner message={genreError} />}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
              {genreBooks.map((book, idx) => (
                <DiscoverBookCard
                  key={`${selectedGenre}-${book.workKey || book.title}-${idx}`}
                  book={book}
                  inLibrary={isInLibrary(book)}
                  onSelect={() => onSelectBook(book)}
                  onSelectAuthor={() => onSelectAuthor(book.author)}
                />
              ))}
            </div>

            {genreBooks.length < genreTotal && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={genreLoadingMore}
                  onClick={() => void handleLoadMoreGenre()}
                  className={secondaryBtnClass}
                >
                  {genreLoadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading more...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Load more {selectedGenreLabel.toLowerCase()} books
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function DiscoverBookCard({
  book,
  inLibrary,
  onSelect,
  onSelectAuthor,
}: {
  book: OpenLibraryBookSummary;
  inLibrary: boolean;
  onSelect: () => void;
  onSelectAuthor: () => void;
}) {
  const palette = pickSpinePalette(`${book.title}${book.author}`);
  const clickableAuthor = book.author && book.author.toLowerCase() !== 'unknown author';

  return (
    <article className="daybloom-card p-3 flex flex-col gap-2.5 group h-full transition-shadow hover:shadow-md">
      <button
        type="button"
        onClick={onSelect}
        className="relative aspect-[2/3] w-full text-left focus:outline-none focus:ring-2 focus:ring-[#789783] rounded-lg"
      >
        <BookCover
          src={book.coverUrl}
          title={book.title}
          author={book.author}
          coverColor={palette.bg}
          spineAccent={palette.accent}
          className="w-full h-full transition-transform duration-200 group-hover:-translate-y-0.5"
        />
        {inLibrary && (
          <span
            title="Already in your library"
            className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#5C7B67] text-white text-[10px] font-medium shadow"
          >
            <Check className="w-3 h-3" />
            Saved
          </span>
        )}
      </button>

      <div className="flex flex-col flex-1 min-w-0 gap-1">
        <button
          type="button"
          onClick={onSelect}
          className="text-left font-editorial text-sm text-ink leading-snug line-clamp-2 hover:text-[#5C7B67] transition-colors"
        >
          {book.title}
        </button>

        {clickableAuthor ? (
          <button
            type="button"
            onClick={onSelectAuthor}
            className="text-left text-xs text-ink-muted hover:text-[#5C7B67] hover:underline truncate"
          >
            {book.author}
          </button>
        ) : (
          <p className="text-xs text-ink-muted truncate">{book.author}</p>
        )}

        <div className="mt-auto pt-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
          <span>{book.firstPublishYear || 'Year N/A'}</span>
          {book.pageCount ? <span>{book.pageCount} p.</span> : null}
        </div>
      </div>
    </article>
  );
}

function DiscoverGridSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="daybloom-card p-3 space-y-2.5">
          <div className="aspect-[2/3] w-full rounded-lg bg-sand" />
          <div className="h-3.5 w-4/5 rounded bg-sand" />
          <div className="h-3 w-3/5 rounded bg-sand" />
        </div>
      ))}
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl bg-[#F6E6E2] dark:bg-[#3A2825] border border-[#DFB9B0] dark:border-[#6A453E] p-4 flex items-start gap-3">
      <AlertCircle className="w-4 h-4 text-[#B25C4F] shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-ink">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#5C7B67] hover:underline"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

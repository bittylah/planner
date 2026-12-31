'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { resolveBookCoverUrl } from '@/lib/open-library';

interface BookCoverProps {
  src?: string;
  title: string;
  author?: string;
  isbn?: string;
  coverColor?: string;
  spineAccent?: string;
  className?: string;
  compact?: boolean;
  /** When true, automatically look up real cover artwork via Open Library if src is missing or fails. */
  autoResolve?: boolean;
}

export function BookCover({
  src,
  title,
  author,
  isbn,
  coverColor = '#6E8F78',
  spineAccent = '#F4EFE3',
  className,
  compact = false,
  autoResolve = false,
}: BookCoverProps) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const lookupKey = `${title.trim().toLowerCase()}|${(author || '').trim().toLowerCase()}|${(isbn || '').trim()}`;
  const [resolved, setResolved] = useState<{ key: string; url: string | null }>({
    key: '',
    url: null,
  });

  const primaryValid = src && !failedUrls.includes(src) ? src : undefined;
  const resolvedValid =
    resolved.key === lookupKey && resolved.url && !failedUrls.includes(resolved.url)
      ? resolved.url
      : undefined;
  const activeSrc = primaryValid || resolvedValid;

  useEffect(() => {
    if (!autoResolve || primaryValid || resolved.key === lookupKey) return;
    let cancelled = false;

    async function fetchCover() {
      const url = await resolveBookCoverUrl({
        title,
        author,
        isbn,
        size: 'M',
      });
      if (!cancelled) {
        setResolved({ key: lookupKey, url });
      }
    }

    void fetchCover();
    return () => {
      cancelled = true;
    };
  }, [autoResolve, primaryValid, resolved.key, lookupKey, title, author, isbn]);

  const markFailed = (badUrl?: string) => {
    if (!badUrl) return;
    setFailedUrls((prev) => (prev.includes(badUrl) ? prev : [...prev, badUrl]));
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[5px] shadow-md shrink-0 select-none',
        className
      )}
      style={{ backgroundColor: coverColor, color: spineAccent }}
    >
      {activeSrc ? (
        <>
          <img
            src={activeSrc}
            alt={`${title} cover`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={() => markFailed(activeSrc)}
            onLoad={(e) => {
              // Open Library returns a 1x1 transparent GIF when an ID/ISBN has no cover image
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalWidth <= 2) {
                markFailed(activeSrc);
              }
            }}
          />
          {/* Subtle physical book-edge crease along the left binding */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-r from-black/30 via-white/15 to-transparent"
          />
        </>
      ) : (
        <div className="w-full h-full p-2 flex flex-col justify-between bg-gradient-to-br from-white/10 to-black/15">
          <div className="flex items-center justify-between gap-1 opacity-75">
            <BookOpen className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
            <span className="h-[1px] flex-1 bg-current opacity-35" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <p
              className={cn(
                'font-editorial leading-tight line-clamp-3 break-words',
                compact ? 'text-[9px]' : 'text-xs sm:text-sm'
              )}
            >
              {title}
            </p>
            {author && !compact && (
              <p className="text-[10px] opacity-80 truncate">{author}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

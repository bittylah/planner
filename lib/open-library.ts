export type CoverSize = 'S' | 'M' | 'L';

export interface OpenLibraryGenre {
  id: string;
  label: string;
}

export interface OpenLibraryBookSummary {
  workKey: string;
  title: string;
  author: string;
  authors: string[];
  coverId?: number;
  coverUrl?: string;
  coverUrlLarge?: string;
  firstPublishYear?: number;
  pageCount?: number;
  isbn?: string;
  publisher?: string;
  subjects?: string[];
  languages?: string[];
}

export interface OpenLibraryWorkDetails {
  workKey: string;
  description?: string;
  subjects: string[];
  firstPublishDate?: string;
}

export interface OpenLibraryAuthorInfo {
  key: string;
  name: string;
  bio?: string;
  photoUrl?: string;
  birthDate?: string;
  deathDate?: string;
  topWork?: string;
  workCount?: number;
}

export interface OpenLibrarySearchResponse {
  books: OpenLibraryBookSummary[];
  numFound: number;
  page: number;
  totalPages: number;
  query: string;
}

export interface OpenLibrarySubjectResponse {
  books: OpenLibraryBookSummary[];
  totalWorks: number;
  subjectId: string;
  offset: number;
}

export const ALL_GENRES: OpenLibraryGenre[] = [
  { id: 'classics', label: 'Classics' },
  { id: 'non-fiction', label: 'Non-Fiction' },
  { id: 'fantasy', label: 'Fantasy' },
  { id: 'science_fiction', label: 'Sci-Fi' },
  { id: 'mystery', label: 'Mystery' },
  { id: 'thriller', label: 'Thriller' },
  { id: 'romance', label: 'Romance' },
  { id: 'historical_fiction', label: 'Historical' },
  { id: 'biography', label: 'Biography' },
  { id: 'self_help', label: 'Self-Help' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'philosophy', label: 'Philosophy' },
  { id: 'science', label: 'Science' },
  { id: 'business', label: 'Business' },
  { id: 'young_adult', label: 'Young Adult' },
  { id: 'horror', label: 'Horror' },
  { id: 'poetry', label: 'Poetry' },
  { id: 'art', label: 'Art' },
  { id: 'cooking', label: 'Cooking' },
  { id: 'travel', label: 'Travel' },
];

export const OPEN_LIBRARY_LANGUAGE_NAMES: Record<string, string> = {
  eng: 'English',
  fre: 'French',
  spa: 'Spanish',
  ger: 'German',
  ita: 'Italian',
  por: 'Portuguese',
  rus: 'Russian',
  jpn: 'Japanese',
  chi: 'Chinese',
  ara: 'Arabic',
  hin: 'Hindi',
  dut: 'Dutch',
  swe: 'Swedish',
  nor: 'Norwegian',
  kor: 'Korean',
  pol: 'Polish',
};

const OPEN_LIBRARY_BASE = 'https://openlibrary.org';
const COVERS_BASE = 'https://covers.openlibrary.org';
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function getCached<T>(key: string): T | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = DEFAULT_CACHE_TTL_MS): void {
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, retries = 3, baseDelayMs = 700): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        // Do not retry deterministic client errors (except rate limit 429)
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          throw new Error(`Open Library returned ${response.status}`);
        }
        throw new Error(`HTTP ${response.status}`);
      }
      return response;
    } catch (err) {
      lastError = err;
      const isLast = attempt === retries - 1;
      if (isLast) break;
      await sleep(baseDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Unable to reach Open Library.');
}

async function fetchJsonCached<T>(url: string, ttlMs = DEFAULT_CACHE_TTL_MS): Promise<T> {
  const cached = getCached<T>(url);
  if (cached !== undefined) return cached;

  const existing = inFlightRequests.get(url);
  if (existing) return existing as Promise<T>;

  const promise = (async () => {
    try {
      const res = await fetchWithRetry(url);
      const data = (await res.json()) as T;
      setCached(url, data, ttlMs);
      return data;
    } finally {
      inFlightRequests.delete(url);
    }
  })();

  inFlightRequests.set(url, promise);
  return promise;
}

export function buildCoverUrl({
  coverId,
  isbn,
  size = 'M',
}: {
  coverId?: number | null;
  isbn?: string | null;
  size?: CoverSize;
}): string | undefined {
  if (coverId && Number.isFinite(coverId) && coverId > 0) {
    return `${COVERS_BASE}/b/id/${coverId}-${size}.jpg`;
  }
  const cleanIsbn = isbn?.replace(/[^0-9Xx]/g, '');
  if (cleanIsbn && (cleanIsbn.length === 10 || cleanIsbn.length === 13)) {
    return `${COVERS_BASE}/b/isbn/${cleanIsbn}-${size}.jpg`;
  }
  return undefined;
}

export function buildAuthorPhotoUrl(photoId?: number | null, size: CoverSize = 'M'): string | undefined {
  if (photoId && Number.isFinite(photoId) && photoId > 0) {
    return `${COVERS_BASE}/a/id/${photoId}-${size}.jpg`;
  }
  return undefined;
}

function extractTextField(field: unknown): string | undefined {
  if (!field) return undefined;
  if (typeof field === 'string') {
    const trimmed = field.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof field === 'object' && field !== null && 'value' in field) {
    const value = (field as { value?: unknown }).value;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }
  }
  return undefined;
}

function isLikelyIsbn(query: string): string | null {
  const stripped = query.replace(/[\s-]/g, '');
  if (/^\d{9}[\dXx]$/.test(stripped) || /^\d{13}$/.test(stripped)) {
    return stripped.toUpperCase();
  }
  return null;
}

interface RawSearchDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  number_of_pages_median?: number;
  isbn?: string[];
  publisher?: string[];
  subject?: string[];
  language?: string[];
}

interface RawTrendingWork {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
}

interface RawSubjectWork {
  key?: string;
  title?: string;
  authors?: { name?: string; key?: string }[];
  cover_id?: number;
  first_publish_year?: number;
  subject?: string[];
}

function mapSearchDoc(doc: RawSearchDoc): OpenLibraryBookSummary {
  const authors = Array.isArray(doc.author_name) && doc.author_name.length > 0
    ? doc.author_name.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
    : ['Unknown Author'];
  const firstIsbn = Array.isArray(doc.isbn) && doc.isbn.length > 0 ? doc.isbn[0] : undefined;
  const firstPublisher =
    Array.isArray(doc.publisher) && doc.publisher.length > 0 ? doc.publisher[0] : undefined;
  const coverId = typeof doc.cover_i === 'number' && doc.cover_i > 0 ? doc.cover_i : undefined;
  const workKey = typeof doc.key === 'string' ? doc.key : '';
  const languages = Array.isArray(doc.language)
    ? doc.language.map((code) => OPEN_LIBRARY_LANGUAGE_NAMES[code] || code.toUpperCase()).slice(0, 5)
    : undefined;

  return {
    workKey,
    title: doc.title?.trim() || 'Untitled',
    author: authors[0] || 'Unknown Author',
    authors,
    coverId,
    coverUrl: buildCoverUrl({ coverId, isbn: firstIsbn, size: 'M' }),
    coverUrlLarge: buildCoverUrl({ coverId, isbn: firstIsbn, size: 'L' }),
    firstPublishYear:
      typeof doc.first_publish_year === 'number' && doc.first_publish_year > 0
        ? doc.first_publish_year
        : undefined,
    pageCount:
      typeof doc.number_of_pages_median === 'number' && doc.number_of_pages_median > 0
        ? doc.number_of_pages_median
        : undefined,
    isbn: firstIsbn,
    publisher: firstPublisher,
    subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 8) : undefined,
    languages,
  };
}

function normalizeWorkKey(workKey?: string | null): string | null {
  if (!workKey) return null;
  const trimmed = workKey.trim();
  if (!trimmed.startsWith('/works/')) return null;
  return trimmed.endsWith('.json') ? trimmed.slice(0, -5) : trimmed;
}

export async function searchOpenLibraryBooks(
  rawQuery: string,
  page = 1,
  limit = 15
): Promise<OpenLibrarySearchResponse> {
  const query = rawQuery.trim();
  if (!query) {
    return { books: [], numFound: 0, page: 1, totalPages: 0, query: '' };
  }

  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.min(30, Math.floor(limit)));
  const isbn = isLikelyIsbn(query);
  const param = isbn
    ? `isbn=${encodeURIComponent(isbn)}`
    : `q=${encodeURIComponent(query)}`;

  const url = `${OPEN_LIBRARY_BASE}/search.json?${param}&limit=${safeLimit}&page=${safePage}`;
  const data = await fetchJsonCached<{ docs?: RawSearchDoc[]; numFound?: number }>(url);
  const docs = Array.isArray(data.docs) ? data.docs : [];
  const numFound = typeof data.numFound === 'number' ? data.numFound : docs.length;

  return {
    books: docs.filter((d) => Boolean(d.title)).map(mapSearchDoc),
    numFound,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(numFound / safeLimit)),
    query,
  };
}

export async function getTrendingBooks(limit = 15): Promise<OpenLibraryBookSummary[]> {
  const safeLimit = Math.max(1, Math.min(30, Math.floor(limit)));
  const url = `${OPEN_LIBRARY_BASE}/trending/weekly.json?limit=${safeLimit}`;
  const data = await fetchJsonCached<{ works?: RawTrendingWork[] }>(url, 20 * 60 * 1000);
  const works = Array.isArray(data.works) ? data.works : [];

  return works
    .filter((w) => Boolean(w.title))
    .map((w) => {
      const authors = Array.isArray(w.author_name) && w.author_name.length > 0
        ? w.author_name.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        : ['Unknown Author'];
      const coverId = typeof w.cover_i === 'number' && w.cover_i > 0 ? w.cover_i : undefined;
      return {
        workKey: typeof w.key === 'string' ? w.key : '',
        title: w.title?.trim() || 'Untitled',
        author: authors[0] || 'Unknown Author',
        authors,
        coverId,
        coverUrl: buildCoverUrl({ coverId, size: 'M' }),
        coverUrlLarge: buildCoverUrl({ coverId, size: 'L' }),
        firstPublishYear:
          typeof w.first_publish_year === 'number' && w.first_publish_year > 0
            ? w.first_publish_year
            : undefined,
      };
    });
}

export async function getBooksBySubject(
  subjectId: string,
  limit = 15,
  offset = 0
): Promise<OpenLibrarySubjectResponse> {
  const cleanSubject = subjectId.trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(30, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const url = `${OPEN_LIBRARY_BASE}/subjects/${encodeURIComponent(cleanSubject)}.json?limit=${safeLimit}&offset=${safeOffset}`;

  const data = await fetchJsonCached<{ works?: RawSubjectWork[]; work_count?: number }>(
    url,
    15 * 60 * 1000
  );
  const works = Array.isArray(data.works) ? data.works : [];

  const books: OpenLibraryBookSummary[] = works
    .filter((w) => Boolean(w.title))
    .map((w) => {
      const authors = Array.isArray(w.authors) && w.authors.length > 0
        ? w.authors
            .map((a) => a.name?.trim())
            .filter((name): name is string => Boolean(name))
        : ['Unknown Author'];
      const coverId = typeof w.cover_id === 'number' && w.cover_id > 0 ? w.cover_id : undefined;
      return {
        workKey: typeof w.key === 'string' ? w.key : '',
        title: w.title?.trim() || 'Untitled',
        author: authors[0] || 'Unknown Author',
        authors: authors.length > 0 ? authors : ['Unknown Author'],
        coverId,
        coverUrl: buildCoverUrl({ coverId, size: 'M' }),
        coverUrlLarge: buildCoverUrl({ coverId, size: 'L' }),
        firstPublishYear:
          typeof w.first_publish_year === 'number' && w.first_publish_year > 0
            ? w.first_publish_year
            : undefined,
        subjects: Array.isArray(w.subject) ? w.subject.slice(0, 8) : undefined,
      };
    });

  return {
    books,
    totalWorks: typeof data.work_count === 'number' ? data.work_count : books.length,
    subjectId: cleanSubject,
    offset: safeOffset,
  };
}

export async function getBooksByAuthor(
  authorName: string,
  limit = 16
): Promise<OpenLibraryBookSummary[]> {
  const cleanAuthor = authorName.trim();
  if (!cleanAuthor || cleanAuthor.toLowerCase() === 'unknown author') return [];

  const safeLimit = Math.max(1, Math.min(30, Math.floor(limit)));
  const url = `${OPEN_LIBRARY_BASE}/search.json?author=${encodeURIComponent(cleanAuthor)}&limit=${safeLimit}`;
  const data = await fetchJsonCached<{ docs?: RawSearchDoc[] }>(url, 15 * 60 * 1000);
  const docs = Array.isArray(data.docs) ? data.docs : [];

  const seen = new Set<string>();
  return docs
    .filter((d) => Boolean(d.title))
    .map(mapSearchDoc)
    .filter((b) => {
      const key = `${b.title.toLowerCase()}|${b.workKey}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function getAuthorInfo(authorName: string): Promise<OpenLibraryAuthorInfo | null> {
  const cleanAuthor = authorName.trim();
  if (!cleanAuthor || cleanAuthor.toLowerCase() === 'unknown author') return null;

  const searchUrl = `${OPEN_LIBRARY_BASE}/search/authors.json?q=${encodeURIComponent(cleanAuthor)}&limit=1`;
  const searchData = await fetchJsonCached<{
    docs?: { key?: string; name?: string; top_work?: string; work_count?: number }[];
  }>(searchUrl, 30 * 60 * 1000);

  const first = searchData.docs?.[0];
  if (!first?.key) return null;

  const detailUrl = `${OPEN_LIBRARY_BASE}/authors/${encodeURIComponent(first.key)}.json`;
  let bio: string | undefined;
  let photoUrl: string | undefined;
  let birthDate: string | undefined;
  let deathDate: string | undefined;
  let resolvedName = first.name || cleanAuthor;

  try {
    const details = await fetchJsonCached<{
      name?: string;
      bio?: string | { value?: string };
      photos?: number[];
      birth_date?: string;
      death_date?: string;
    }>(detailUrl, 30 * 60 * 1000);

    resolvedName = details.name?.trim() || resolvedName;
    bio = extractTextField(details.bio);
    birthDate = details.birth_date;
    deathDate = details.death_date;
    if (Array.isArray(details.photos) && details.photos.length > 0) {
      const positivePhoto = details.photos.find((id) => typeof id === 'number' && id > 0);
      photoUrl = buildAuthorPhotoUrl(positivePhoto, 'M');
    }
  } catch {
    // Gracefully return partial author search info if detail lookup fails
  }

  return {
    key: first.key,
    name: resolvedName,
    bio,
    photoUrl,
    birthDate,
    deathDate,
    topWork: first.top_work,
    workCount: typeof first.work_count === 'number' ? first.work_count : undefined,
  };
}

export async function getWorkDetails(workKey: string): Promise<OpenLibraryWorkDetails | null> {
  const normalized = normalizeWorkKey(workKey);
  if (!normalized) return null;

  const url = `${OPEN_LIBRARY_BASE}${normalized}.json`;
  const data = await fetchJsonCached<{
    description?: string | { value?: string };
    subjects?: string[];
    first_publish_date?: string;
  }>(url, 30 * 60 * 1000);

  return {
    workKey: normalized,
    description: extractTextField(data.description),
    subjects: Array.isArray(data.subjects) ? data.subjects.slice(0, 12) : [],
    firstPublishDate: data.first_publish_date,
  };
}

export async function findWorkMetadataByTitle(
  title: string,
  author?: string
): Promise<OpenLibraryBookSummary | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const params = new URLSearchParams({ title: cleanTitle, limit: '5' });
  if (author?.trim()) params.set('author', author.trim());
  const url = `${OPEN_LIBRARY_BASE}/search.json?${params.toString()}`;
  const data = await fetchJsonCached<{ docs?: RawSearchDoc[] }>(url, 20 * 60 * 1000);
  const docs = Array.isArray(data.docs) ? data.docs : [];
  const withCover = docs.find((d) => Boolean(d.title && d.cover_i));
  const best = withCover || docs.find((d) => Boolean(d.title));
  return best ? mapSearchDoc(best) : null;
}

const COVER_CACHE_STORAGE_KEY = 'daybloom_ol_covers_v1';
const coverUrlMemoryCache = new Map<string, string | null>();
let coverCacheHydrated = false;

function hydrateCoverCache(): void {
  if (coverCacheHydrated || typeof window === 'undefined') return;
  coverCacheHydrated = true;
  try {
    const raw = window.localStorage.getItem(COVER_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string | null>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' || v === null) {
        coverUrlMemoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistCoverCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, string | null> = {};
    // Cap persisted entries so localStorage stays compact
    const entries = Array.from(coverUrlMemoryCache.entries()).slice(-200);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.localStorage.setItem(COVER_CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedCoverUrl(title: string, author?: string): string | null | undefined {
  hydrateCoverCache();
  const key = `${title.trim().toLowerCase()}|${(author || '').trim().toLowerCase()}`;
  return coverUrlMemoryCache.has(key) ? coverUrlMemoryCache.get(key) : undefined;
}

export async function resolveBookCoverUrl({
  title,
  author,
  isbn,
  size = 'M',
}: {
  title: string;
  author?: string;
  isbn?: string;
  size?: CoverSize;
}): Promise<string | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;

  hydrateCoverCache();
  const key = `${cleanTitle.toLowerCase()}|${(author || '').trim().toLowerCase()}`;
  if (coverUrlMemoryCache.has(key)) {
    const cached = coverUrlMemoryCache.get(key) ?? null;
    if (cached && size !== 'M') {
      return cached.replace(/-[SML]\.jpg$/, `-${size}.jpg`);
    }
    return cached;
  }

  // Try direct ISBN cover if present
  const isbnUrl = buildCoverUrl({ isbn, size });
  if (isbnUrl) {
    coverUrlMemoryCache.set(key, isbnUrl.replace(/-[SML]\.jpg$/, '-M.jpg'));
    persistCoverCache();
    return isbnUrl;
  }

  try {
    const match = await findWorkMetadataByTitle(cleanTitle, author);
    const resolved =
      size === 'L'
        ? match?.coverUrlLarge || match?.coverUrl || null
        : size === 'S' && match?.coverId
          ? buildCoverUrl({ coverId: match.coverId, size: 'S' }) || null
          : match?.coverUrl || null;
    const stored = match?.coverUrl || resolved;
    coverUrlMemoryCache.set(key, stored || null);
    persistCoverCache();
    return resolved;
  } catch {
    return null;
  }
}

export async function getRecommendationsFromAuthors(
  authors: string[],
  existingTitles: string[],
  limit = 10
): Promise<OpenLibraryBookSummary[]> {
  const uniqueAuthors = Array.from(
    new Set(
      authors
        .map((a) => a.trim())
        .filter((a) => a.length > 0 && a.toLowerCase() !== 'unknown author')
    )
  ).slice(0, 4);

  if (uniqueAuthors.length === 0) return [];

  const titleSet = new Set(existingTitles.map((t) => t.trim().toLowerCase()));
  const seenKeys = new Set<string>();
  const results = await Promise.allSettled(
    uniqueAuthors.map((author) => getBooksByAuthor(author, 8))
  );

  const combined: OpenLibraryBookSummary[] = [];
  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const book of res.value) {
      const normalizedTitle = book.title.trim().toLowerCase();
      if (titleSet.has(normalizedTitle)) continue;
      const dedupeKey = book.workKey || `${normalizedTitle}|${book.author.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      combined.push(book);
    }
  }

  // Prefer books with covers first so the shelf looks rich, without discarding valid results
  combined.sort((a, b) => Number(Boolean(b.coverUrl)) - Number(Boolean(a.coverUrl)));
  return combined.slice(0, limit);
}

const DEFAULT_SPINE_COLORS = [
  { bg: '#5B7693', accent: '#F2E7CE' },
  { bg: '#C99B4E', accent: '#3F3B34' },
  { bg: '#6E8F78', accent: '#F4EFE3' },
  { bg: '#8B799E', accent: '#F5EEF8' },
  { bg: '#A46D61', accent: '#F7EDE9' },
  { bg: '#3C546B', accent: '#E2D0AD' },
  { bg: '#7A5847', accent: '#EFE0CA' },
  { bg: '#6B7E68', accent: '#F4F1E8' },
];

export function pickSpinePalette(seedText: string): { bg: string; accent: string } {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  return DEFAULT_SPINE_COLORS[hash % DEFAULT_SPINE_COLORS.length];
}

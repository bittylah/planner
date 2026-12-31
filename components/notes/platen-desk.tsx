'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useSpring,
  useTransform,
  useMotionValue,
} from 'motion/react';
import {
  Check,
  ChevronLeft,
  Flower2,
  LampDesk,
  Maximize2,
  Minimize2,
  Moon,
  Pin,
  Plus,
  Share2,
  SlidersHorizontal,
  Sun,
  Trash2,
  Type,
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
import { PlatenBoxDrawer } from './platen-box-drawer';
import { findCaretIndexAtVisualX, measureTextareaCaret } from './platen-caret';

type FontMode = 'typewriter' | 'mono' | 'editorial';
type LampColor = 'amber' | 'white';

interface PlatenPrefs {
  darkDesk: boolean;
  spotlightOn: boolean;
  lampColor: LampColor;
  /** 0 (off) to 100 (brightest) */
  lampBrightness: number;
  /** 0 (subtle dim charcoal) to 100 (pitch-black cinema desk) */
  backdropDarkness: number;
  fontMode: FontMode;
}

const PREFS_KEY = 'daybloom_platen_prefs_v1';
const MAX_CONTENT_CHARS = 12000;

const DEFAULT_PREFS: PlatenPrefs = {
  darkDesk: true,
  spotlightOn: true,
  lampColor: 'amber',
  lampBrightness: 78,
  backdropDarkness: 68,
  fontMode: 'typewriter',
};

const BRIGHTNESS_PRESETS: { label: string; value: number }[] = [
  { label: 'Dim', value: 28 },
  { label: 'Medium', value: 64 },
  { label: 'Bright', value: 96 },
];

const DARKNESS_PRESETS: { label: string; value: number }[] = [
  { label: 'Subtle', value: 28 },
  { label: 'Charcoal', value: 68 },
  { label: 'Pitch', value: 100 },
];

const FONT_CYCLE: { id: FontMode; label: string; className: string }[] = [
  { id: 'typewriter', label: 'Typewriter', className: 'font-typewriter' },
  { id: 'mono', label: 'Courier', className: 'font-courier-prime' },
  { id: 'editorial', label: 'Editorial', className: 'font-editorial' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function readPlatenPrefs(): PlatenPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const obj = JSON.parse(raw) as Partial<PlatenPrefs>;
    return {
      darkDesk: typeof obj.darkDesk === 'boolean' ? obj.darkDesk : DEFAULT_PREFS.darkDesk,
      spotlightOn: typeof obj.spotlightOn === 'boolean' ? obj.spotlightOn : DEFAULT_PREFS.spotlightOn,
      lampColor: obj.lampColor === 'white' || obj.lampColor === 'amber' ? obj.lampColor : DEFAULT_PREFS.lampColor,
      lampBrightness:
        typeof obj.lampBrightness === 'number' && Number.isFinite(obj.lampBrightness)
          ? clamp(Math.round(obj.lampBrightness), 0, 100)
          : DEFAULT_PREFS.lampBrightness,
      backdropDarkness:
        typeof obj.backdropDarkness === 'number' && Number.isFinite(obj.backdropDarkness)
          ? clamp(Math.round(obj.backdropDarkness), 0, 100)
          : DEFAULT_PREFS.backdropDarkness,
      fontMode:
        obj.fontMode === 'typewriter' || obj.fontMode === 'mono' || obj.fontMode === 'editorial'
          ? obj.fontMode
          : DEFAULT_PREFS.fontMode,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePlatenPrefs(next: PlatenPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function deriveTitle(titleInput: string, content: string): string {
  const cleanTitle = titleInput.trim();
  if (cleanTitle) return cleanTitle.slice(0, 200);
  const firstLine = content
    .split('\n')
    .map((l) => l.replace(/^[#>*\-\s]+/, '').trim())
    .find(Boolean);
  if (firstLine) return firstLine.slice(0, 80);
  return 'Untitled draft';
}

function buildSpotlightConeStyle(
  lampColor: LampColor,
  lampIntensity: number,
  isDarkDesk: boolean,
  lampOriginYpx: number
): React.CSSProperties {
  const k = clamp(lampIntensity, 0, 1.12);
  const yExpr = `calc(100% - ${Math.round(lampOriginYpx)}px)`;

  if (lampColor === 'white') {
    const coreA = (isDarkDesk ? 0.72 : 0.42) * k;
    const midA = (isDarkDesk ? 0.44 : 0.24) * k;
    const outerA = (isDarkDesk ? 0.18 : 0.08) * k;
    const rayPeak = (isDarkDesk ? 0.62 : 0.34) * k;
    const rayMid = (isDarkDesk ? 0.30 : 0.15) * k;

    const background = [
      `radial-gradient(ellipse 190px 155px at var(--lamp-x, 50%) ${yExpr}, rgba(255, 255, 255, ${coreA.toFixed(3)}) 0%, rgba(244, 248, 255, ${midA.toFixed(3)}) 38%, rgba(232, 240, 255, ${outerA.toFixed(3)}) 68%, transparent 100%)`,
      `conic-gradient(from 180deg at var(--lamp-x, 50%) ${yExpr}, transparent 0deg, transparent 118deg, rgba(238, 245, 255, ${rayMid.toFixed(3)}) 144deg, rgba(255, 255, 255, ${rayPeak.toFixed(3)}) 180deg, rgba(238, 245, 255, ${rayMid.toFixed(3)}) 216deg, transparent 242deg, transparent 360deg)`,
    ].join(', ');

    // Smooth radial feather + crisp horizontal stop right at the capsule top so zero light leaks below the rail
    const maskImage = [
      `radial-gradient(ellipse 58% 64% at var(--lamp-x, 50%) ${yExpr}, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 22%, rgba(0,0,0,0.52) 48%, rgba(0,0,0,0.16) 72%, rgba(0,0,0,0) 96%)`,
      `linear-gradient(to top, transparent 0px, transparent ${Math.max(0, Math.round(lampOriginYpx - 4))}px, #000 ${Math.round(lampOriginYpx + 10)}px, #000 100%)`,
    ].join(', ');

    return {
      background,
      maskImage,
      WebkitMaskImage: maskImage,
      maskComposite: 'intersect',
      WebkitMaskComposite: 'source-in',
    };
  }

  // Warm golden-amber spotlight matching the reference image
  const coreA = (isDarkDesk ? 0.86 : 0.48) * k;
  const midA = (isDarkDesk ? 0.56 : 0.28) * k;
  const outerA = (isDarkDesk ? 0.22 : 0.10) * k;
  const rayPeak = (isDarkDesk ? 0.72 : 0.36) * k;
  const rayMid = (isDarkDesk ? 0.34 : 0.16) * k;

  const background = [
    `radial-gradient(ellipse 195px 160px at var(--lamp-x, 50%) ${yExpr}, rgba(255, 244, 206, ${coreA.toFixed(3)}) 0%, rgba(255, 218, 146, ${midA.toFixed(3)}) 36%, rgba(246, 188, 102, ${outerA.toFixed(3)}) 66%, transparent 100%)`,
    `conic-gradient(from 180deg at var(--lamp-x, 50%) ${yExpr}, transparent 0deg, transparent 116deg, rgba(255, 208, 128, ${rayMid.toFixed(3)}) 146deg, rgba(255, 238, 190, ${rayPeak.toFixed(3)}) 180deg, rgba(255, 208, 128, ${rayMid.toFixed(3)}) 214deg, transparent 244deg, transparent 360deg)`,
  ].join(', ');

  // Smooth upward & side feathering so rays dissolve softly into upper parchment with zero hard edge
  const maskImage = [
    `radial-gradient(ellipse 58% 64% at var(--lamp-x, 50%) ${yExpr}, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 24%, rgba(0,0,0,0.54) 50%, rgba(0,0,0,0.16) 74%, rgba(0,0,0,0) 97%)`,
    `linear-gradient(to top, transparent 0px, transparent ${Math.max(0, Math.round(lampOriginYpx - 4))}px, #000 ${Math.round(lampOriginYpx + 10)}px, #000 100%)`,
  ].join(', ');

  return {
    background,
    maskImage,
    WebkitMaskImage: maskImage,
    maskComposite: 'intersect',
    WebkitMaskComposite: 'source-in',
  };
}

interface PlatenDeskProps {
  notes: NoteItem[];
  customCategories?: CustomNoteCategory[];
  initialNote?: NoteItem | null;
  initialCategory?: NoteCategory;
  overlay?: boolean;
  onClose?: () => void;
  onOpenCreateCategory?: () => void;
  onSaveNote: (
    payload: {
      title: string;
      content: string;
      category: NoteCategory;
      pinned: boolean;
      updatedAtMs: number;
    },
    id?: string,
    silent?: boolean
  ) => Promise<string | null | void>;
  onRequestDelete: (note: NoteItem) => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

export function PlatenDesk({
  notes,
  customCategories = [],
  initialNote = null,
  initialCategory = 'Ideas',
  overlay = false,
  onClose,
  onOpenCreateCategory,
  onSaveNote,
  onRequestDelete,
  onNotify,
}: PlatenDeskProps) {
  const [prefs, setPrefs] = useState<PlatenPrefs>(DEFAULT_PREFS);
  const [fullscreen, setFullscreen] = useState(overlay);
  const [boxOpen, setBoxOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [lampMenuOpen, setLampMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);

  const sortedNotes = useMemo(
    () =>
      [...notes].sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      }),
    [notes]
  );

  const [activeNoteId, setActiveNoteId] = useState<string | null>(() => initialNote?.id ?? null);
  const [sheetKey, setSheetKey] = useState(1);
  const [title, setTitle] = useState(() => initialNote?.title ?? '');
  const [content, setContent] = useState(() => initialNote?.content ?? '');
  const [category, setCategory] = useState<NoteCategory>(
    () => initialNote?.category ?? initialCategory
  );
  const [pinned, setPinned] = useState(() => Boolean(initialNote?.pinned));
  const [saveStatus, setSaveStatus] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [lampPulse, setLampPulse] = useState(true);
  const [titleFocused, setTitleFocused] = useState(false);
  const [typingPulse, setTypingPulse] = useState(false);
  const [peekOffsetY, setPeekOffsetY] = useState(0);
  const [stageWidth, setStageWidth] = useState(960);

  // Refs for mirror-based caret tracking & carriage rail physics
  const stageRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const caretRafRef = useRef<number | null>(null);
  const initializedRef = useRef(false);
  const isScrubbingRef = useRef(false);
  const lastRollShiftRef = useRef(0);

  // Smooth spring for horizontal T-bar carriage tracking (relative to stageRef)
  const carriageX = useSpring(180, { stiffness: 460, damping: 36, mass: 0.52 });
  // Spring for vertical paper roll offset when moving caret onto earlier lines
  const rollShiftY = useSpring(0, { stiffness: 300, damping: 34, mass: 0.72 });
  // Offset of the paper sheet inside stageRef so the lamp beam stays locked to the T-bar
  const paperLeftMv = useMotionValue(0);
  const lampX = useTransform([carriageX, paperLeftMv], ([cx, pl]) => (cx as number) - (pl as number));

  // Push lamp X directly to CSS custom property --lamp-x at 60fps without React re-renders
  const applyLampCssVar = useCallback((localX: number) => {
    const paperEl = paperRef.current;
    if (!paperEl) return;
    paperEl.style.setProperty('--lamp-x', `${Math.round(localX * 10) / 10}px`);
  }, []);

  useMotionValueEvent(lampX, 'change', (latest) => {
    applyLampCssVar(latest);
  });

  // Hydrate visual preferences after mount
  useEffect(() => {
    const loaded = readPlatenPrefs();
    const raf = window.requestAnimationFrame(() => setPrefs(loaded));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const updatePrefs = useCallback((patch: Partial<PlatenPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      writePlatenPrefs(next);
      return next;
    });
  }, []);

  // Settle initial lamp bloom and focus fresh sheet cleanly on mount
  useEffect(() => {
    initializedRef.current = true;
    const bloomTimer = window.setTimeout(() => setLampPulse(false), 680);
    const focusTimer = window.setTimeout(() => {
      if (!initialNote) {
        textareaRef.current?.focus({ preventScroll: true });
      }
    }, 240);
    return () => {
      window.clearTimeout(bloomTimer);
      window.clearTimeout(focusTimer);
    };
    // Intentionally runs once on mount for the opened session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If the active note was deleted while open in overlay mode, return cleanly to the cards shelf
  useEffect(() => {
    if (!activeNoteId) return;
    const stillExists = notes.some((n) => n.id === activeNoteId);
    if (!stillExists) {
      if (onClose) {
        onClose();
        return;
      }
      const raf = window.requestAnimationFrame(() => {
        const next = sortedNotes[0] || null;
        setActiveNoteId(next?.id ?? null);
        setTitle(next?.title ?? '');
        setContent(next?.content ?? '');
        setCategory(next?.category ?? 'Ideas');
        setPinned(Boolean(next?.pinned));
        setSaveStatus('saved');
        setPeekOffsetY(0);
        setSheetKey((k) => k + 1);
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [activeNoteId, notes, sortedNotes, onClose]);

  // Track iOS PWA / mobile on-screen keyboard cleanly using visualViewport
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleViewport = () => {
      const diff = window.innerHeight - vv.height - vv.offsetTop;
      setKeyboardInset(diff > 80 ? Math.round(diff) : 0);
    };
    handleViewport();
    vv.addEventListener('resize', handleViewport);
    vv.addEventListener('scroll', handleViewport);
    return () => {
      vv.removeEventListener('resize', handleViewport);
      vv.removeEventListener('scroll', handleViewport);
    };
  }, []);

  // Measure & sync textarea auto-height, exact horizontal carriage X, and vertical typewriter feed
  const syncCarriageNow = useCallback(
    (explicitSelStart?: number, forceSyncX = false) => {
      const stageEl = stageRef.current;
      const paperEl = paperRef.current;
      const taEl = textareaRef.current;
      const mirrorEl = mirrorRef.current;
      if (!stageEl || !paperEl || !taEl || !mirrorEl) return;

      // Auto-size textarea strictly to its natural content height so bottom-anchoring stays rock-solid
      taEl.style.height = 'auto';
      const contentHeight = Math.max(32, taEl.scrollHeight);
      taEl.style.height = `${contentHeight}px`;

      const stageRect = stageEl.getBoundingClientRect();
      const paperRect = paperEl.getBoundingClientRect();
      const taRect = taEl.getBoundingClientRect();

      const paperLeftInStage = paperRect.left - stageRect.left;
      paperLeftMv.set(paperLeftInStage);

      const sel =
        typeof explicitSelStart === 'number'
          ? explicitSelStart
          : taEl.selectionStart ?? taEl.value.length;

      const coords = measureTextareaCaret(taEl, mirrorEl, sel);

      // Horizontal carriage X derived directly from the real DOM caret coordinates
      if (!isScrubbingRef.current || forceSyncX) {
        const rawX = taRect.left - stageRect.left + coords.left;
        const minX = Math.max(58, paperLeftInStage + 40);
        const maxX = Math.min(stageRect.width - 80, paperLeftInStage + paperRect.width - 40);
        const clampedX = clamp(rawX, minX, maxX);
        carriageX.set(clampedX);
        applyLampCssVar(clampedX - paperLeftInStage);
      }

      // Vertical typewriter roll: keep active typing line anchored right above the T carriage!
      // stackRef sits inside a clipped viewport ending strictly above the T hammer (textClipBottomPx).
      // When caret is on the final line, shiftDown === 0 and new lines feed the sheet upward automatically.
      // When caret moves up onto an earlier line, translate stack downward while clipping lower lines above the rail.
      const totalTaHeight = Math.max(coords.scrollHeight, taEl.clientHeight);
      const caretBottom = coords.top + coords.height;
      const shiftDown = Math.max(0, totalTaHeight - caretBottom);
      const targetY = shiftDown + peekOffsetY;
      lastRollShiftRef.current = shiftDown;
      rollShiftY.set(targetY);
    },
    [paperLeftMv, carriageX, applyLampCssVar, rollShiftY, peekOffsetY]
  );

  // Animation-frame throttled caret synchronization
  const scheduleCaretSync = useCallback(
    (explicitSelStart?: number, forceSyncX = false) => {
      if (caretRafRef.current !== null) {
        window.cancelAnimationFrame(caretRafRef.current);
      }
      caretRafRef.current = window.requestAnimationFrame(() => {
        caretRafRef.current = null;
        syncCarriageNow(explicitSelStart, forceSyncX);
      });
    },
    [syncCarriageNow]
  );

  // Re-measure stage/paper geometry on resize, fullscreen toggle, orientation change, or keyboard shift
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateMetrics = () => {
      const stageRect = el.getBoundingClientRect();
      if (stageRect.width > 0) setStageWidth(stageRect.width);
      const paperEl = paperRef.current;
      if (paperEl) {
        const left = paperEl.getBoundingClientRect().left - stageRect.left;
        paperLeftMv.set(left);
        applyLampCssVar(carriageX.get() - left);
      }
      scheduleCaretSync();
    };
    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(el);
    if (paperRef.current) ro.observe(paperRef.current);
    return () => ro.disconnect();
  }, [fullscreen, sheetKey, keyboardInset, paperLeftMv, carriageX, applyLampCssVar, scheduleCaretSync]);

  // Re-sync caret whenever active sheet, content, font, or peek offset changes
  useEffect(() => {
    scheduleCaretSync();
  }, [sheetKey, content, stageWidth, prefs.fontMode, peekOffsetY, scheduleCaretSync]);

  // Keep lamp cone locked right away when a new sheet mounts
  useLayoutEffect(() => {
    if (!paperRef.current || !stageRef.current) return;
    const stageLeft = stageRef.current.getBoundingClientRect().left;
    const paperLeft = paperRef.current.getBoundingClientRect().left - stageLeft;
    paperLeftMv.set(paperLeft);
    applyLampCssVar(carriageX.get() - paperLeft);
  }, [sheetKey, paperLeftMv, carriageX, applyLampCssVar]);

  // Brief warm lamp bloom as a fresh sheet locks into place
  const triggerLampBloom = useCallback(() => {
    setLampPulse(true);
    window.setTimeout(() => setLampPulse(false), 680);
  }, []);

  // Persist current draft cleanly to Firestore
  const persistDraft = useCallback(
    async (
      next: { title: string; content: string; category: NoteCategory; pinned: boolean },
      id: string | null,
      silent = true
    ): Promise<string | null> => {
      if (!id && !next.title.trim() && !next.content.trim()) {
        setSaveStatus('saved');
        return null;
      }
      setSaveStatus('saving');
      try {
        const savedId = await onSaveNote(
          {
            title: deriveTitle(next.title, next.content),
            content: next.content.slice(0, MAX_CONTENT_CHARS),
            category: next.category,
            pinned: next.pinned,
            updatedAtMs: Date.now(),
          },
          id ?? undefined,
          silent
        );
        if (!id && typeof savedId === 'string' && savedId) {
          setActiveNoteId(savedId);
        }
        setSaveStatus('saved');
        return typeof savedId === 'string' ? savedId : id;
      } catch {
        setSaveStatus('dirty');
        return id;
      }
    },
    [onSaveNote]
  );

  // Debounced autosave
  const scheduleSave = useCallback(
    (next: { title: string; content: string; category: NoteCategory; pinned: boolean }, id: string | null) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      setSaveStatus('dirty');
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void persistDraft(next, id, true);
      }, 820);
    },
    [persistDraft]
  );

  // Flush pending save before switching/unmounting
  const flushSaveNow = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (saveStatus === 'dirty') {
      await persistDraft({ title, content, category, pinned }, activeNoteId, true);
    }
  }, [saveStatus, persistDraft, title, content, category, pinned, activeNoteId]);

  // Close popovers cleanly on Escape; if no popover/drawer is open, close overlay back to cards shelf
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lampMenuOpen || categoryMenuOpen) {
        setLampMenuOpen(false);
        setCategoryMenuOpen(false);
        return;
      }
      if (boxOpen) {
        sfx.platenDrawer(false);
        setBoxOpen(false);
        return;
      }
      if (onClose) {
        void flushSaveNow().finally(() => {
          sfx.platenSheetOut();
          onClose();
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lampMenuOpen, categoryMenuOpen, boxOpen, onClose, flushSaveNow]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      if (caretRafRef.current !== null) window.cancelAnimationFrame(caretRafRef.current);
    };
  }, []);

  // Pull up a brand-new crisp sheet
  const handleNewSheet = useCallback(async () => {
    await flushSaveNow();
    sfx.platenSheetIn();
    setActiveNoteId(null);
    setTitle('');
    setContent('');
    setPinned(false);
    setPeekOffsetY(0);
    setSaveStatus('saved');
    setSheetKey((k) => k + 1);
    triggerLampBloom();
    window.setTimeout(() => {
      textareaRef.current?.focus();
      scheduleCaretSync(0, true);
    }, 180);
  }, [flushSaveNow, scheduleCaretSync, triggerLampBloom]);

  // Swap to a saved sheet from the Box drawer
  const handleSelectNote = useCallback(
    async (note: NoteItem) => {
      if (note.id === activeNoteId) return;
      await flushSaveNow();
      sfx.platenSheetOut();
      window.setTimeout(() => {
        sfx.platenSheetIn();
        const nextContent = note.content || '';
        setActiveNoteId(note.id);
        setTitle(note.title || '');
        setContent(nextContent);
        setCategory(note.category || 'Ideas');
        setPinned(Boolean(note.pinned));
        setPeekOffsetY(0);
        setSaveStatus('saved');
        setSheetKey((k) => k + 1);
        triggerLampBloom();
        window.setTimeout(() => {
          if (textareaRef.current) {
            const end = nextContent.length;
            textareaRef.current.setSelectionRange(end, end);
          }
          scheduleCaretSync(nextContent.length, true);
        }, 160);
      }, 95);
    },
    [activeNoteId, flushSaveNow, triggerLampBloom, scheduleCaretSync]
  );

  // Keydown SFX + smooth return from manual peek/scrub back to caret typing sync
  const handleBodyKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    isScrubbingRef.current = false;
    if (peekOffsetY !== 0) setPeekOffsetY(0);

    if (e.key === 'Enter') {
      sfx.platenReturn();
      setTypingPulse(true);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => setTypingPulse(false), 320);
      scheduleCaretSync(undefined, true);
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      sfx.platenKeystroke('backspace');
      scheduleCaretSync(undefined, true);
      return;
    }
    if (e.key === ' ') {
      sfx.platenKeystroke('space');
      scheduleCaretSync(undefined, true);
      return;
    }
    if (e.key.length === 1) {
      sfx.platenKeystroke('char');
      setTypingPulse(true);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => setTypingPulse(false), 260);
      scheduleCaretSync(undefined, true);
    }
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value.slice(0, MAX_CONTENT_CHARS);
    isScrubbingRef.current = false;
    if (peekOffsetY !== 0) setPeekOffsetY(0);
    setContent(val);
    scheduleSave({ title, content: val, category, pinned }, activeNoteId);
    scheduleCaretSync(e.target.selectionStart, true);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.slice(0, 200);
    setTitle(val);
    scheduleSave({ title: val, content, category, pinned }, activeNoteId);
  };

  const handleTogglePin = async () => {
    sfx.microTick(pinned ? 0.88 : 1.1);
    const nextPinned = !pinned;
    setPinned(nextPinned);
    if (activeNoteId || title.trim() || content.trim()) {
      await persistDraft({ title, content, category, pinned: nextPinned }, activeNoteId, true);
    }
    onNotify(nextPinned ? 'Letter pinned in Box' : 'Unpinned', 'info');
  };

  const handleSelectCategory = async (cat: NoteCategory) => {
    sfx.microTick(1.04);
    setCategory(cat);
    setCategoryMenuOpen(false);
    if (activeNoteId || title.trim() || content.trim()) {
      await persistDraft({ title, content, category: cat, pinned }, activeNoteId, true);
    }
  };

  const handleCopyShare = async () => {
    const formatted = title.trim() ? `${title.trim()}\n\n${content}` : content;
    if (!formatted.trim()) {
      onNotify('Write a line before sharing.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(formatted);
      sfx.taskComplete();
      setCopied(true);
      onNotify('Copied sheet to clipboard');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Could not copy to clipboard.', 'error');
    }
  };

  const handleDeleteCurrent = () => {
    if (!activeNoteId) {
      if (!title.trim() && !content.trim()) return;
      sfx.platenSheetOut();
      setTitle('');
      setContent('');
      setPeekOffsetY(0);
      setSaveStatus('saved');
      setSheetKey((k) => k + 1);
      return;
    }
    const target = notes.find((n) => n.id === activeNoteId);
    if (target) {
      sfx.microTick(0.8);
      onRequestDelete(target);
    }
  };

  // Single source of truth for carriage rail, lamp emitter, and text clip coordinates (relative to bottom edge)
  const railBottomPx = keyboardInset > 0 ? keyboardInset + 14 : fullscreen ? 46 : 40;
  // Exact vertical center of the capsule's brass/silver lamp emitter bar resting on top of the capsule
  const lampOriginYpx = railBottomPx + 34;
  // Strict text clip line sitting just above the T-bar hammer cap (~51.5px) so lines never collide with the rail
  const textClipBottomPx = railBottomPx + 56;

  // Gentle vertical wheel peek so users can glance back at older lines above the lamp
  const handlePaperWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const taEl = textareaRef.current;
    const paperEl = paperRef.current;
    if (!taEl || !paperEl) return;
    const visibleHeight = Math.max(120, paperEl.clientHeight - textClipBottomPx);
    const maxPeek = Math.max(0, taEl.scrollHeight + 110 - visibleHeight);
    if (maxPeek <= 0) return;
    setPeekOffsetY((prev) => clamp(prev - e.deltaY * 0.75, -lastRollShiftRef.current, maxPeek));
  };

  // Manual horizontal rail scrubbing (ONLY active while explicitly dragging the capsule/rail)
  const scrubCarriageAtClientX = (clientX: number) => {
    const stageEl = stageRef.current;
    const paperEl = paperRef.current;
    const taEl = textareaRef.current;
    const mirrorEl = mirrorRef.current;
    if (!stageEl || !paperEl) return;

    const stageRect = stageEl.getBoundingClientRect();
    const paperRect = paperEl.getBoundingClientRect();
    const paperLeftInStage = paperRect.left - stageRect.left;
    const minX = Math.max(58, paperLeftInStage + 40);
    const maxX = Math.min(stageRect.width - 80, paperLeftInStage + paperRect.width - 40);
    const clampedX = clamp(clientX - stageRect.left, minX, maxX);

    carriageX.set(clampedX);
    paperLeftMv.set(paperLeftInStage);
    applyLampCssVar(clampedX - paperLeftInStage);

    if (taEl && mirrorEl && taEl.value.length > 0) {
      const taRect = taEl.getBoundingClientRect();
      const targetLeftPx = Math.max(0, clampedX - (taRect.left - stageRect.left));
      const refIdx = taEl.selectionStart ?? taEl.value.length;
      const newIdx = findCaretIndexAtVisualX(taEl, mirrorEl, refIdx, targetLeftPx);
      taEl.setSelectionRange(newIdx, newIdx);
    }
  };

  const handleRailPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    sfx.microTick(1.02);
    scrubCarriageAtClientX(e.clientX);
  };

  const handleRailPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    scrubCarriageAtClientX(e.clientX);
  };

  const handleRailPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    // Keep caret focused smoothly so continued typing seamlessly takes over capsule sync
    textareaRef.current?.focus({ preventScroll: true });
    scheduleCaretSync(undefined, true);
  };

  // Word & character counts
  const charCount = content.length;
  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const activeFontMeta = FONT_CYCLE.find((f) => f.id === prefs.fontMode) || FONT_CYCLE[0];
  const allCategories = useMemo(
    () => getAllNoteCategories(customCategories),
    [customCategories]
  );
  const categoryMeta = getNoteCategoryMeta(category, customCategories);

  const isDarkDesk = prefs.darkDesk;
  const effectiveLampOn = prefs.spotlightOn && prefs.lampBrightness > 0;
  const lampIntensity = effectiveLampOn
    ? (prefs.lampBrightness / 100) * (lampPulse ? 1.15 : typingPulse ? 1.05 : 1)
    : 0;

  const isWhiteLamp = prefs.lampColor === 'white';

  const spotlightConeStyle = useMemo(
    () => buildSpotlightConeStyle(prefs.lampColor, lampIntensity, isDarkDesk, lampOriginYpx),
    [prefs.lampColor, lampIntensity, isDarkDesk, lampOriginYpx]
  );

  // Desk / backdrop darkness interpolation (warm espresso-charcoal → pure cinema pitch-black)
  const darkFactor = prefs.backdropDarkness / 100;
  const deskBgHex = useMemo(() => {
    if (!isDarkDesk) return '#E6E0D3';
    const r = Math.round(44 - darkFactor * 41); // 44 → 3 (warm dark espresso)
    const g = Math.round(37 - darkFactor * 34); // 37 → 3
    const b = Math.round(32 - darkFactor * 28); // 32 → 4
    return `rgb(${r}, ${g}, ${b})`;
  }, [isDarkDesk, darkFactor]);

  const deskHaloBg = useMemo(() => {
    if (!isDarkDesk) {
      return 'radial-gradient(ellipse 85% 65% at 50% 24%, rgba(255,252,244,0.68) 0%, rgba(230,224,211,0.2) 60%, rgba(196,186,166,0.38) 100%)';
    }
    const centerAlpha = (0.42 * (1 - darkFactor * 0.8)).toFixed(3);
    const midAlpha = (0.94 + darkFactor * 0.06).toFixed(3);
    return `radial-gradient(ellipse 80% 62% at 50% 68%, rgba(56,44,34,${centerAlpha}) 0%, rgba(14,12,11,${midAlpha}) 76%, rgba(2,2,3,1) 100%)`;
  }, [isDarkDesk, darkFactor]);

  return (
    <div
      ref={stageRef}
      className={`overflow-hidden select-none transition-colors duration-500 ${
        overlay
          ? 'relative w-full h-full rounded-none'
          : fullscreen
          ? 'fixed inset-0 z-[60] rounded-none'
          : 'relative rounded-[2rem] h-[calc(100dvh-6.25rem)] md:h-[calc(100dvh-3.75rem)] min-h-[540px] max-h-[860px] shadow-[0_24px_70px_rgba(12,10,8,0.34)]'
      } ${isDarkDesk ? 'text-[#F2EDE2]' : 'text-[#26221C]'}`}
      style={{
        backgroundColor: deskBgHex,
        paddingTop: overlay || fullscreen ? 'env(safe-area-inset-top)' : undefined,
        paddingBottom: overlay || fullscreen ? 'env(safe-area-inset-bottom)' : undefined,
        paddingLeft: overlay || fullscreen ? 'env(safe-area-inset-left)' : undefined,
        paddingRight: overlay || fullscreen ? 'env(safe-area-inset-right)' : undefined,
      }}
    >
      {/* Configurable near-black / pitch-black desk backdrop falloff */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{ background: deskHaloBg }}
        aria-hidden="true"
      />

      {/* Top Floating Bar: Box / back pill (left) + Category, Counts & Add Note (right) */}
      <div className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5">
        <button
          type="button"
          onClick={() => {
            if (onClose) {
              void flushSaveNow().finally(() => {
                sfx.platenSheetOut();
                onClose();
              });
              return;
            }
            void flushSaveNow();
            sfx.platenDrawer(true);
            setBoxOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-medium transition-all active:scale-95 backdrop-blur-md border ${
            isDarkDesk
              ? 'bg-[#26272B]/90 hover:bg-[#32343A] text-[#F1ECE2] border-white/14 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
              : 'bg-white/75 hover:bg-white text-[#2C261E] border-[#C9BFA9]/70 shadow-xs'
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5 opacity-85" />
          <span className="font-courier-prime">Box</span>
          {notes.length > 0 && (
            <span className="text-[11px] opacity-60 tabular-nums">{notes.length}</span>
          )}
        </button>

        {/* Right top status cluster */}
        <div className="flex items-center gap-2">
          {/* Category Stamp Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                sfx.microTick(1.02);
                setLampMenuOpen(false);
                setCategoryMenuOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-medium transition-colors backdrop-blur-md border ${
                isDarkDesk
                  ? 'bg-[#26272B]/90 hover:bg-[#32343A] text-[#F1ECE2] border-white/14'
                  : 'bg-white/75 hover:bg-white text-[#2C261E] border-[#C9BFA9]/70'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: categoryMeta.dotColor }}
              />
              <span className="hidden sm:inline font-courier-prime">{category}</span>
            </button>

            <AnimatePresence>
              {categoryMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setCategoryMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className={`absolute right-0 top-full mt-2 z-30 w-52 max-h-[65dvh] overflow-y-auto rounded-2xl border shadow-2xl p-1.5 space-y-0.5 ${
                      isDarkDesk
                        ? 'bg-[#1D1E22] border-white/14 text-[#F2EDE2]'
                        : 'bg-[#FAF6EC] border-[#D6CCB8] text-[#28241E]'
                    }`}
                  >
                    {allCategories.map((cat) => {
                      const meta = getNoteCategoryMeta(cat, customCategories);
                      const active = cat === category;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => void handleSelectCategory(cat)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-courier-prime text-left transition-colors ${
                            active
                              ? isDarkDesk
                                ? 'bg-white/12 font-bold'
                                : 'bg-[#E6DEC9] font-bold'
                              : isDarkDesk
                              ? 'hover:bg-white/7'
                              : 'hover:bg-[#EFE8D7]'
                          }`}
                        >
                          <Flower2
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: meta.dotColor }}
                          />
                          <span className="truncate">{cat}</span>
                        </button>
                      );
                    })}
                    {onOpenCreateCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.microTick(1.02);
                          setCategoryMenuOpen(false);
                          onOpenCreateCategory();
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 mt-1 rounded-xl text-xs font-courier-prime text-left border-t transition-colors ${
                          isDarkDesk
                            ? 'border-white/10 text-[#D8D0C4] hover:bg-white/8'
                            : 'border-[#E0D6C4] text-[#5B5246] hover:bg-[#EFE8D7]'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>New Category</span>
                      </button>
                    )}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Character / word-count readout */}
          <div
            className={`hidden sm:flex items-center gap-1.5 h-9 px-3 rounded-full text-[11px] font-courier-prime tabular-nums backdrop-blur-md border ${
              isDarkDesk
                ? 'bg-[#1E1F23]/88 text-[#C4BCB0] border-white/12'
                : 'bg-white/60 text-[#665C4E] border-[#C9BFA9]/60'
            }`}
            title={`${wordCount} words · ${charCount} of ${MAX_CONTENT_CHARS} characters`}
          >
            <span>{wordCount}w</span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>
              {charCount.toLocaleString()} / {MAX_CONTENT_CHARS.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleNewSheet()}
            aria-label="Add Note"
            title="Pull up a new sheet"
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-medium transition-all active:scale-95 border ${
              isDarkDesk
                ? 'bg-[#EAE3D3] hover:bg-white text-[#1E1A14] border-transparent shadow-sm'
                : 'bg-[#2C261E] hover:bg-[#1E1A14] text-[#FAF5EA] border-transparent shadow-sm'
            }`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
            <span className="hidden sm:inline font-courier-prime">Add Note</span>
          </button>
        </div>
      </div>

      {/* Main Writing Canvas + Rounded Pull-Up Cream Paper Sheet */}
      <div
        className="absolute inset-0 flex justify-center px-3 sm:px-10 md:px-16 pointer-events-none"
        style={{
          paddingTop:
            overlay || fullscreen
              ? 'calc(env(safe-area-inset-top) + 70px)'
              : '70px',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={sheetKey}
            ref={paperRef}
            initial={{ y: '44%', opacity: 0.25, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: '56%', opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }}
            onWheel={handlePaperWheel}
            onClick={() => {
              if (!titleFocused) textareaRef.current?.focus({ preventScroll: true });
            }}
            className={`relative pointer-events-auto w-full max-w-[820px] rounded-t-[44px] sm:rounded-t-[60px] platen-paper-grain overflow-hidden transition-colors duration-500 cursor-text ${
              isDarkDesk
                ? 'bg-[#D6C7B0] shadow-[0_-14px_56px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,248,232,0.28)]'
                : 'bg-[#FAF6EC] shadow-[0_-8px_36px_rgba(74,64,48,0.14),inset_0_1px_0_rgba(255,255,255,0.85)]'
            }`}
            style={{
              height: '100%',
              marginTop: 'auto',
              marginBottom: 0,
            }}
          >
            {/* Single seamless upward-angled spotlight cone originating at the capsule lamp emitter */}
            <div
              className="platen-spotlight-beam z-[1] transition-opacity duration-300"
              style={{
                ...spotlightConeStyle,
                opacity: effectiveLampOn ? 1 : 0,
              }}
              aria-hidden="true"
            />

            {/* Text Clip Viewport: stops strictly above the T carriage so lines NEVER spill beneath the rail */}
            <div
              className="absolute inset-x-0 top-0 z-10 overflow-hidden"
              style={{
                bottom: `${textClipBottomPx}px`,
                maskImage: 'linear-gradient(to bottom, transparent 0px, #000 34px, #000 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0px, #000 34px, #000 100%)',
              }}
            >
              {/* Typewriter Roll Stack: physically bolted to bottom of clip viewport so tall notes always feed UPWARD */}
              <motion.div
                ref={stackRef}
                style={{
                  y: rollShiftY,
                  paddingBottom: '12px',
                }}
                className="absolute inset-x-0 bottom-0 flex flex-col justify-end pt-12 sm:pt-16 px-7 sm:px-14 md:px-20 select-text"
              >
                {/* Unobtrusive sheet title & pin stamp right above the typing lines */}
                <div className="flex items-center justify-between gap-3 mb-2">
                  <input
                    type="text"
                    value={title}
                    onChange={handleTitleChange}
                    onFocus={() => setTitleFocused(true)}
                    onBlur={() => setTitleFocused(false)}
                    placeholder="Untitled letter"
                    aria-label="Note title"
                    maxLength={200}
                    className={`flex-1 min-w-0 bg-transparent border-0 focus:outline-none platen-ink ${activeFontMeta.className} text-base sm:text-lg tracking-wide ${
                      isDarkDesk
                        ? 'text-[#211A13]/92 placeholder:text-[#5B4F3F]/68'
                        : 'text-[#241F18] placeholder:text-[#8E8372]/60'
                    }`}
                  />
                  {pinned && (
                    <Pin
                      className="w-3.5 h-3.5 text-[#B67D62] fill-[#B67D62] shrink-0"
                      aria-label="Pinned"
                    />
                  )}
                </div>

                {/* Primary Typewriter Writing Surface — auto-grows upward as lines are typed */}
                <div className="relative w-full">
                  <textarea
                    ref={textareaRef}
                    value={content}
                    rows={1}
                    onChange={handleContentChange}
                    onKeyDown={handleBodyKeyDown}
                    onClick={() => {
                      isScrubbingRef.current = false;
                      scheduleCaretSync(undefined, true);
                    }}
                    onKeyUp={() => {
                      if (!isScrubbingRef.current) scheduleCaretSync(undefined, true);
                    }}
                    onSelect={() => {
                      if (!isScrubbingRef.current) scheduleCaretSync(undefined, true);
                    }}
                    placeholder="Begin..."
                    aria-label="Note body"
                    spellCheck
                    className={`block w-full bg-transparent border-0 resize-none overflow-hidden focus:outline-none platen-ink ${activeFontMeta.className} text-[15px] sm:text-[16.5px] leading-[28px] tracking-[0.015em] ${
                      isDarkDesk
                        ? 'text-[#1E1710] placeholder:text-[#756652]/55'
                        : 'text-[#231F19] placeholder:text-[#8D816F]/60'
                    } ${isWhiteLamp ? 'caret-[#3E648E]' : 'caret-[#B86E2E]'}`}
                  />

                  {/* Hidden exact-typography mirror div for DOM caret measurement */}
                  <div ref={mirrorRef} aria-hidden="true" />
                </div>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Horizontal Brushed Metallic Carriage Rail + Movable T-Bar Pill & Status LEDs */}
      <div
        ref={railRef}
        onPointerDown={handleRailPointerDown}
        onPointerMove={handleRailPointerMove}
        onPointerUp={handleRailPointerUp}
        onPointerCancel={handleRailPointerUp}
        style={{ bottom: `${railBottomPx}px` }}
        title="Drag along the rail to glide the spotlight and cursor"
        className="absolute inset-x-0 z-30 h-11 flex items-center cursor-ew-resize touch-none transition-[bottom] duration-200"
      >
        {/* Left & Right machined end brackets (kept clearly visible even on pitch-black desk) */}
        <span
          className={`absolute left-0 w-3 h-5 rounded-r-md ${
            isDarkDesk
              ? 'bg-[#484C54] border-r border-y border-white/15'
              : 'bg-[#B9B3A8]'
          }`}
          aria-hidden="true"
        />
        <span
          className={`absolute right-0 w-3 h-5 rounded-l-md ${
            isDarkDesk
              ? 'bg-[#484C54] border-l border-y border-white/15'
              : 'bg-[#B9B3A8]'
          }`}
          aria-hidden="true"
        />

        {/* Metallic rail rod spanning full desk width */}
        <div
          className={`w-full h-[9px] sm:h-[10px] ${
            isDarkDesk
              ? 'platen-rail-dark border-y border-white/10'
              : 'platen-rail-light'
          }`}
        />

        {/* Sliding ivory/silver carriage pill housing + T-bar hammer cursor + 3 LED dots */}
        <motion.div
          className="absolute left-0 flex flex-col items-center pointer-events-none"
          style={{
            x: carriageX,
            marginLeft: '-46px',
            bottom: '5px',
          }}
        >
            {/* Metallic T-bar cursor / hammer rising right above the lamp pill */}
            <div className="relative flex flex-col items-center -mb-[1px]" aria-hidden="true">
              <span
                className={`w-[12px] h-[3.5px] rounded-full shadow-sm ${
                  isDarkDesk ? 'bg-[#3C332B] border border-white/25' : 'bg-[#3F3A32]'
                }`}
              />
              <span
                className={`w-[3px] h-[14px] ${
                  isDarkDesk
                    ? 'bg-gradient-to-b from-[#665442] to-[#3B3027]'
                    : 'bg-gradient-to-b from-[#5A5348] to-[#3A352E]'
                }`}
              />
              {/* Warm brass/silver lamp emitter bar resting cleanly on top of the capsule */}
              <span
                className="w-4 h-[3px] rounded-t-[2px] -mt-[1px] transition-colors duration-300"
                style={{
                  backgroundColor: effectiveLampOn
                    ? isWhiteLamp
                      ? '#EEF4FF'
                      : '#E5B263'
                    : '#6E665B',
                  boxShadow: effectiveLampOn
                    ? isWhiteLamp
                      ? '0 -2px 10px 2px rgba(238,246,255,0.75)'
                      : '0 -2px 10px 2px rgba(255,210,128,0.78)'
                    : 'none',
                }}
              />
            </div>

          {/* Rounded pill carriage body */}
          <div
            className={`w-[92px] h-[28px] rounded-full flex items-center pl-3.5 gap-1.5 border ${
              isDarkDesk
                ? 'bg-gradient-to-b from-[#E5E1D9] via-[#CEC9BF] to-[#A49F96] border-white/45 shadow-[0_8px_20px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.82)]'
                : 'bg-gradient-to-b from-[#F7F3EA] via-[#E5DEC9] to-[#CFC6B3] border-[#ACA28E]/70 shadow-[0_6px_14px_rgba(52,44,34,0.24),inset_0_1px_1px_rgba(255,255,255,0.9)]'
            }`}
          >
            {/* LED 1: Lamp status & color */}
            <span
              className="w-[6px] h-[6px] rounded-full transition-all duration-200"
              style={{
                backgroundColor: effectiveLampOn
                  ? isWhiteLamp
                    ? '#F2F6FF'
                    : '#F59B42'
                  : '#7A756B',
                boxShadow: effectiveLampOn
                  ? isWhiteLamp
                    ? '0 0 7px rgba(232,242,255,0.95)'
                    : '0 0 7px rgba(245,155,66,0.95)'
                  : 'none',
              }}
              title={effectiveLampOn ? 'Lamp on' : 'Lamp off'}
            />
            {/* LED 2: Unsaved/saving indicator */}
            <span
              className={`w-[6px] h-[6px] rounded-full transition-all duration-200 ${
                saveStatus === 'saving'
                  ? 'bg-[#F4C44E] animate-pulse shadow-[0_0_6px_rgba(244,196,78,0.9)]'
                  : saveStatus === 'dirty'
                  ? 'bg-[#EBB646] shadow-[0_0_4px_rgba(235,182,70,0.7)]'
                  : 'bg-[#6F7068]/50'
              }`}
              title={
                saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'dirty'
                  ? 'Unsaved changes'
                  : 'All changes synced'
              }
            />
            {/* LED 3: Synced / saved green indicator */}
            <span
              className={`w-[6px] h-[6px] rounded-full transition-all duration-300 ${
                saveStatus === 'saved'
                  ? 'bg-[#6EC978] shadow-[0_0_6px_rgba(110,201,120,0.85)]'
                  : 'bg-[#6F7068]/40'
              }`}
              title="Saved"
            />
          </div>
        </motion.div>
      </div>

      {/* Right Floating Vertical Glass Tool Rail */}
      <div
        className={`absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-1.5 rounded-full backdrop-blur-md border transition-colors ${
          isDarkDesk
            ? 'bg-[#222328]/88 border-white/15 shadow-[0_12px_30px_rgba(0,0,0,0.62)]'
            : 'bg-white/76 border-[#C8BEA8]/75 shadow-[0_10px_24px_rgba(68,58,44,0.14)]'
        }`}
      >
        {(() => {
          const btnClass = (opts?: { active?: boolean; destructive?: boolean }) =>
            `w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all active:scale-90 ${
              opts?.destructive
                ? isDarkDesk
                  ? 'text-[#C8BCB0]/85 hover:bg-[#4A2B26] hover:text-[#F4B4AA]'
                  : 'text-[#6A5F52] hover:bg-[#F5E0DC] hover:text-[#A24E41]'
                : opts?.active
                ? isDarkDesk
                  ? isWhiteLamp
                    ? 'bg-[#EAE3D3]/22 text-[#EBF2FF]'
                    : 'bg-[#EAE3D3]/22 text-[#F7CE78]'
                  : 'bg-[#2C261E]/12 text-[#241F18]'
                : isDarkDesk
                ? 'text-[#D6CFC3]/85 hover:bg-white/12 hover:text-white'
                : 'text-[#544B3E] hover:bg-[#EAE2D2] hover:text-[#1E1A14]'
            }`;
          return (
            <>
              <button
                type="button"
                onClick={() => void handleNewSheet()}
                title="New sheet"
                aria-label="New sheet"
                className={btnClass()}
              >
                <Plus className="w-4 h-4 stroke-[1.8]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextDark = !isDarkDesk;
                  sfx.platenLampToggle(nextDark);
                  updatePrefs({ darkDesk: nextDark });
                }}
                title={isDarkDesk ? 'Switch to daylight paper' : 'Switch to warm lamplight'}
                aria-label={isDarkDesk ? 'Switch to daylight paper' : 'Switch to warm lamplight'}
                className={btnClass()}
              >
                {isDarkDesk ? (
                  <Sun className="w-4 h-4 stroke-[1.8]" />
                ) : (
                  <Moon className="w-4 h-4 stroke-[1.8]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.microTick(lampMenuOpen ? 0.92 : 1.08);
                  setCategoryMenuOpen(false);
                  setLampMenuOpen((v) => !v);
                }}
                title="Lamp & desk lighting"
                aria-label="Lamp and desk lighting controls"
                className={btnClass({ active: lampMenuOpen || effectiveLampOn })}
              >
                <LampDesk className="w-4 h-4 stroke-[1.8]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const curIdx = FONT_CYCLE.findIndex((f) => f.id === prefs.fontMode);
                  const nextFont = FONT_CYCLE[(curIdx + 1) % FONT_CYCLE.length];
                  sfx.microTick(1.04);
                  updatePrefs({ fontMode: nextFont.id });
                  onNotify(`${nextFont.label} ink`, 'info');
                }}
                title={`Font: ${activeFontMeta.label}`}
                aria-label={`Font: ${activeFontMeta.label}`}
                className={btnClass()}
              >
                <Type className="w-4 h-4 stroke-[1.8]" />
              </button>
              <button
                type="button"
                onClick={() => void handleTogglePin()}
                title={pinned ? 'Unpin sheet' : 'Pin sheet'}
                aria-label={pinned ? 'Unpin sheet' : 'Pin sheet'}
                className={btnClass({ active: pinned })}
              >
                <Pin className="w-4 h-4 stroke-[1.8]" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopyShare()}
                title={copied ? 'Copied' : 'Copy letter'}
                aria-label={copied ? 'Copied' : 'Copy letter'}
                className={btnClass({ active: copied })}
              >
                {copied ? (
                  <Check className="w-4 h-4 stroke-[1.8]" />
                ) : (
                  <Share2 className="w-4 h-4 stroke-[1.8]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.microTick(fullscreen ? 0.92 : 1.08);
                  setFullscreen((v) => !v);
                }}
                title={fullscreen ? 'Exit fullscreen desk' : 'Fullscreen desk'}
                aria-label={fullscreen ? 'Exit fullscreen desk' : 'Fullscreen desk'}
                className={btnClass({ active: fullscreen })}
              >
                {fullscreen ? (
                  <Minimize2 className="w-4 h-4 stroke-[1.8]" />
                ) : (
                  <Maximize2 className="w-4 h-4 stroke-[1.8]" />
                )}
              </button>
              <button
                type="button"
                onClick={handleDeleteCurrent}
                title="Delete sheet"
                aria-label="Delete sheet"
                className={btnClass({ destructive: true })}
              >
                <Trash2 className="w-4 h-4 stroke-[1.8]" />
              </button>
            </>
          );
        })()}
      </div>

      {/* Sleek Lamp Color, Brightness & Desk Darkness Popover */}
      <AnimatePresence>
        {lampMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setLampMenuOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-label="Lamp and desk lighting controls"
              className={`absolute right-14 sm:right-16 top-1/2 -translate-y-1/2 z-40 w-64 rounded-2xl border p-4 space-y-4 backdrop-blur-xl shadow-2xl ${
                isDarkDesk
                  ? 'bg-[#1B1C20]/94 border-white/14 text-[#F2EDE2]'
                  : 'bg-[#FAF6EC]/96 border-[#D6CCB8] text-[#28241E]'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 opacity-75" />
                  <span className="font-courier-prime text-xs font-bold tracking-wide uppercase">
                    Lamp & Desk
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLampMenuOpen(false)}
                  aria-label="Close lighting panel"
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                    isDarkDesk ? 'hover:bg-white/10' : 'hover:bg-[#E7DEC9]'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Lamp Color Toggle */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] opacity-80">
                  <span className="font-courier-prime">Lamp color</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !prefs.spotlightOn;
                      sfx.microTick(next ? 1.08 : 0.9);
                      updatePrefs({ spotlightOn: next });
                    }}
                    className={`font-courier-prime px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                      prefs.spotlightOn
                        ? isDarkDesk
                          ? 'border-white/20 bg-white/12 text-[#F7CE78]'
                          : 'border-[#2C261E]/20 bg-[#2C261E]/8 text-[#2C261E]'
                        : 'border-white/10 opacity-60'
                    }`}
                  >
                    {prefs.spotlightOn ? 'On' : 'Off'}
                  </button>
                </div>
                <div
                  className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${
                    isDarkDesk ? 'bg-black/35' : 'bg-[#EAE2D1]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      sfx.microTick(1.0);
                      updatePrefs({ lampColor: 'amber', spotlightOn: true });
                    }}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-courier-prime transition-all ${
                      prefs.lampColor === 'amber'
                        ? isDarkDesk
                          ? 'bg-[#3A2B1A] text-[#FFD089] shadow-sm'
                          : 'bg-white text-[#8B531B] shadow-xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#F59B42] shadow-[0_0_6px_rgba(245,155,66,0.9)]" />
                    Amber
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.microTick(1.08);
                      updatePrefs({ lampColor: 'white', spotlightOn: true });
                    }}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-courier-prime transition-all ${
                      prefs.lampColor === 'white'
                        ? isDarkDesk
                          ? 'bg-[#2C3340] text-[#F2F6FF] shadow-sm'
                          : 'bg-white text-[#2F4158] shadow-xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#F2F6FF] border border-black/10 shadow-[0_0_6px_rgba(220,234,255,0.95)]" />
                    White
                  </button>
                </div>
              </div>

              {/* Lamp Brightness Slider + Stepped Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-courier-prime opacity-85">
                  <span>Lamp brightness</span>
                  <span className="tabular-nums opacity-75">{prefs.spotlightOn ? `${prefs.lampBrightness}%` : 'Off'}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={prefs.spotlightOn ? prefs.lampBrightness : 0}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updatePrefs({ lampBrightness: v, spotlightOn: v > 0 });
                  }}
                  aria-label="Lamp brightness"
                  className={`w-full h-1.5 rounded-full appearance-none cursor-pointer ${
                    isWhiteLamp ? 'accent-[#DCE6F5]' : 'accent-[#EFA94C]'
                  } ${isDarkDesk ? 'bg-white/15' : 'bg-[#D6CCB8]'}`}
                />
                <div className="grid grid-cols-3 gap-1">
                  {BRIGHTNESS_PRESETS.map((preset) => {
                    const active =
                      prefs.spotlightOn && Math.abs(prefs.lampBrightness - preset.value) <= 6;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          sfx.microTick(0.95 + preset.value / 400);
                          updatePrefs({ lampBrightness: preset.value, spotlightOn: true });
                        }}
                        className={`py-1 rounded-lg text-[10.5px] font-courier-prime border transition-colors ${
                          active
                            ? isDarkDesk
                              ? 'bg-white/14 border-white/25 text-white'
                              : 'bg-[#2C261E] border-[#2C261E] text-[#FAF5EA]'
                            : isDarkDesk
                            ? 'bg-white/4 border-white/8 text-[#C8C0B4] hover:bg-white/10'
                            : 'bg-white/60 border-[#D5CBB7] text-[#5B5246] hover:bg-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Backdrop / Desk Darkness Slider + Presets */}
              <div className="space-y-2 pt-2 border-t border-current/10">
                <div className="flex items-center justify-between text-[11px] font-courier-prime opacity-85">
                  <span>Desk darkness</span>
                  <span className="tabular-nums opacity-75">{isDarkDesk ? `${prefs.backdropDarkness}%` : 'Daylight'}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={prefs.backdropDarkness}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updatePrefs({ backdropDarkness: v, darkDesk: true });
                  }}
                  aria-label="Desk backdrop darkness"
                  className={`w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#C6BEB0] ${
                    isDarkDesk ? 'bg-white/15' : 'bg-[#D6CCB8]'
                  }`}
                />
                <div className="grid grid-cols-3 gap-1">
                  {DARKNESS_PRESETS.map((preset) => {
                    const active =
                      isDarkDesk && Math.abs(prefs.backdropDarkness - preset.value) <= 6;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          sfx.microTick(0.92 + (100 - preset.value) / 500);
                          updatePrefs({ backdropDarkness: preset.value, darkDesk: true });
                        }}
                        className={`py-1 rounded-lg text-[10.5px] font-courier-prime border transition-colors ${
                          active
                            ? isDarkDesk
                              ? 'bg-white/14 border-white/25 text-white'
                              : 'bg-[#2C261E] border-[#2C261E] text-[#FAF5EA]'
                            : isDarkDesk
                            ? 'bg-white/4 border-white/8 text-[#C8C0B4] hover:bg-white/10'
                            : 'bg-white/60 border-[#D5CBB7] text-[#5B5246] hover:bg-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Physical Index-Card "Box" Drawer */}
      <PlatenBoxDrawer
        open={boxOpen}
        notes={notes}
        customCategories={customCategories}
        activeNoteId={activeNoteId}
        darkDesk={isDarkDesk}
        onClose={() => {
          sfx.platenDrawer(false);
          setBoxOpen(false);
        }}
        onSelectNote={(note) => void handleSelectNote(note)}
        onNewSheet={() => void handleNewSheet()}
        onTogglePin={(note) => {
          sfx.microTick(note.pinned ? 0.88 : 1.1);
          void onSaveNote(
            {
              title: note.title,
              content: note.content,
              category: note.category,
              pinned: !note.pinned,
              updatedAtMs: note.updatedAtMs ?? Date.now(),
            },
            note.id,
            true
          );
          if (note.id === activeNoteId) {
            setPinned(!note.pinned);
          }
        }}
        onDeleteNote={(note) => {
          sfx.microTick(0.8);
          onRequestDelete(note);
        }}
      />
    </div>
  );
}

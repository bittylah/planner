'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Edit3,
  Image as ImageIcon,
  ImageOff,
  LayoutGrid,
  Plus,
  Quote,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  ConfirmDialog,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import {
  VISION_CARD_COLORS,
  VISION_TAPE_COLORS,
  type VisionItem,
  type VisionItemType,
} from '@/lib/types';
import { VisionItemModal } from './vision-item-modal';

interface LiveTransform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

type DragAction =
  | {
      mode: 'move';
      id: string;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
      width: number;
      height: number;
      rotation: number;
      moved: boolean;
    }
  | {
      mode: 'resize';
      id: string;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
      originW: number;
      originH: number;
      rotation: number;
      moved: boolean;
    };

function getQuoteTextColor(bg?: string): string {
  const match = VISION_CARD_COLORS.find((c) => c.bg.toLowerCase() === (bg || '').toLowerCase());
  return match ? match.text : '#3F3C35';
}

function PolaroidCard({
  item,
  selected,
  live,
  editingCaption,
  onSelect,
  onPointerStart,
  onResizeStart,
  onDoubleClickText,
  onSaveInlineText,
  onCancelInlineText,
  onRotateBy,
  onStraighten,
  onEditModal,
  onDelete,
}: {
  item: VisionItem;
  selected: boolean;
  live: LiveTransform | null;
  editingCaption: boolean;
  onSelect: () => void;
  onPointerStart: (e: React.PointerEvent) => void;
  onResizeStart: (e: React.PointerEvent) => void;
  onDoubleClickText: () => void;
  onSaveInlineText: (text: string) => void;
  onCancelInlineText: () => void;
  onRotateBy: (delta: number) => void;
  onStraighten: () => void;
  onEditModal: () => void;
  onDelete: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [draftText, setDraftText] = useState(item.caption || '');

  const x = live ? live.x : item.x;
  const y = live ? live.y : item.y;
  const width = live ? live.width : item.width;
  const height = live ? live.height : item.height;
  const rotation = live ? live.rotation : item.rotation;
  const isDragging = Boolean(live);

  const imageUrl = (item.imageUrl || '').trim();
  const isValidImg = /^https?:\/\//i.test(imageUrl) && failedUrl !== imageUrl;
  const hasTape = item.tapeColor && item.tapeColor !== 'none';

  return (
    <div
      data-vision-card="true"
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerDown={onPointerStart}
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        transform: `rotate(${rotation}deg)`,
        zIndex: selected || isDragging ? 9999 : item.zIndex,
        touchAction: 'none',
      }}
      className={`group absolute select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab transition-shadow duration-150'
      }`}
    >
      {/* Translucent Washi Tape Strip */}
      {hasTape && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 w-16 h-6 rounded-[2px] shadow-xs z-20"
          style={{
            backgroundColor: item.tapeColor,
            transform: `translateX(-50%) rotate(${item.rotation >= 0 ? -3 : 3}deg)`,
          }}
        />
      )}

      {/* Floating Card Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute -top-11 right-0 flex items-center gap-1 rounded-full bg-card/95 backdrop-blur-sm border border-line shadow-md px-1.5 py-1 transition-opacity z-30 ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={() => onRotateBy(-3)}
          title="Tilt left"
          aria-label="Tilt left"
          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onStraighten}
          title="Straighten (0°)"
          aria-label="Straighten card"
          className="px-1.5 h-6 rounded-full text-[10px] font-medium text-ink-muted hover:bg-sand hover:text-ink tabular-nums"
        >
          {Math.round(rotation)}°
        </button>
        <button
          type="button"
          onClick={() => onRotateBy(3)}
          title="Tilt right"
          aria-label="Tilt right"
          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
        >
          <RotateCw className="w-3 h-3" />
        </button>
        <span className="w-px h-3.5 bg-line mx-0.5" />
        <button
          type="button"
          onClick={onEditModal}
          title="Edit card"
          aria-label="Edit card"
          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
        >
          <Edit3 className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Delete card"
          aria-label="Delete card"
          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:bg-[#F8E7E4] hover:text-[#B25C4F]"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {/* Card Body */}
      {item.type === 'photo' ? (
        <div
          className={`bg-[#FFFEFA] text-[#3F3C35] rounded-[4px] p-3 pb-4 shadow-[0_10px_28px_rgba(58,50,38,0.14),0_2px_6px_rgba(58,50,38,0.08)] border border-black/[0.05] ${
            selected ? 'ring-2 ring-[#789783]/70' : 'hover:shadow-[0_14px_34px_rgba(58,50,38,0.2)]'
          }`}
        >
          <div
            className="relative w-full overflow-hidden rounded-[2px] bg-[#EFEBE2]"
            style={{ height: `${height}px` }}
          >
            {isValidImg ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imageUrl}
                alt={item.caption || 'Vision board photo'}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setFailedUrl(imageUrl)}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center text-[#7F7A6E]">
                <ImageOff className="w-7 h-7 opacity-70" />
                <span className="text-xs leading-snug">Couldn&apos;t load image</span>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onEditModal}
                  className="text-[11px] font-medium text-[#5C7B67] underline underline-offset-2"
                >
                  Update URL
                </button>
              </div>
            )}
          </div>

          {/* Handwritten Caption Area */}
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              setDraftText(item.caption || '');
              onDoubleClickText();
            }}
            onPointerDown={(e) => {
              if (editingCaption) e.stopPropagation();
            }}
            title="Double-click to edit caption"
            className="mt-2.5 min-h-[2.25rem] flex items-center justify-center text-center px-1 cursor-text"
          >
            {editingCaption ? (
              <input
                type="text"
                autoFocus
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onBlur={() => onSaveInlineText(draftText)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onSaveInlineText(draftText);
                  } else if (e.key === 'Escape') {
                    onCancelInlineText();
                  }
                }}
                placeholder="Write a caption..."
                className="w-full bg-[#F7F4EC] border border-[#789783]/60 rounded px-2 py-0.5 text-center font-handwriting text-2xl text-[#3F3C35] focus:outline-none"
              />
            ) : (
              <p className="font-handwriting text-[1.45rem] leading-tight text-[#433E35] break-words w-full">
                {item.caption?.trim() || (
                  <span className="text-[#9E9789] text-lg opacity-0 group-hover:opacity-100 transition-opacity">
                    Double-click to caption...
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: item.cardColor || VISION_CARD_COLORS[1].bg,
            color: getQuoteTextColor(item.cardColor),
            minHeight: `${height}px`,
          }}
          className={`rounded-xl p-6 flex flex-col items-center justify-center text-center shadow-[0_10px_28px_rgba(58,50,38,0.12),0_2px_6px_rgba(58,50,38,0.06)] border border-black/[0.05] ${
            selected ? 'ring-2 ring-[#789783]/70' : 'hover:shadow-[0_14px_34px_rgba(58,50,38,0.18)]'
          }`}
          onDoubleClick={(e) => {
            e.stopPropagation();
            setDraftText(item.caption || '');
            onDoubleClickText();
          }}
        >
          <Quote className="w-5 h-5 opacity-30 mb-2 shrink-0" />
          {editingCaption ? (
            <textarea
              autoFocus
              rows={3}
              value={draftText}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => setDraftText(e.target.value)}
              onBlur={() => onSaveInlineText(draftText)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSaveInlineText(draftText);
                } else if (e.key === 'Escape') {
                  onCancelInlineText();
                }
              }}
              className="w-full bg-white/60 border border-[#789783]/60 rounded-lg px-2.5 py-1.5 text-center font-editorial text-lg leading-snug focus:outline-none"
            />
          ) : (
            <p className="font-editorial text-lg sm:text-[1.28rem] leading-snug break-words w-full text-balance">
              {item.caption || 'Double-click to write your quote...'}
            </p>
          )}
          {item.subtext && (
            <p className="font-handwriting text-xl opacity-75 mt-2.5">— {item.subtext}</p>
          )}
        </div>
      )}

      {/* Corner Resize Handle */}
      <button
        type="button"
        aria-label="Resize card"
        title="Drag to resize"
        onPointerDown={onResizeStart}
        className={`absolute -bottom-2 -right-2 w-6 h-6 rounded-full bg-card border border-line shadow-sm flex items-center justify-center cursor-nwse-resize transition-opacity z-30 ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[#789783] rounded-br-[2px]" />
      </button>
    </div>
  );
}

export function VisionBoardView() {
  const { visionItems, saveVisionItem, deleteVisionItem, notify } = useDaybloom();

  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragAction | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [liveTransform, setLiveTransform] = useState<LiveTransform | null>(null);

  // Quick URL drop bar
  const [quickUrl, setQuickUrl] = useState('');
  const [quickCaption, setQuickCaption] = useState('');
  const [dropping, setDropping] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<VisionItemType>('photo');
  const [editingItem, setEditingItem] = useState<VisionItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<VisionItem | null>(null);

  const sortedItems = useMemo(
    () => visionItems.slice().sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    [visionItems]
  );

  const nextZIndex = useMemo(() => {
    const maxZ = visionItems.reduce((m, item) => Math.max(m, Number(item.zIndex) || 0), 0);
    return Math.min(99990, maxZ + 1);
  }, [visionItems]);

  const computeSpawnPosition = (index: number) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const jitterX = ((index * 37) % 40) - 20;
    const jitterY = ((index * 23) % 30) - 15;
    return {
      x: Math.max(24, 36 + col * 265 + jitterX),
      y: Math.max(24, 36 + row * 310 + jitterY),
    };
  };

  const canvasMinHeight = useMemo(() => {
    const deepest = visionItems.reduce(
      (max, item) => Math.max(max, (item.y || 0) + (item.height || 220) + 140),
      680
    );
    return Math.max(680, Math.min(2600, deepest));
  }, [visionItems]);

  const canvasMinWidth = useMemo(() => {
    const widest = visionItems.reduce(
      (max, item) => Math.max(max, (item.x || 0) + (item.width || 240) + 80),
      1020
    );
    return Math.max(1020, Math.min(2800, widest));
  }, [visionItems]);

  const buildPayload = (
    item: VisionItem,
    patch: Partial<Omit<VisionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ): Omit<VisionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> => ({
    type: patch.type ?? item.type,
    imageUrl: patch.imageUrl ?? item.imageUrl ?? '',
    caption: patch.caption ?? item.caption ?? '',
    subtext: patch.subtext ?? item.subtext ?? '',
    cardColor: patch.cardColor ?? item.cardColor ?? '#FFFEFA',
    tapeColor: patch.tapeColor ?? item.tapeColor ?? VISION_TAPE_COLORS[0].value,
    x: Math.round(Math.max(0, Math.min(4000, patch.x ?? item.x))),
    y: Math.round(Math.max(0, Math.min(4000, patch.y ?? item.y))),
    width: Math.round(Math.max(150, Math.min(640, patch.width ?? item.width))),
    height: Math.round(Math.max(100, Math.min(640, patch.height ?? item.height))),
    rotation: Math.round(Math.max(-35, Math.min(35, patch.rotation ?? item.rotation))),
    zIndex: Math.min(99999, Math.max(0, patch.zIndex ?? item.zIndex)),
  });

  const handleQuickDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = quickUrl.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      notify('Paste a valid image URL starting with http:// or https://', 'error');
      return;
    }
    setDropping(true);
    try {
      const pos = computeSpawnPosition(visionItems.length);
      const tilt = ((visionItems.length % 5) - 2) * 2.5;
      const tape = VISION_TAPE_COLORS[visionItems.length % 4].value;
      await saveVisionItem({
        type: 'photo',
        imageUrl: url.slice(0, 1000),
        caption: quickCaption.trim().slice(0, 500),
        subtext: '',
        cardColor: '#FFFEFA',
        tapeColor: tape,
        x: pos.x,
        y: pos.y,
        width: 240,
        height: 220,
        rotation: Math.round(tilt),
        zIndex: nextZIndex,
      });
      setQuickUrl('');
      setQuickCaption('');
    } finally {
      setDropping(false);
    }
  };

  const handleSaveModal = async (payload: {
    type: VisionItemType;
    imageUrl: string;
    caption: string;
    subtext: string;
    cardColor: string;
    tapeColor: string;
    rotation: number;
  }) => {
    if (editingItem) {
      await saveVisionItem(buildPayload(editingItem, payload), editingItem.id);
    } else {
      const pos = computeSpawnPosition(visionItems.length);
      await saveVisionItem({
        ...payload,
        x: pos.x,
        y: pos.y,
        width: payload.type === 'photo' ? 240 : 250,
        height: payload.type === 'photo' ? 220 : 170,
        zIndex: nextZIndex,
      });
    }
    setEditingItem(null);
  };

  const startDrag = (e: React.PointerEvent, item: VisionItem) => {
    if (editingCaptionId === item.id) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    setSelectedId(item.id);
    setEditingCaptionId(null);

    const action: DragAction = {
      mode: 'move',
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: item.x,
      originY: item.y,
      width: item.width,
      height: item.height,
      rotation: item.rotation,
      moved: false,
    };
    dragRef.current = action;

    const handleMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.mode !== 'move') return;
      const dx = ev.clientX - cur.startClientX;
      const dy = ev.clientY - cur.startClientY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) cur.moved = true;
      setLiveTransform({
        id: cur.id,
        x: Math.max(0, Math.min(4000, cur.originX + dx)),
        y: Math.max(0, Math.min(4000, cur.originY + dy)),
        width: cur.width,
        height: cur.height,
        rotation: cur.rotation,
      });
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      const cur = dragRef.current;
      dragRef.current = null;
      setLiveTransform(null);
      if (!cur || cur.mode !== 'move' || !cur.moved) return;

      const dx = ev.clientX - cur.startClientX;
      const dy = ev.clientY - cur.startClientY;
      const nextX = Math.max(0, Math.min(4000, Math.round(cur.originX + dx)));
      const nextY = Math.max(0, Math.min(4000, Math.round(cur.originY + dy)));
      void saveVisionItem(
        buildPayload(item, { x: nextX, y: nextY, zIndex: nextZIndex }),
        item.id,
        true
      );
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startResize = (e: React.PointerEvent, item: VisionItem) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedId(item.id);
    setEditingCaptionId(null);

    const action: DragAction = {
      mode: 'resize',
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: item.x,
      originY: item.y,
      originW: item.width,
      originH: item.height,
      rotation: item.rotation,
      moved: false,
    };
    dragRef.current = action;

    const handleMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.mode !== 'resize') return;
      const dx = ev.clientX - cur.startClientX;
      const dy = ev.clientY - cur.startClientY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) cur.moved = true;
      setLiveTransform({
        id: cur.id,
        x: cur.originX,
        y: cur.originY,
        width: Math.max(150, Math.min(600, cur.originW + dx)),
        height: Math.max(100, Math.min(580, cur.originH + dy)),
        rotation: cur.rotation,
      });
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      const cur = dragRef.current;
      dragRef.current = null;
      setLiveTransform(null);
      if (!cur || cur.mode !== 'resize' || !cur.moved) return;

      const dx = ev.clientX - cur.startClientX;
      const dy = ev.clientY - cur.startClientY;
      const nextW = Math.max(150, Math.min(600, Math.round(cur.originW + dx)));
      const nextH = Math.max(100, Math.min(580, Math.round(cur.originH + dy)));
      void saveVisionItem(
        buildPayload(item, { width: nextW, height: nextH, zIndex: nextZIndex }),
        item.id,
        true
      );
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleTidyGrid = async () => {
    if (sortedItems.length === 0) return;
    const cols = 4;
    for (let i = 0; i < sortedItems.length; i++) {
      const item = sortedItems[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const organicTilt = ((i % 3) - 1) * 2;
      await saveVisionItem(
        buildPayload(item, {
          x: 36 + col * 268,
          y: 36 + row * 315,
          rotation: organicTilt,
          zIndex: i + 1,
        }),
        item.id,
        true
      );
    }
    notify('Board arranged neatly');
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
            Vision Board
          </h1>
          <p className="font-handwriting text-2xl text-ink-muted -mt-0.5">
            The life you&apos;re building
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {visionItems.length > 1 && (
            <button
              type="button"
              onClick={() => void handleTidyGrid()}
              className={secondaryBtnClass}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Tidy board
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalDefaultType('quote');
              setModalOpen(true);
            }}
            className={secondaryBtnClass}
          >
            <Quote className="w-3.5 h-3.5" />
            Add quote
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalDefaultType('photo');
              setModalOpen(true);
            }}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            Add photo
          </button>
        </div>
      </header>

      {/* Quick Image URL Drop Bar */}
      <form
        onSubmit={(e) => void handleQuickDrop(e)}
        className="daybloom-card p-3.5 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center gap-2.5"
      >
        <div className="relative flex-1 min-w-0">
          <ImageIcon className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            placeholder="Paste an image URL to drop onto the board..."
            className={`${inputClass} pl-10`}
          />
        </div>
        <input
          type="text"
          value={quickCaption}
          onChange={(e) => setQuickCaption(e.target.value)}
          placeholder="Optional caption..."
          className={`${inputClass} md:w-56 font-handwriting text-xl py-2`}
        />
        <button type="submit" disabled={dropping || !quickUrl.trim()} className={primaryBtnClass}>
          {dropping ? 'Dropping...' : 'Drop Polaroid'}
        </button>
      </form>

      {/* Interactive Parchment Dot-Grid Canvas */}
      <div className="rounded-[2rem] border border-line shadow-[var(--shadow-card)] overflow-auto max-h-[78vh]">
        <div
          ref={boardRef}
          onClick={() => {
            setSelectedId(null);
            setEditingCaptionId(null);
          }}
          style={{ minHeight: `${canvasMinHeight}px`, minWidth: `${canvasMinWidth}px` }}
          className="vision-canvas-bg relative w-full"
        >
          {/* Quiet Watermark Centerpiece when empty */}
          {sortedItems.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
              <div className="pointer-events-auto max-w-md w-full text-center space-y-4">
                <div className="mx-auto w-24 h-28 rounded-[4px] bg-[#FFFEFA] shadow-md -rotate-3 p-2.5 pb-6 border border-black/[0.05] flex items-center justify-center">
                  <div className="w-full h-full bg-[#DCE8D9]/70 rounded-[2px] flex items-center justify-center text-[#5C7B67]">
                    <Sparkles className="w-7 h-7" />
                  </div>
                </div>
                <div>
                  <h2 className="font-editorial text-2xl text-ink">
                    The life you&apos;re building
                  </h2>
                  <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                    Paste any image URL above to drop a Polaroid onto your canvas, or pin a quote card. Drag, resize, tilt, and double-click captions anytime—everything saves automatically.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setModalDefaultType('photo');
                      setModalOpen(true);
                    }}
                    className={primaryBtnClass}
                  >
                    <ImageIcon className="w-4 h-4" /> Add first photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setModalDefaultType('quote');
                      setModalOpen(true);
                    }}
                    className={secondaryBtnClass}
                  >
                    <Quote className="w-4 h-4" /> Pin a quote
                  </button>
                </div>
              </div>
            </div>
          ) : (
            sortedItems.map((item) => (
              <PolaroidCard
                key={item.id}
                item={item}
                selected={selectedId === item.id}
                live={liveTransform && liveTransform.id === item.id ? liveTransform : null}
                editingCaption={editingCaptionId === item.id}
                onSelect={() => setSelectedId(item.id)}
                onPointerStart={(e) => startDrag(e, item)}
                onResizeStart={(e) => startResize(e, item)}
                onDoubleClickText={() => {
                  setSelectedId(item.id);
                  setEditingCaptionId(item.id);
                }}
                onSaveInlineText={(text) => {
                  setEditingCaptionId(null);
                  const clean = text.trim().slice(0, 500);
                  if (clean !== (item.caption || '')) {
                    void saveVisionItem(buildPayload(item, { caption: clean }), item.id, true);
                  }
                }}
                onCancelInlineText={() => setEditingCaptionId(null)}
                onRotateBy={(delta) => {
                  const next = Math.max(-35, Math.min(35, (item.rotation || 0) + delta));
                  void saveVisionItem(buildPayload(item, { rotation: next }), item.id, true);
                }}
                onStraighten={() => {
                  void saveVisionItem(buildPayload(item, { rotation: 0 }), item.id, true);
                }}
                onEditModal={() => {
                  setEditingItem(item);
                  setModalDefaultType(item.type);
                  setModalOpen(true);
                }}
                onDelete={() => setDeletingItem(item)}
              />
            ))
          )}
        </div>
      </div>

      {/* Subtle Bottom Hint */}
      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>Drag cards to arrange</span>
        <span>·</span>
        <span>Corner handle to resize</span>
        <span>·</span>
        <span>Hover or click card to tilt</span>
        <span>·</span>
        <span>Double-click text to edit caption</span>
      </p>

      <VisionItemModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        editing={editingItem}
        defaultType={modalDefaultType}
        onSave={handleSaveModal}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Remove card from board?"
        message="This removes the selected card from your Vision Board."
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (deletingItem) {
            if (selectedId === deletingItem.id) setSelectedId(null);
            await deleteVisionItem(deletingItem.id);
          }
        }}
      />
    </div>
  );
}

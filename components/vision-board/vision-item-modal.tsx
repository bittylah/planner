'use client';

import React, { useState } from 'react';
import { Image as ImageIcon, ImageOff, Quote } from 'lucide-react';
import {
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import {
  VISION_CARD_COLORS,
  VISION_TAPE_COLORS,
  type VisionItem,
  type VisionItemType,
} from '@/lib/types';

function UrlPreview({ url }: { url: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmed = url.trim();
  if (!trimmed) return null;

  const isValidProtocol = /^https?:\/\//i.test(trimmed);
  if (!isValidProtocol || failedUrl === trimmed) {
    return (
      <div className="h-32 rounded-xl bg-sand/70 border border-dashed border-line flex flex-col items-center justify-center gap-1.5 text-xs text-ink-muted">
        <ImageOff className="w-5 h-5" />
        <span>{isValidProtocol ? 'Preview unavailable — fallback will be shown.' : 'Use a valid http:// or https:// image URL.'}</span>
      </div>
    );
  }

  return (
    <div className="h-36 rounded-xl overflow-hidden bg-sand/60 border border-line">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={trimmed}
        alt="Preview"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(trimmed)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

function VisionFormInner({
  initial,
  defaultType,
  onSave,
  onCancel,
}: {
  initial: VisionItem | null;
  defaultType: VisionItemType;
  onSave: (payload: {
    type: VisionItemType;
    imageUrl: string;
    caption: string;
    subtext: string;
    cardColor: string;
    tapeColor: string;
    rotation: number;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [type, setType] = useState<VisionItemType>(initial?.type || defaultType);
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || '');
  const [caption, setCaption] = useState(initial?.caption || '');
  const [subtext, setSubtext] = useState(initial?.subtext || '');
  const [cardColor, setCardColor] = useState(initial?.cardColor || VISION_CARD_COLORS[1].bg);
  const [tapeColor, setTapeColor] = useState(initial?.tapeColor || VISION_TAPE_COLORS[0].value);
  const [rotation, setRotation] = useState(initial?.rotation ?? (defaultType === 'photo' ? -2 : 2));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (type === 'photo' && !imageUrl.trim()) {
      setError('Paste an image URL to drop a Polaroid onto your board.');
      return;
    }
    if (type === 'quote' && !caption.trim()) {
      setError('Write a quote or intention for this card.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave({
        type,
        imageUrl: type === 'photo' ? imageUrl.trim().slice(0, 1000) : '',
        caption: caption.trim().slice(0, 500),
        subtext: subtext.trim().slice(0, 120),
        cardColor: type === 'quote' ? cardColor : '#FFFEFA',
        tapeColor,
        rotation: Math.max(-25, Math.min(25, Number(rotation) || 0)),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {!initial && (
        <div className="flex gap-1 p-1 rounded-full bg-sand">
          <button
            type="button"
            onClick={() => {
              setType('photo');
              setError('');
            }}
            className={`flex-1 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
              type === 'photo' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> Polaroid photo
          </button>
          <button
            type="button"
            onClick={() => {
              setType('quote');
              setError('');
            }}
            className={`flex-1 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
              type === 'quote' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Quote className="w-3.5 h-3.5" /> Quote / note
          </button>
        </div>
      )}

      {type === 'photo' ? (
        <>
          <div>
            <label className={labelClass}>Image URL</label>
            <input
              type="text"
              required
              autoFocus
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                if (error) setError('');
              }}
              placeholder="https://images.unsplash.com/..."
              className={inputClass}
            />
          </div>
          <UrlPreview url={imageUrl} />
          <div>
            <label className={labelClass}>Handwritten caption (optional)</label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Slow mornings in Lisbon"
              className={`${inputClass} font-handwriting text-xl`}
            />
          </div>
        </>
      ) : (
        <>
          <div>
            <label className={labelClass}>Quote or affirmation</label>
            <textarea
              rows={3}
              required
              autoFocus
              value={caption}
              onChange={(e) => {
                setCaption(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Build a life that feels calm on the inside."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Attribution / label (optional)</label>
            <input
              type="text"
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              placeholder="e.g. 2026 intention"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Paper color</label>
            <div className="flex flex-wrap gap-2">
              {VISION_CARD_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  onClick={() => setCardColor(c.bg)}
                  className={`w-8 h-8 rounded-full border border-line transition-transform ${
                    cardColor === c.bg ? 'scale-110 ring-2 ring-ink/35 ring-offset-2 ring-offset-card' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.bg }}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        <div>
          <label className={labelClass}>Masking tape</label>
          <div className="flex flex-wrap gap-2">
            {VISION_TAPE_COLORS.map((t) => (
              <button
                key={t.name}
                type="button"
                title={t.name}
                onClick={() => setTapeColor(t.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                  tapeColor === t.value
                    ? 'border-ink/50 text-ink font-medium'
                    : 'border-line text-ink-muted hover:text-ink'
                }`}
                style={{ backgroundColor: t.value === 'none' ? 'transparent' : t.value }}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={labelClass}>Tilt ({rotation}°)</label>
          <input
            type="range"
            min={-18}
            max={18}
            step={1}
            value={rotation}
            onChange={(e) => setRotation(Number(e.target.value))}
            className="w-full accent-[#789783] mt-2"
          />
        </div>
      </div>

      {error && <p className="text-xs text-[#B25C4F]">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-full text-sm text-ink-muted hover:bg-sand transition-colors"
        >
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryBtnClass}>
          {saving ? 'Saving...' : initial ? 'Save changes' : type === 'photo' ? 'Drop Polaroid' : 'Pin note'}
        </button>
      </div>
    </form>
  );
}

export function VisionItemModal({
  open,
  onClose,
  editing,
  defaultType = 'photo',
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editing: VisionItem | null;
  defaultType?: VisionItemType;
  onSave: (payload: {
    type: VisionItemType;
    imageUrl: string;
    caption: string;
    subtext: string;
    cardColor: string;
    tapeColor: string;
    rotation: number;
  }) => Promise<void>;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit card' : defaultType === 'quote' ? 'Add quote card' : 'Add Polaroid photo'}
      description="Double-click any caption on the canvas to edit it directly."
      maxWidth="max-w-md"
    >
      <VisionFormInner
        key={`${open ? 'open' : 'closed'}_${editing?.id || 'new'}_${defaultType}`}
        initial={editing}
        defaultType={defaultType}
        onSave={async (payload) => {
          await onSave(payload);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}

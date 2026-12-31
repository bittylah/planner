'use client';

import React, { useEffect } from 'react';
import { X, Sprout } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#2E2B26]/40 dark:bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative w-full max-h-[90vh] overflow-y-auto bg-card text-ink rounded-[1.75rem] border border-line shadow-xl p-6 sm:p-7',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="font-editorial text-2xl text-ink leading-tight">{title}</h2>
            {description && <p className="text-sm text-ink-muted mt-1">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <p className="text-sm text-ink-muted mb-6 leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full text-sm font-medium text-ink-muted hover:bg-sand transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={async () => {
            await onConfirm();
            onClose();
          }}
          className={cn(
            'px-5 py-2 rounded-full text-sm font-medium text-white transition-opacity hover:opacity-90',
            destructive ? 'bg-[#B25C4F]' : 'bg-[#789783]'
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="daybloom-card p-8 sm:p-10 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-soft-green flex items-center justify-center text-[#5C7B67] mb-4">
        <Sprout className="w-6 h-6" />
      </div>
      <h3 className="font-editorial text-xl text-ink mb-1.5">{title}</h3>
      <p className="text-sm text-ink-muted max-w-sm mb-5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-5 py-2.5 rounded-full bg-[#789783] text-white text-sm font-medium hover:bg-[#5C7B67] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ProgressRing({
  value,
  size = 68,
  stroke = 6,
  color = '#789783',
  trackColor = 'rgba(136,107,84,0.14)',
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums text-ink">
        {label ?? `${Math.round(pct)}%`}
      </span>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 rounded-[2rem] bg-sand" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 h-80 rounded-[1.5rem] bg-sand" />
        <div className="h-80 rounded-[1.5rem] bg-sand" />
      </div>
    </div>
  );
}

export const inputClass =
  'w-full rounded-xl bg-sand/70 border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-[#789783]/45 focus:border-[#789783] transition-colors';

export const labelClass = 'block text-xs font-medium text-ink-muted mb-1.5';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[#789783] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5C7B67] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-full bg-sand px-4 py-2 text-sm font-medium text-ink hover:opacity-85 transition-opacity whitespace-nowrap shrink-0';

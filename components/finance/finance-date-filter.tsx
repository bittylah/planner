'use client';

import React from 'react';
import type { DateRangePreset } from '@/lib/finance-utils';

const PRESET_LABELS: Record<DateRangePreset, string> = {
  today: 'Today',
  '7days': '7 days',
  '14days': '14 days',
  '30days': '30 days',
  thisMonth: 'This month',
  thisYear: 'This year',
  allTime: 'All time',
  custom: 'Custom',
};

export function FinanceDateFilter({
  preset,
  onPresetChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
  presets = ['thisMonth', 'thisYear', 'allTime', 'custom'],
}: {
  preset: DateRangePreset;
  onPresetChange: (p: DateRangePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (v: string) => void;
  onCustomEndChange: (v: string) => void;
  presets?: DateRangePreset[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-sand/80 border border-line">
        {presets.map((p) => {
          const active = preset === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPresetChange(p)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {PRESET_LABELS[p]}
            </button>
          );
        })}
      </div>

      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={customStart}
            onChange={(e) => onCustomStartChange(e.target.value)}
            className="rounded-xl bg-card border border-line px-3 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-[#789783]/45"
          />
          <span className="text-xs text-ink-muted">to</span>
          <input
            type="date"
            aria-label="End date"
            value={customEnd}
            onChange={(e) => onCustomEndChange(e.target.value)}
            className="rounded-xl bg-card border border-line px-3 py-1.5 text-xs text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-[#789783]/45"
          />
        </div>
      )}
    </div>
  );
}

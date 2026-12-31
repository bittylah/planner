'use client';

import React from 'react';
import { Volume2, VolumeX, CheckCheck, Droplets, Coins, Sparkles } from 'lucide-react';
import { useSoundSettings } from '@/components/sound/sound-context';
import { sfx } from '@/lib/sound-engine';

export function SoundSettingsCard() {
  const { enabled, volume, setEnabled, setVolume } = useSoundSettings();
  const volumePct = Math.round(volume * 100);

  return (
    <section className="daybloom-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Sound effects</h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Gentle, tactile Web Audio feedback for habits, water pours, savings jars, tasks, and navigation.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full bg-sand self-start shrink-0">
          <button
            type="button"
            onClick={() => {
              setEnabled(true);
              sfx.setSettings({ enabled: true, volume: volume > 0 ? volume : 0.65 });
              if (volume <= 0) setVolume(0.65);
              sfx.microTick(1.1);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              enabled ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" /> On
          </button>
          <button
            type="button"
            onClick={() => setEnabled(false)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              !enabled ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <VolumeX className="w-3.5 h-3.5" /> Off
          </button>
        </div>
      </div>

      {/* Volume Slider */}
      <div className={`space-y-2 transition-opacity ${enabled ? 'opacity-100' : 'opacity-50'}`}>
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="daybloom-sfx-volume" className="font-medium text-ink">
            Volume
          </label>
          <span className="text-ink-muted tabular-nums">{enabled ? `${volumePct}%` : 'Muted'}</span>
        </div>
        <input
          id="daybloom-sfx-volume"
          type="range"
          min={0}
          max={100}
          step={1}
          disabled={!enabled}
          value={volumePct}
          onChange={(e) => {
            const nextVol = Number(e.target.value) / 100;
            setVolume(nextVol);
          }}
          onPointerUp={() => {
            if (enabled && volume > 0) {
              sfx.microTick(1);
            }
          }}
          className="w-full h-1.5 rounded-full bg-sand appearance-none cursor-pointer accent-[#789783] disabled:cursor-not-allowed"
        />
        <p className="text-[11px] text-ink-muted">
          Persists across reloads. Sounds stay balanced and gentle on desktop and iOS Safari.
        </p>
      </div>

      {/* Tactile preview buttons */}
      <div className="pt-3 border-t border-line flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted mr-1">
          Preview
        </span>
        <button
          type="button"
          disabled={!enabled}
          onClick={() => sfx.habitTick(0.65)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:bg-sand disabled:opacity-45 transition-colors"
        >
          <Sparkles className="w-3 h-3 text-[#789783]" />
          Habit tap
        </button>
        <button
          type="button"
          disabled={!enabled}
          onClick={() => sfx.habitComplete('prayer')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:bg-sand disabled:opacity-45 transition-colors"
        >
          <CheckCheck className="w-3 h-3 text-[#C2945B]" />
          Soft bell
        </button>
        <button
          type="button"
          disabled={!enabled}
          onClick={() => sfx.waterPour()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:bg-sand disabled:opacity-45 transition-colors"
        >
          <Droplets className="w-3 h-3 text-[#628FB8]" />
          Water pour
        </button>
        <button
          type="button"
          disabled={!enabled}
          onClick={() => sfx.coinDeposit()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:bg-sand disabled:opacity-45 transition-colors"
        >
          <Coins className="w-3 h-3 text-[#C8942A]" />
          Coin jar
        </button>
      </div>
    </section>
  );
}

'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SOUND_SETTINGS,
  SOUND_STORAGE_KEY,
  sfx,
  type SoundSettings,
} from '@/lib/sound-engine';

function sanitizeSettings(raw: unknown): SoundSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SOUND_SETTINGS;
  const obj = raw as Record<string, unknown>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_SOUND_SETTINGS.enabled;
  const volume =
    typeof obj.volume === 'number' && Number.isFinite(obj.volume)
      ? Math.max(0, Math.min(1, obj.volume))
      : DEFAULT_SOUND_SETTINGS.volume;
  return { enabled, volume };
}

function readStoredSettings(): SoundSettings {
  if (typeof window === 'undefined') return DEFAULT_SOUND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return DEFAULT_SOUND_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SOUND_SETTINGS;
  }
}

function writeStoredSettings(next: SoundSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

interface SoundContextValue extends SoundSettings {
  hydrated: boolean;
  setEnabled: (enabled: boolean) => void;
  setVolume: (volume: number) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted preferences, sync across tabs, and unlock AudioContext on first gesture
  useEffect(() => {
    const loaded = readStoredSettings();
    sfx.setSettings(loaded);

    const raf = window.requestAnimationFrame(() => {
      setSettings(loaded);
      setHydrated(true);
    });

    const handleFirstGesture = () => {
      sfx.unlock();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SOUND_STORAGE_KEY && e.newValue) {
        try {
          const parsed = sanitizeSettings(JSON.parse(e.newValue));
          sfx.setSettings(parsed);
          setSettings(parsed);
        } catch {
          // ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<SoundSettings>) => {
    setSettings((prev) => {
      const next = sanitizeSettings({ ...prev, ...patch });
      sfx.setSettings(next);
      writeStoredSettings(next);
      return next;
    });
  }, []);

  const setEnabled = useCallback((enabled: boolean) => updateSettings({ enabled }), [updateSettings]);
  const setVolume = useCallback((volume: number) => updateSettings({ volume }), [updateSettings]);

  return (
    <SoundContext.Provider
      value={{
        enabled: settings.enabled,
        volume: settings.volume,
        hydrated,
        setEnabled,
        setVolume,
      }}
    >
      {children}
    </SoundContext.Provider>
  );
}

export function useSoundSettings(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSoundSettings must be used within SoundProvider');
  }
  return ctx;
}

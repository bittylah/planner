'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AmbientTheme = 'snow' | 'rain' | 'autumn' | 'spring';
export type AmbientIntensity = 'off' | 'subtle' | 'rich';

export interface AmbientPreferences {
  theme: AmbientTheme;
  intensity: AmbientIntensity;
  reduceMotion: boolean;
  stringLights: boolean;
}

const STORAGE_KEY = 'daybloom_ambient_v1';

const DEFAULT_PREFS: AmbientPreferences = {
  theme: 'spring',
  intensity: 'subtle',
  reduceMotion: false,
  stringLights: true,
};

const VALID_THEMES: AmbientTheme[] = ['snow', 'rain', 'autumn', 'spring'];
const VALID_INTENSITIES: AmbientIntensity[] = ['off', 'subtle', 'rich'];

function sanitizePrefs(raw: unknown): AmbientPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS;
  const obj = raw as Record<string, unknown>;
  const theme = VALID_THEMES.includes(obj.theme as AmbientTheme)
    ? (obj.theme as AmbientTheme)
    : DEFAULT_PREFS.theme;
  const intensity = VALID_INTENSITIES.includes(obj.intensity as AmbientIntensity)
    ? (obj.intensity as AmbientIntensity)
    : DEFAULT_PREFS.intensity;
  const reduceMotion = typeof obj.reduceMotion === 'boolean' ? obj.reduceMotion : DEFAULT_PREFS.reduceMotion;
  const stringLights = typeof obj.stringLights === 'boolean' ? obj.stringLights : DEFAULT_PREFS.stringLights;
  return { theme, intensity, reduceMotion, stringLights };
}

function readStoredPrefs(): AmbientPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return sanitizePrefs(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFS;
  }
}

function writeStoredPrefs(prefs: AmbientPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

interface AmbientContextValue extends AmbientPreferences {
  hydrated: boolean;
  isDark: boolean;
  setTheme: (theme: AmbientTheme) => void;
  setIntensity: (intensity: AmbientIntensity) => void;
  setReduceMotion: (reduce: boolean) => void;
  setStringLights: (enabled: boolean) => void;
}

const AmbientContext = createContext<AmbientContextValue | null>(null);

export function AmbientProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AmbientPreferences>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Hydrate persisted preferences from localStorage & sync across open browser tabs
  useEffect(() => {
    const loaded = readStoredPrefs();
    // Apply after mount to keep SSR and initial client markup identical
    const raf = window.requestAnimationFrame(() => {
      setPrefs(loaded);
      setIsDark(document.documentElement.classList.contains('dark'));
      setHydrated(true);
    });

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setPrefs(sanitizePrefs(JSON.parse(e.newValue)));
        } catch {
          // ignore invalid JSON
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('storage', handleStorage);
      observer.disconnect();
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<AmbientPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      writeStoredPrefs(next);
      return next;
    });
  }, []);

  const setTheme = useCallback((theme: AmbientTheme) => updatePrefs({ theme }), [updatePrefs]);
  const setIntensity = useCallback((intensity: AmbientIntensity) => updatePrefs({ intensity }), [updatePrefs]);
  const setReduceMotion = useCallback((reduceMotion: boolean) => updatePrefs({ reduceMotion }), [updatePrefs]);
  const setStringLights = useCallback((stringLights: boolean) => updatePrefs({ stringLights }), [updatePrefs]);

  // Mirror ambient preferences onto <html> so CSS card accents cross-fade globally
  useEffect(() => {
    if (!hydrated || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.ambientTheme = prefs.theme;
    root.dataset.ambientIntensity = prefs.intensity;
    root.dataset.ambientLights = prefs.stringLights ? 'on' : 'off';
  }, [hydrated, prefs.theme, prefs.intensity, prefs.stringLights]);

  return (
    <AmbientContext.Provider
      value={{
        ...prefs,
        hydrated,
        isDark,
        setTheme,
        setIntensity,
        setReduceMotion,
        setStringLights,
      }}
    >
      {children}
    </AmbientContext.Provider>
  );
}

export function useAmbient(): AmbientContextValue {
  const ctx = useContext(AmbientContext);
  if (!ctx) {
    throw new Error('useAmbient must be used within AmbientProvider');
  }
  return ctx;
}

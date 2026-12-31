'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribeOnline(onStoreChange: () => void): () => void {
  window.addEventListener('online', onStoreChange);
  window.addEventListener('offline', onStoreChange);
  return () => {
    window.removeEventListener('online', onStoreChange);
    window.removeEventListener('offline', onStoreChange);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

function syncThemeColorMeta() {
  const isDark = document.documentElement.classList.contains('dark');
  const color = isDark ? '#1C1B18' : '#F7F4EC';

  let dynamicMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-daybloom-dynamic="true"]');
  if (!dynamicMeta) {
    dynamicMeta = document.createElement('meta');
    dynamicMeta.name = 'theme-color';
    dynamicMeta.setAttribute('data-daybloom-dynamic', 'true');
    document.head.prepend(dynamicMeta);
  }
  dynamicMeta.content = color;
}

export function PWAManager() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );

  // Register lightweight service worker in production; in dev, clear stale SW caches to prevent chunk mismatches
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const isDevHost =
      process.env.NODE_ENV === 'development' ||
      window.location.hostname.startsWith('ais-dev-');

    if (isDevHost) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
        .catch(() => undefined);
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith('daybloom-shell-'))
                .map((key) => caches.delete(key))
            )
          )
          .catch(() => undefined);
      }
      return;
    }

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (window.location.protocol !== 'https:' && !isLocalhost) return;

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {
          // Service worker registration is progressive; fail silently
        });
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  // Keep iOS/mobile status bar theme color in sync with Daybloom's dark/light toggle
  useEffect(() => {
    if (typeof window === 'undefined') return;
    syncThemeColorMeta();

    const observer = new MutationObserver(() => {
      syncThemeColorMeta();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 z-[95] no-print pointer-events-none"
      style={{ top: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
    >
      <div className="inline-flex items-center gap-2 rounded-full bg-card/95 backdrop-blur-sm border border-line px-3.5 py-1.5 text-xs font-medium text-ink shadow-md">
        <WifiOff className="w-3.5 h-3.5 text-[#B67D62]" />
        <span>You&apos;re offline — changes sync when reconnected</span>
      </div>
    </div>
  );
}

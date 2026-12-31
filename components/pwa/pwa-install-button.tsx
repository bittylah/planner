'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/use-pwa-install';
import { Modal, primaryBtnClass, secondaryBtnClass } from '@/components/ui/primitives';

export function PWAInstallButton({
  variant = 'compact',
  onAction,
}: {
  variant?: 'compact' | 'card';
  onAction?: () => void;
}) {
  const { isInstalled, isIOS, isInstallable, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) onAction?.();
      return;
    }
    setGuideOpen(true);
  };

  if (variant === 'compact') {
    if (isInstalled) return null;
    return (
      <>
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex items-center gap-3 px-3 py-2 text-sm text-ink-muted hover:text-ink transition-colors w-full text-left"
        >
          <Smartphone className="w-4 h-4 text-[#5C7B67] dark:text-[#A5C4AF]" />
          <span>{isInstallable ? 'Install app' : 'Add to Home Screen'}</span>
        </button>

        <IOSInstallGuideModal
          open={guideOpen}
          onClose={() => {
            setGuideOpen(false);
            onAction?.();
          }}
          isIOS={isIOS}
        />
      </>
    );
  }

  return (
    <section className="daybloom-card p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#5C7B67] dark:text-[#A5C4AF]" />
            <h2 className="font-editorial text-2xl text-ink">App &amp; Home Screen</h2>
          </div>
          <p className="text-sm text-ink-muted">
            {isInstalled
              ? 'Daybloom is running full-screen as an installed app without browser bars.'
              : 'Add Daybloom to your iPhone Home Screen so it launches full-screen like a native app with its own icon and safe-area spacing.'}
          </p>
        </div>

        {isInstalled ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-soft-green px-3.5 py-2 text-xs font-medium text-[#2F4D37] dark:text-[#D9EBDC]">
            <CheckCircle2 className="w-4 h-4" />
            Installed as app
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void handleClick()}
            className={isInstallable ? primaryBtnClass : secondaryBtnClass}
          >
            {isInstallable ? (
              <>
                <Download className="w-4 h-4" />
                Install Daybloom
              </>
            ) : (
              <>
                <PlusSquare className="w-4 h-4 text-[#5C7B67] dark:text-[#A5C4AF]" />
                How to add on iPhone
              </>
            )}
          </button>
        )}
      </div>

      {!isInstalled && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-2xl bg-sand/70 border border-line p-3.5 text-xs text-ink-muted space-y-1">
            <div className="flex items-center gap-1.5 text-ink font-medium">
              <Share className="w-3.5 h-3.5 text-[#5C7B67] dark:text-[#A5C4AF]" />
              1. Tap Share in Safari
            </div>
            <p>Open Daybloom in Safari and tap the Share icon in the bottom bar.</p>
          </div>
          <div className="rounded-2xl bg-sand/70 border border-line p-3.5 text-xs text-ink-muted space-y-1">
            <div className="flex items-center gap-1.5 text-ink font-medium">
              <PlusSquare className="w-3.5 h-3.5 text-[#5C7B67] dark:text-[#A5C4AF]" />
              2. Add to Home Screen
            </div>
            <p>Scroll down in the share sheet and tap &ldquo;Add to Home Screen&rdquo;.</p>
          </div>
          <div className="rounded-2xl bg-sand/70 border border-line p-3.5 text-xs text-ink-muted space-y-1">
            <div className="flex items-center gap-1.5 text-ink font-medium">
              <Sparkles className="w-3.5 h-3.5 text-[#5C7B67] dark:text-[#A5C4AF]" />
              3. Open full-screen
            </div>
            <p>Tap &ldquo;Add&rdquo; to launch Daybloom with its own icon and no address bar.</p>
          </div>
        </div>
      )}

      <IOSInstallGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        isIOS={isIOS}
      />
    </section>
  );
}

function IOSInstallGuideModal({
  open,
  onClose,
  isIOS,
}: {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Daybloom to Home Screen"
      description={
        isIOS
          ? 'Follow these quick steps in Safari to run Daybloom full-screen on your iPhone.'
          : 'You can install Daybloom on your phone or computer so it opens in its own standalone window.'
      }
    >
      <ol className="space-y-3 text-sm text-ink">
        <li className="flex items-start gap-3 rounded-2xl bg-sand/70 border border-line p-3.5">
          <div className="w-7 h-7 rounded-full bg-soft-green text-[#2F4D37] dark:text-[#D9EBDC] flex items-center justify-center shrink-0">
            <Share className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-medium">Open in Safari &amp; tap Share</p>
            <p className="text-xs text-ink-muted mt-0.5">
              Tap the Share button at the bottom of Safari (or in the browser menu on desktop).
            </p>
          </div>
        </li>
        <li className="flex items-start gap-3 rounded-2xl bg-sand/70 border border-line p-3.5">
          <div className="w-7 h-7 rounded-full bg-soft-green text-[#2F4D37] dark:text-[#D9EBDC] flex items-center justify-center shrink-0">
            <PlusSquare className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-medium">Select &ldquo;Add to Home Screen&rdquo;</p>
            <p className="text-xs text-ink-muted mt-0.5">
              Scroll the menu until you see Add to Home Screen, then tap it.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-3 rounded-2xl bg-sand/70 border border-line p-3.5">
          <div className="w-7 h-7 rounded-full bg-soft-green text-[#2F4D37] dark:text-[#D9EBDC] flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-medium">Confirm &ldquo;Add&rdquo;</p>
            <p className="text-xs text-ink-muted mt-0.5">
              Launch Daybloom from your Home Screen for full-screen standalone mode without the Safari address bar.
            </p>
          </div>
        </li>
      </ol>
      <div className="flex justify-end pt-5">
        <button type="button" onClick={onClose} className={primaryBtnClass}>
          Got it
        </button>
      </div>
    </Modal>
  );
}

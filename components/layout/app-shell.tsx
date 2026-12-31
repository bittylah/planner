'use client';

import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  CalendarDays,
  CheckSquare,
  Target,
  HeartPulse,
  UtensilsCrossed,
  Wallet,
  FileText,
  Library,
  BarChart3,
  Settings,
  Plus,
  Menu,
  X,
  PanelLeftOpen,
  PanelLeftClose,
  LogOut,
  Sprout,
  Droplets,
  Sparkles,
  Timer,
  Sunrise,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import { LandscapeBanner } from '@/components/illustrations/landscape-banner';
import { Modal, inputClass, labelClass, primaryBtnClass, secondaryBtnClass } from '@/components/ui/primitives';
import { todayKey } from '@/lib/format';
import {
  EVENT_CATEGORIES,
  EVENT_COLORS,
  EXPENSE_CATEGORIES,
  getAllNoteCategories,
} from '@/lib/types';
import { PWAInstallButton } from '@/components/pwa/pwa-install-button';
import { AmbientPopoverButton } from '@/components/ambient/ambient-switcher';
import { sfx } from '@/lib/sound-engine';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/planner', label: 'Planner', icon: CalendarDays },
  { href: '/habits', label: 'Habits', icon: CheckSquare },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/vision-board', label: 'Vision Board', icon: Sparkles },
  { href: '/focus', label: 'Focus', icon: Timer },
  { href: '/sunday-reset', label: 'Sunday Reset', icon: Sunrise },
  { href: '/wellness', label: 'Wellness', icon: HeartPulse },
  { href: '/meals', label: 'Meals & Recipes', icon: UtensilsCrossed },
  { href: '/finance', label: 'Finance', icon: Wallet },
  { href: '/notes', label: 'Notes', icon: FileText },
  { href: '/library', label: 'Library', icon: Library },
  { href: '/statistics', label: 'Statistics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_SCROLL_KEY = 'daybloom_sidebar_scroll_top';
let savedSidebarScrollTop = 0;

function persistSidebarScroll(top: number) {
  savedSidebarScrollTop = top;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(Math.round(top)));
    } catch {
      // ignore storage errors
    }
  }
}

function readPersistedSidebarScroll(): number {
  if (savedSidebarScrollTop > 0) return savedSidebarScrollTop;
  if (typeof window !== 'undefined') {
    try {
      const raw = Number(window.sessionStorage.getItem(SIDEBAR_SCROLL_KEY));
      if (!Number.isNaN(raw) && raw > 0) {
        savedSidebarScrollTop = raw;
        return raw;
      }
    } catch {
      // ignore storage errors
    }
  }
  return 0;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const {
    user,
    authReady,
    dataReady,
    account,
    signIn,
    signOut,
    saveTask,
    saveEvent,
    saveTransaction,
    saveNote,
    customNoteCategories,
    upsertWaterLog,
    waterLogs,
    notify,
  } = useDaybloom();
  const allNoteCategories = getAllNoteCategories(customNoteCategories);

  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<'task' | 'event' | 'expense' | 'note'>('task');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState('Personal');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickContent, setQuickContent] = useState('');
  const [quickHour, setQuickHour] = useState('9');
  const [savingQuick, setSavingQuick] = useState(false);

  const restoreDesktopNavScroll = useCallback(() => {
    const nav = desktopNavRef.current;
    if (!nav) return;
    const target = readPersistedSidebarScroll();
    if (target > 0) {
      nav.scrollTop = target;
    }
  }, []);

  useLayoutEffect(() => {
    restoreDesktopNavScroll();
    const rafId = window.requestAnimationFrame(restoreDesktopNavScroll);
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname, authReady, user, dataReady, expanded, restoreDesktopNavScroll]);

  const handleDesktopNavScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    persistSidebarScroll(e.currentTarget.scrollTop);
  }, []);

  const captureNavScrollNow = useCallback(() => {
    if (desktopNavRef.current) {
      persistSidebarScroll(desktopNavRef.current.scrollTop);
    }
  }, []);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setSavingQuick(true);
    const today = todayKey();
    try {
      if (quickTab === 'task') {
        await saveTask({
          title: quickTitle.trim().slice(0, 160),
          date: today,
          category: quickCategory,
          priority: 'medium',
          color: EVENT_COLORS[quickCategory] || '#789783',
          completed: false,
          isTopThree: false,
        });
      } else if (quickTab === 'event') {
        const hr = Math.max(0, Math.min(23, Number(quickHour) || 9));
        await saveEvent({
          title: quickTitle.trim().slice(0, 160),
          date: today,
          startHour: hr,
          durationHours: 1,
          category: quickCategory,
          color: EVENT_COLORS[quickCategory] || '#789783',
          allDay: false,
          recurrence: 'none',
        });
      } else if (quickTab === 'expense') {
        const amt = Number(quickAmount);
        if (Number.isNaN(amt) || amt <= 0) {
          notify('Enter a valid amount greater than 0.', 'error');
          setSavingQuick(false);
          return;
        }
        await saveTransaction({
          description: quickTitle.trim().slice(0, 200),
          amount: amt,
          type: 'expense',
          category: quickCategory,
          date: today,
          paymentMethod: 'Card',
        });
      } else {
        await saveNote({
          title: quickTitle.trim().slice(0, 200),
          content: quickContent.trim().slice(0, 12000),
          category: allNoteCategories.includes(quickCategory)
            ? quickCategory
            : 'Ideas',
          pinned: false,
          updatedAtMs: Date.now(),
        });
      }
      setQuickTitle('');
      setQuickAmount('');
      setQuickContent('');
      setQuickAddOpen(false);
    } finally {
      setSavingQuick(false);
    }
  };

  const quickPourWater = async () => {
    sfx.waterPour();
    const today = todayKey();
    const cur = waterLogs.find((w) => w.id === today)?.glasses ?? 0;
    await upsertWaterLog(today, cur + 1);
    notify('Poured a glass of water');
  };

  // Initial auth loading
  if (!authReady) {
    return (
      <div className="min-h-dvh bg-cream flex items-center justify-center safe-pt safe-pb">
        <div className="flex flex-col items-center gap-3 text-ink-muted">
          <Sprout className="w-8 h-8 text-[#789783] animate-float-slow" />
          <p className="font-editorial text-xl text-ink">Daybloom</p>
        </div>
      </div>
    );
  }

  // Cohesive illustrated welcome & Google sign-in gate
  if (!user) {
    return (
      <main className="min-h-dvh bg-transparent relative flex items-center justify-center p-4 sm:p-8 safe-pt safe-pb safe-pl safe-pr">
        <div className="max-w-4xl w-full space-y-6">
          <LandscapeBanner
            name="friend"
            dateLabel="Your peaceful daily journal, planner & wellness garden"
            doneCount={7}
            totalCount={10}
            streakDays={14}
            xpToday={85}
            scene="morning"
            weather="clear"
            onSceneChange={() => {}}
            onWeatherChange={() => {}}
          />
          <div className="daybloom-card p-8 sm:p-10 text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-soft-green text-[#5C7B67] mb-4">
              <Sprout className="w-6 h-6" />
            </div>
            <h2 className="font-editorial text-3xl text-ink mb-3 text-balance">
              Welcome to Daybloom
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed mb-7 max-w-lg mx-auto">
              Keep your daily habits, calendar, goals, sleep, breathing rituals, recipes, private finances, journal, and reading shelf in one calm, illustrated space that persists privately across every visit.
            </p>
            <button
              type="button"
              onClick={() => void signIn()}
              className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#789783] hover:bg-[#5C7B67] text-white px-7 py-3 text-sm font-medium transition-colors shadow-sm"
            >
              Continue with Google
            </button>
          </div>
        </div>
      </main>
    );
  }

  const initials = (account?.greetingName || user.displayName || 'D')
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="min-h-dvh flex bg-transparent text-ink relative">
      {/* Desktop Slim Persistent Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-dvh bg-card border-r border-line transition-all duration-200 shrink-0 z-30 no-print ${
          expanded ? 'w-56 px-3' : 'w-[68px] items-center px-2'
        } py-4`}
      >
        {/* Top Quick-Add Button */}
        <div className={`flex items-center ${expanded ? 'justify-between px-1' : 'flex-col gap-3'} mb-5 w-full`}>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            title="Quick add"
            aria-label="Quick add entry"
            className={`h-10 rounded-full bg-[#B67D62] hover:bg-[#9E6A52] text-white flex items-center justify-center gap-2 transition-colors shadow-sm shrink-0 ${
              expanded ? 'px-4 flex-1 mr-2 text-sm font-medium' : 'w-10'
            }`}
          >
            <Plus className="w-5 h-5" />
            {expanded && <span className="whitespace-nowrap">Quick add</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.microTick(expanded ? 0.92 : 1.06);
              setExpanded((v) => !v);
            }}
            title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink transition-colors shrink-0"
          >
            {expanded ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          ref={desktopNavRef}
          onScroll={handleDesktopNavScroll}
          className="flex-1 flex flex-col gap-1 w-full overflow-y-auto"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => {
                  captureNavScrollNow();
                  sfx.microTick();
                }}
                title={label}
                className={`group flex items-center gap-3 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  expanded ? 'px-3 py-2.5' : 'justify-center w-11 h-11 mx-auto'
                } ${
                  active
                    ? 'bg-sand text-ink font-medium shadow-xs'
                    : 'text-ink-muted hover:bg-sand/60 hover:text-ink'
                }`}
              >
                <Icon className={`w-[19px] h-[19px] shrink-0 ${active ? 'text-[#5C7B67] dark:text-[#A5C4AF]' : ''}`} />
                {expanded && <span className="text-sm truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Ambient Theme & Weather Switcher */}
        <div className={`mt-2 w-full ${expanded ? 'px-1' : 'flex justify-center'}`}>
          <AmbientPopoverButton variant="sidebar" expanded={expanded} />
        </div>

        {/* Bottom Profile & Logout */}
        <div className={`mt-2 pt-3 border-t border-line w-full flex ${expanded ? 'items-center justify-between px-1' : 'flex-col items-center gap-2'}`}>
          <Link
            href="/settings"
            title="Profile & settings"
            className="flex items-center gap-2.5 min-w-0"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-medium shrink-0"
              style={{ backgroundColor: account?.avatarColor || '#789783' }}
            >
              {initials}
            </div>
            {expanded && (
              <span className="text-sm font-medium text-ink truncate">
                {account?.greetingName || 'Profile'}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            title="Sign out"
            aria-label="Sign out"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Header (<= 15% height) with iOS safe-area top inset */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-4 safe-mobile-header bg-cream/95 backdrop-blur-sm border-b border-line no-print">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-sand"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="font-editorial text-xl text-ink whitespace-nowrap">
            Daybloom
          </Link>
          <div className="flex items-center gap-1.5">
            <AmbientPopoverButton variant="mobile" />
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick add"
              className="w-10 h-10 rounded-full bg-[#B67D62] text-white flex items-center justify-center"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 w-72 max-w-[82vw] bg-card h-full flex flex-col pr-5 safe-drawer shadow-2xl border-r border-line">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2.5">
                  <Sprout className="w-5 h-5 text-[#789783]" />
                  <span className="font-editorial text-2xl text-ink">Daybloom</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 flex flex-col gap-1 overflow-y-auto">
                {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                  const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => {
                        sfx.microTick();
                        setMobileOpen(false);
                      }}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                        active ? 'bg-sand text-ink font-medium' : 'text-ink-muted hover:bg-sand/60 hover:text-ink'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {label}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-4 pt-3 border-t border-line flex flex-col gap-1">
                <PWAInstallButton variant="compact" onAction={() => setMobileOpen(false)} />
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="flex items-center gap-3 px-3 py-2 text-sm text-ink-muted hover:text-ink"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1440px] mx-auto pt-5 sm:pt-7 safe-main">
          {!dataReady ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-56 rounded-[2rem] bg-sand" />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 h-80 rounded-[1.5rem] bg-sand" />
                <div className="h-80 rounded-[1.5rem] bg-sand" />
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Quick Add Modal */}
      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick add"
        description="Capture something for today without leaving your flow."
      >
        <div className="flex items-center gap-1 p-1 rounded-xl bg-sand mb-5 overflow-x-auto">
          {(['task', 'event', 'expense', 'note'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                sfx.microTick(1.04);
                setQuickTab(tab);
                setQuickCategory(
                  tab === 'expense' ? 'Food' : tab === 'note' ? 'Ideas' : 'Personal'
                );
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                quickTab === tab ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleQuickSubmit(e)} className="space-y-4">
          <div>
            <label className={labelClass}>
              {quickTab === 'expense' ? 'Description' : 'Title'}
            </label>
            <input
              type="text"
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                quickTab === 'task'
                  ? 'e.g. Call dentist'
                  : quickTab === 'event'
                  ? 'e.g. Tea with Emma'
                  : quickTab === 'expense'
                  ? 'e.g. Farmers market'
                  : 'e.g. Weekend ideas or list'
              }
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Category</label>
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className={inputClass}
              >
                {(quickTab === 'expense'
                  ? EXPENSE_CATEGORIES
                  : quickTab === 'note'
                  ? allNoteCategories
                  : EVENT_CATEGORIES
                ).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {quickTab === 'expense' && (
              <div>
                <label className={labelClass}>Amount ({account?.currency || 'USD'})</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="0.00"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            )}
            {quickTab === 'event' && (
              <div>
                <label className={labelClass}>Start hour (0–23)</label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={quickHour}
                  onChange={(e) => setQuickHour(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            )}
          </div>

          {quickTab === 'note' && (
            <div>
              <label className={labelClass}>Note (Markdown supported)</label>
              <textarea
                rows={4}
                value={quickContent}
                onChange={(e) => setQuickContent(e.target.value)}
                placeholder="Write a quick idea, list, or Markdown snippet..."
                className={inputClass}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => void quickPourWater()}
              className={secondaryBtnClass}
            >
              <Droplets className="w-4 h-4 text-[#628FB8]" />
              +1 water glass
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="px-4 py-2 text-sm text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button type="submit" disabled={savingQuick} className={primaryBtnClass}>
                {savingQuick ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

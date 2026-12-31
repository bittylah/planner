'use client';

import React, { useState } from 'react';
import { Sun, Moon, Download, Sprout, Trash2 } from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  ConfirmDialog,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { downloadJson } from '@/lib/format';
import { PWAInstallButton } from '@/components/pwa/pwa-install-button';
import { AmbientSettingsCard } from '@/components/ambient/ambient-switcher';
import { SoundSettingsCard } from '@/components/sound/sound-settings-card';
import {
  CURRENCIES,
  DASHBOARD_WIDGETS,
  type CurrencyCode,
  type DateFormatOption,
  type TimeFormatOption,
  type UserAccount,
  type WaterUnitOption,
} from '@/lib/types';

const AVATAR_SWATCHES = ['#789783', '#B67D62', '#6287A8', '#8B799E', '#B87A6D', '#886B54'];

function SettingsPreferencesForm({
  account,
  onSave,
  onThemeChange,
}: {
  account: UserAccount | null;
  onSave: (patch: Partial<Omit<UserAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onThemeChange: (theme: 'light' | 'dark') => Promise<void>;
}) {
  const { notify } = useDaybloom();
  const [displayName, setDisplayName] = useState(account?.displayName || '');
  const [greetingName, setGreetingName] = useState(account?.greetingName || '');
  const [bio, setBio] = useState(account?.bio || '');
  const [avatarColor, setAvatarColor] = useState(account?.avatarColor || '#789783');
  const [currency, setCurrency] = useState<CurrencyCode>(account?.currency || 'USD');
  const [timezone, setTimezone] = useState(account?.timezone || 'UTC');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(account?.dateFormat || 'MMM d, yyyy');
  const [timeFormat, setTimeFormat] = useState<TimeFormatOption>(account?.timeFormat || '12h');
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(account?.weekStartsOn ?? 1);
  const [waterUnit, setWaterUnit] = useState<WaterUnitOption>(account?.waterUnit || 'glasses');
  const [waterGoal, setWaterGoal] = useState(String(account?.waterGoal ?? 8));
  const [waterServingMl, setWaterServingMl] = useState(String(account?.waterServingMl ?? 250));
  const [readingGoal, setReadingGoal] = useState(String(account?.readingGoalYearly ?? 24));
  const [notificationsEnabled, setNotificationsEnabled] = useState(Boolean(account?.notificationsEnabled));
  const [hiddenWidgets, setHiddenWidgets] = useState<string[]>(account?.hiddenWidgets || []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      displayName: displayName.trim().slice(0, 100) || 'Daybloom Member',
      greetingName: greetingName.trim().slice(0, 60) || 'Friend',
      bio: bio.trim().slice(0, 400),
      avatarColor,
      currency,
      timezone: timezone.trim().slice(0, 80) || 'UTC',
      dateFormat,
      timeFormat,
      weekStartsOn,
      waterUnit,
      waterGoal: Math.max(1, Math.min(30, Number(waterGoal) || 8)),
      waterServingMl: Math.max(50, Math.min(1000, Number(waterServingMl) || 250)),
      readingGoalYearly: Math.max(1, Math.min(500, Number(readingGoal) || 24)),
      notificationsEnabled,
      hiddenWidgets,
    });
    notify('Preferences saved');
  };

  const toggleWidget = (id: string) => {
    setHiddenWidgets((prev) =>
      prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]
    );
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
      <section className="daybloom-card p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-ink">Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Full name</label>
            <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Dashboard greeting name</label>
            <input type="text" value={greetingName} onChange={(e) => setGreetingName(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Short bio (optional)</label>
          <input type="text" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A quiet intention for this season..." className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Avatar color</label>
          <div className="flex gap-2">
            {AVATAR_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAvatarColor(c)}
                className={`w-9 h-9 rounded-full border-2 ${avatarColor === c ? 'border-ink scale-105' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="daybloom-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Appearance</h2>
          <p className="text-sm text-ink-muted">Switch between warm parchment daylight and evening walnut mode.</p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-full bg-sand self-start">
          <button
            type="button"
            onClick={() => void onThemeChange('light')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              (account?.theme || 'light') === 'light' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted'
            }`}
          >
            <Sun className="w-3.5 h-3.5" /> Light
          </button>
          <button
            type="button"
            onClick={() => void onThemeChange('dark')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              account?.theme === 'dark' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted'
            }`}
          >
            <Moon className="w-3.5 h-3.5" /> Dark
          </button>
        </div>
      </section>

      <section className="daybloom-card p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-ink">Preferences & units</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className={inputClass}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.label} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Time format</label>
            <select value={timeFormat} onChange={(e) => setTimeFormat(e.target.value as TimeFormatOption)} className={inputClass}>
              <option value="12h">12-hour (2:30 pm)</option>
              <option value="24h">24-hour (14:30)</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Week starts on</label>
            <select value={weekStartsOn} onChange={(e) => setWeekStartsOn(Number(e.target.value) as 0 | 1)} className={inputClass}>
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Date format</label>
            <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as DateFormatOption)} className={inputClass}>
              <option value="MMM d, yyyy">Dec 26, 2026</option>
              <option value="dd/MM/yyyy">26/12/2026</option>
              <option value="MM/dd/yyyy">12/26/2026</option>
              <option value="yyyy-MM-dd">2026-12-26</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Water unit</label>
            <select value={waterUnit} onChange={(e) => setWaterUnit(e.target.value as WaterUnitOption)} className={inputClass}>
              <option value="glasses">Glasses</option>
              <option value="ml">Milliliters (ml)</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Daily water goal (glasses)</label>
            <input type="number" min="1" max="30" value={waterGoal} onChange={(e) => setWaterGoal(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Glass serving size (ml)</label>
            <input type="number" min="50" max="1000" value={waterServingMl} onChange={(e) => setWaterServingMl(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Yearly reading goal (books)</label>
            <input type="number" min="1" max="500" value={readingGoal} onChange={(e) => setReadingGoal(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Time zone</label>
            <input type="text" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass} />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(e) => setNotificationsEnabled(e.target.checked)}
            className="accent-[#789783] w-4 h-4"
          />
          Enable gentle in-app reminder highlights
        </label>
      </section>

      <section className="daybloom-card p-6 space-y-4">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Dashboard widgets</h2>
          <p className="text-sm text-ink-muted">Choose which cards appear on your home garden.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {DASHBOARD_WIDGETS.map((w) => {
            const visible = !hiddenWidgets.includes(w.id);
            return (
              <label
                key={w.id}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-line bg-cream/60 text-sm cursor-pointer hover:bg-sand/50"
              >
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={() => toggleWidget(w.id)}
                  className="accent-[#789783] w-4 h-4"
                />
                <span className="text-ink">{w.label}</span>
              </label>
            );
          })}
        </div>
      </section>

      <div className="flex justify-end">
        <button type="submit" className={primaryBtnClass}>
          Save preferences
        </button>
      </div>
    </form>
  );
}

export function SettingsView() {
  const {
    user,
    account,
    habits,
    habitLogs,
    waterLogs,
    moodLogs,
    tasks,
    events,
    goals,
    sleepLogs,
    lifeBalanceLogs,
    journalEntries,
    recipes,
    mealPlans,
    shoppingItems,
    transactions,
    budgets,
    savingsGoals,
    books,
    busy,
    updateAccount,
    seedDemoData,
    resetAllData,
    signOut,
    notify,
  } = useDaybloom();

  const [confirmClear, setConfirmClear] = useState(false);

  const handleExportAll = () => {
    downloadJson('daybloom-backup.json', {
      exportedAt: new Date().toISOString(),
      account,
      habits,
      habitLogs,
      waterLogs,
      moodLogs,
      tasks,
      events,
      goals,
      sleepLogs,
      lifeBalanceLogs,
      journalEntries,
      recipes,
      mealPlans,
      shoppingItems,
      transactions,
      budgets,
      savingsGoals,
      books,
    });
    notify('Backup downloaded');
  };

  return (
    <div className="space-y-6 pb-10 max-w-4xl">
      <header>
        <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">Settings</h1>
        <p className="text-sm text-ink-muted mt-1">
          Personalize your greeting, units, currency, theme, and dashboard layout.
        </p>
      </header>

      <SettingsPreferencesForm
        key={account?.ownerId || 'loading'}
        account={account}
        onSave={updateAccount}
        onThemeChange={(theme) => updateAccount({ theme })}
      />

      <AmbientSettingsCard />

      <SoundSettingsCard />

      <PWAInstallButton variant="card" />

      <section className="daybloom-card p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-ink">Data & account</h2>
        <p className="text-sm text-ink-muted">
          Signed in as <span className="font-medium text-ink">{user?.email}</span>
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleExportAll} className={secondaryBtnClass}>
            <Download className="w-4 h-4" />
            Export all data (JSON)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void seedDemoData()}
            className={secondaryBtnClass}
          >
            <Sprout className="w-4 h-4 text-[#5C7B67]" />
            Load starter sample data
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#F8E7E4] dark:bg-[#422B27] text-[#9A473B] dark:text-[#F0BEB6] px-4 py-2 text-sm font-medium hover:opacity-90"
          >
            <Trash2 className="w-4 h-4" />
            Clear all data
          </button>
          <button type="button" onClick={() => void signOut()} className={secondaryBtnClass}>
            Sign out
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all Daybloom records?"
        message="This permanently removes your habits, events, tasks, goals, journal entries, recipes, finances, and library books."
        confirmLabel="Clear everything"
        destructive
        onConfirm={async () => {
          await resetAllData();
        }}
      />
    </div>
  );
}

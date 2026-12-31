'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { SavingsJarCard } from '@/components/finance/savings-jar-card';
import { deriveGoalStatus, roundMoney } from '@/lib/finance-utils';
import { formatMoney, todayKey } from '@/lib/format';
import {
  FINANCE_ACCOUNT_COLORS,
  type CurrencyCode,
  type FinanceAccount,
  type SavingsGoal,
  type SavingsGoalStatus,
  type Transaction,
} from '@/lib/types';

function GoalFormInner({
  initial,
  currency,
  onSave,
  onCancel,
}: {
  initial: SavingsGoal | null;
  currency: CurrencyCode;
  onSave: (
    payload: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [targetAmount, setTargetAmount] = useState(initial ? String(initial.targetAmount) : '');
  const [currentAmount, setCurrentAmount] = useState(initial ? String(initial.currentAmount) : '0');
  const [defaultAddAmount, setDefaultAddAmount] = useState(
    initial?.defaultAddAmount !== undefined ? String(initial.defaultAddAmount) : '50'
  );
  const [deadline, setDeadline] = useState(initial?.deadline || '');
  const [color, setColor] = useState(initial?.color || FINANCE_ACCOUNT_COLORS[0]);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(1, roundMoney(Number(targetAmount) || 0));
    const current = Math.max(0, roundMoney(Number(currentAmount) || 0));
    const quickAdd = Math.max(0, roundMoney(Number(defaultAddAmount) || 0));
    if (!name.trim()) return;

    // Match CoinTrack status transitions:
    // - If current >= target and previously 'saving' -> 'ready'
    // - If current < target -> 'saving' (even if previously 'achieved')
    let nextStatus: SavingsGoalStatus = initial?.status || 'saving';
    if (current >= target) {
      nextStatus = nextStatus === 'achieved' ? 'achieved' : 'ready';
    } else {
      nextStatus = 'saving';
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim().slice(0, 140),
          targetAmount: target,
          currentAmount: current,
          defaultAddAmount: quickAdd,
          status: nextStatus,
          createdDate: initial?.createdDate || todayKey(),
          deadline: deadline || '',
          color,
          notes: notes.trim().slice(0, 400),
        },
        initial?.id
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div>
        <label className={labelClass}>Goal title</label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Emergency fund, New camera, Travel"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Target ({currency})</label>
          <input
            type="number"
            step="0.01"
            min="1"
            required
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Saved so far ({currency})</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={currentAmount}
            onChange={(e) => setCurrentAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Quick-add amount ({currency})</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={defaultAddAmount}
            onChange={(e) => setDefaultAddAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Target date (optional)</label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Color</label>
        <div className="flex flex-wrap gap-2">
          {FINANCE_ACCOUNT_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setColor(hex)}
              aria-label={`Select color ${hex}`}
              className={`w-7 h-7 rounded-full transition-transform ${
                color === hex ? 'scale-110 ring-2 ring-offset-2 ring-ink/40 ring-offset-card' : 'hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional details or plan"
          className={inputClass}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-full text-sm text-ink-muted hover:bg-sand transition-colors"
        >
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryBtnClass}>
          {saving ? 'Saving...' : initial ? 'Save goal' : 'Create goal'}
        </button>
      </div>
    </form>
  );
}

function ContributeFormInner({
  goal,
  accounts,
  currency,
  onAdjust,
  onCancel,
}: {
  goal: SavingsGoal;
  accounts: FinanceAccount[];
  currency: CurrencyCode;
  onAdjust: (delta: number, recordExpense: boolean, accountId: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState(
    String(goal.defaultAddAmount && goal.defaultAddAmount > 0 ? goal.defaultAddAmount : 50)
  );
  const [recordExpense, setRecordExpense] = useState(false);
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const numericAmt = Math.max(0, roundMoney(Number(amount) || 0));
  const delta = mode === 'deposit' ? numericAmt : -Math.min(goal.currentAmount, numericAmt);
  const previewTotal = roundMoney(Math.max(0, goal.currentAmount + delta));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmt <= 0 || delta === 0) return;
    setSaving(true);
    try {
      await onAdjust(delta, mode === 'deposit' && recordExpense, accountId);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-sand/80 border border-line">
        <button
          type="button"
          onClick={() => setMode('deposit')}
          className={`py-1.5 rounded-xl text-xs font-medium transition-colors ${
            mode === 'deposit' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          Deposit
        </button>
        <button
          type="button"
          disabled={goal.currentAmount <= 0}
          onClick={() => setMode('withdraw')}
          className={`py-1.5 rounded-xl text-xs font-medium transition-colors disabled:opacity-40 ${
            mode === 'withdraw' ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          Withdraw
        </button>
      </div>

      <div>
        <label className={labelClass}>
          {mode === 'deposit' ? `Deposit amount (${currency})` : `Withdraw amount (${currency})`}
        </label>
        <input
          type="number"
          step="0.01"
          min="0.01"
          max={mode === 'withdraw' ? Math.max(0.01, goal.currentAmount) : undefined}
          required
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={`${inputClass} tabular-nums`}
        />
        <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
          New balance: {formatMoney(previewTotal, currency)} of {formatMoney(goal.targetAmount, currency)}
        </p>
      </div>

      {mode === 'deposit' && (
        <>
          <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer rounded-xl bg-cream/70 border border-line p-3">
            <input
              type="checkbox"
              checked={recordExpense}
              onChange={(e) => setRecordExpense(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>
              Also record as a <strong>Savings</strong> expense transaction to keep wallet balances in sync.
            </span>
          </label>

          {recordExpense && accounts.length > 0 && (
            <div>
              <label className={labelClass}>Deduct from account</label>
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                <option value="">Unassigned</option>
              </select>
            </div>
          )}
        </>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-full text-sm text-ink-muted hover:bg-sand transition-colors"
        >
          Cancel
        </button>
        <button type="submit" disabled={saving || delta === 0} className={primaryBtnClass}>
          {saving ? 'Saving...' : mode === 'deposit' ? 'Add deposit' : 'Withdraw'}
        </button>
      </div>
    </form>
  );
}

export function FinanceGoals({
  currency,
  accounts,
  goals,
  onSaveGoal,
  onDeleteGoal,
  onSaveTransaction,
}: {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  goals: SavingsGoal[];
  onSaveGoal: (
    payload: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
  onSaveTransaction: (
    payload: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | SavingsGoalStatus>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'progress-desc' | 'target-desc' | 'name-asc'>('newest');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [contributing, setContributing] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null);

  const enriched = useMemo(
    () =>
      goals.map((g) => ({
        goal: g,
        derivedStatus: deriveGoalStatus(g),
        pct: Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100)),
        year: (g.createdDate || g.deadline || '').slice(0, 4),
      })),
    [goals]
  );

  const availableYears = useMemo(() => {
    const s = new Set<string>();
    for (const item of enriched) {
      if (item.year && /^\d{4}$/.test(item.year)) s.add(item.year);
    }
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [enriched]);

  const counts = useMemo(() => {
    let saving = 0;
    let ready = 0;
    let achieved = 0;
    for (const item of enriched) {
      if (item.derivedStatus === 'achieved') achieved++;
      else if (item.derivedStatus === 'ready') ready++;
      else saving++;
    }
    return { all: enriched.length, saving, ready, achieved };
  }, [enriched]);

  const totals = useMemo(() => {
    const saved = roundMoney(goals.reduce((s, g) => s + g.currentAmount, 0));
    const target = roundMoney(goals.reduce((s, g) => s + g.targetAmount, 0));
    const overallPct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { saved, target, overallPct };
  }, [goals]);

  const filtered = useMemo(() => {
    let list = enriched;
    if (statusFilter !== 'all') {
      list = list.filter((i) => i.derivedStatus === statusFilter);
    }
    if (yearFilter !== 'all') {
      list = list.filter((i) => i.year === yearFilter);
    }
    return list.slice().sort((a, b) => {
      switch (sortBy) {
        case 'progress-desc':
          return b.pct - a.pct;
        case 'target-desc':
          return b.goal.targetAmount - a.goal.targetAmount;
        case 'name-asc':
          return a.goal.name.localeCompare(b.goal.name);
        case 'newest':
        default:
          return (b.goal.createdDate || '').localeCompare(a.goal.createdDate || '');
      }
    });
  }, [enriched, statusFilter, yearFilter, sortBy]);

  const chartData = useMemo(
    () =>
      goals.slice(0, 8).map((g) => ({
        name: g.name.length > 14 ? `${g.name.slice(0, 14)}…` : g.name,
        saved: roundMoney(g.currentAmount),
        remaining: roundMoney(Math.max(0, g.targetAmount - g.currentAmount)),
      })),
    [goals]
  );

  const handleQuickAdd = async (g: SavingsGoal, amount: number, recordExpense: boolean, accountId: string) => {
    const nextCurrent = roundMoney(Math.max(0, g.currentAmount + amount));
    const nextStatus: SavingsGoalStatus =
      nextCurrent >= g.targetAmount ? (g.status === 'achieved' ? 'achieved' : 'ready') : 'saving';

    await onSaveGoal(
      {
        name: g.name,
        targetAmount: g.targetAmount,
        currentAmount: nextCurrent,
        defaultAddAmount: g.defaultAddAmount,
        status: nextStatus,
        createdDate: g.createdDate || todayKey(),
        deadline: g.deadline || '',
        color: g.color,
        notes: g.notes || '',
      },
      g.id
    );

    if (recordExpense && amount > 0) {
      await onSaveTransaction({
        description: `Goal Contribution: ${g.name}`,
        amount,
        type: 'expense',
        category: 'Savings',
        date: todayKey(),
        paymentMethod: 'Bank transfer',
        accountId: accountId || '',
        transferToAccountId: '',
        notes: 'Automatic savings goal contribution',
      });
    }
  };

  const handleMarkAchieved = async (g: SavingsGoal) => {
    await onSaveGoal(
      {
        name: g.name,
        targetAmount: g.targetAmount,
        currentAmount: Math.max(g.currentAmount, g.targetAmount),
        defaultAddAmount: g.defaultAddAmount,
        status: 'achieved',
        createdDate: g.createdDate || todayKey(),
        deadline: g.deadline || '',
        color: g.color,
        notes: g.notes || '',
      },
      g.id
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Saving goals</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Track milestones with quick contributions, ready-to-achieve alerts, and achieved archives.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className={primaryBtnClass}
        >
          <Plus className="w-4 h-4" />
          New goal
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Total saved</p>
          <p className="font-editorial text-2xl text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums mt-1 truncate">
            {formatMoney(totals.saved, currency)}
          </p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Total target</p>
          <p className="font-editorial text-2xl text-ink tabular-nums mt-1 truncate">
            {formatMoney(totals.target, currency)}
          </p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Overall progress</p>
          <p className="font-editorial text-2xl text-ink tabular-nums mt-1">{totals.overallPct}%</p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Ready / Achieved</p>
          <p className="font-editorial text-2xl text-ink tabular-nums mt-1">
            {counts.ready} / {counts.achieved}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-sand/80 border border-line">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'saving', label: `Saving (${counts.saving})` },
              { id: 'ready', label: `Ready (${counts.ready})` },
              { id: 'achieved', label: `Achieved (${counts.achieved})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === f.id ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableYears.length > 0 && (
            <select
              aria-label="Filter by year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-xl bg-card border border-line px-3 py-1.5 text-xs text-ink"
            >
              <option value="all">All years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Sort goals"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl bg-card border border-line px-3 py-1.5 text-xs text-ink"
          >
            <option value="newest">Newest first</option>
            <option value="progress-desc">Highest progress</option>
            <option value="target-desc">Largest target</option>
            <option value="name-asc">Name A–Z</option>
          </select>
        </div>
      </div>

      {/* Goal Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title={goals.length === 0 ? 'No saving goals yet' : 'No goals match this filter'}
          description={
            goals.length === 0
              ? 'Create a savings goal to track progress, quick-add deposits, and celebrate achieved milestones.'
              : 'Switch status or year filters to view other goals.'
          }
          actionLabel={goals.length === 0 ? 'Create saving goal' : undefined}
          onAction={
            goals.length === 0
              ? () => {
                  setEditing(null);
                  setModalOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(({ goal, derivedStatus, pct }) => (
            <SavingsJarCard
              key={goal.id}
              goal={goal}
              derivedStatus={derivedStatus}
              pct={pct}
              currency={currency}
              onQuickAdjust={(delta) => handleQuickAdd(goal, delta, false, '')}
              onOpenContribute={() => setContributing(goal)}
              onMarkAchieved={() => handleMarkAchieved(goal)}
              onEdit={() => {
                setEditing(goal);
                setModalOpen(true);
              }}
              onDelete={() => setDeleting(goal)}
            />
          ))}
        </div>
      )}

      {/* Savings Progress Chart */}
      {chartData.length > 0 && (
        <section className="daybloom-card p-6">
          <h3 className="font-editorial text-xl text-ink mb-4">Savings progress overview</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => formatMoney(Number(v ?? 0), currency)}
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="saved" name="Saved" stackId="a" fill="#789783" radius={[0, 0, 4, 4]} />
                <Bar dataKey="remaining" name="Remaining" stackId="a" fill="#E6E0D3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit saving goal' : 'New saving goal'}
        maxWidth="max-w-md"
      >
        <GoalFormInner
          key={editing?.id || (modalOpen ? 'new' : 'closed')}
          initial={editing}
          currency={currency}
          onSave={async (payload, id) => {
            await onSaveGoal(payload, id);
            setModalOpen(false);
          }}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <Modal
        open={Boolean(contributing)}
        onClose={() => setContributing(null)}
        title={contributing ? `Adjust ${contributing.name}` : 'Adjust balance'}
        maxWidth="max-w-sm"
      >
        {contributing && (
          <ContributeFormInner
            key={contributing.id}
            goal={contributing}
            accounts={accounts}
            currency={currency}
            onAdjust={async (delta, recordExpense, accountId) => {
              await handleQuickAdd(contributing, delta, recordExpense, accountId);
              setContributing(null);
            }}
            onCancel={() => setContributing(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete saving goal?"
        message={`Remove "${deleting?.name}" from your saving goals?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await onDeleteGoal(deleting.id);
        }}
      />
    </div>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  ProgressRing,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { calculateBudgetProgress, roundMoney } from '@/lib/finance-utils';
import { formatMoney, monthKey } from '@/lib/format';
import {
  EXPENSE_CATEGORIES,
  type Budget,
  type CurrencyCode,
  type Transaction,
} from '@/lib/types';

function BudgetFormInner({
  initial,
  selectedMonth,
  currency,
  onSave,
  onCancel,
}: {
  initial: Budget | null;
  selectedMonth: string;
  currency: CurrencyCode;
  onSave: (payload: Omit<Budget, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState(initial?.category || 'Food');
  const [limitAmount, setLimitAmount] = useState(initial ? String(initial.limitAmount) : '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = roundMoney(Number(limitAmount) || 0);
    if (limit <= 0) return;
    setSaving(true);
    try {
      await onSave(
        {
          month: initial?.month || selectedMonth,
          category,
          limitAmount: limit,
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
        <label className={labelClass}>Expense category</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          disabled={Boolean(initial)}
          className={inputClass}
        >
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelClass}>Monthly limit ({currency})</label>
        <input
          type="number"
          step="0.01"
          min="1"
          required
          autoFocus
          value={limitAmount}
          onChange={(e) => setLimitAmount(e.target.value)}
          placeholder="e.g. 400"
          className={`${inputClass} tabular-nums`}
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
          {saving ? 'Saving...' : initial ? 'Update limit' : 'Set budget'}
        </button>
      </div>
    </form>
  );
}

export function FinanceBudgets({
  currency,
  budgets,
  transactions,
  onSaveBudget,
  onDeleteBudget,
}: {
  currency: CurrencyCode;
  budgets: Budget[];
  transactions: Transaction[];
  onSaveBudget: (
    payload: Omit<Budget, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
}) {
  const [selectedMonth, setSelectedMonth] = useState(monthKey());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);

  const summary = useMemo(
    () => calculateBudgetProgress(budgets, transactions, selectedMonth),
    [budgets, transactions, selectedMonth]
  );

  const mostExpenses = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense' || !t.date.startsWith(selectedMonth)) continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount: roundMoney(amount) }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, selectedMonth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Monthly budgets</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Track category spending limits automatically against recorded expenses for {selectedMonth}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select budget month"
            className="rounded-full bg-card border border-line px-4 py-2 text-xs font-medium text-ink tabular-nums"
          />
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            Add budget
          </button>
        </div>
      </div>

      {/* Overall Monthly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 daybloom-card p-6 flex flex-col sm:flex-row items-center gap-6">
          <ProgressRing
            value={Math.min(100, summary.pct)}
            size={128}
            stroke={12}
            color={
              summary.status === 'over'
                ? '#B25C4F'
                : summary.status === 'warning'
                ? '#C98C52'
                : '#789783'
            }
            label={`${summary.pct}%`}
          />
          <div className="flex-1 text-center sm:text-left space-y-2 w-full">
            <p className="text-xs text-ink-muted uppercase tracking-wider">Overall {selectedMonth} budget</p>
            <p className="font-editorial text-3xl text-ink tabular-nums">
              {formatMoney(summary.totalSpent, currency)}{' '}
              <span className="text-sm font-sans text-ink-muted">
                of {formatMoney(summary.totalLimit, currency)}
              </span>
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-cream/70 border border-line p-3">
                <p className="text-[11px] text-ink-muted">Remaining</p>
                <p
                  className={`font-editorial text-xl tabular-nums ${
                    summary.remaining < 0 ? 'text-[#B25C4F]' : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                  }`}
                >
                  {summary.remaining < 0 ? '-' : ''}
                  {formatMoney(Math.abs(summary.remaining), currency)}
                </p>
              </div>
              <div className="rounded-xl bg-cream/70 border border-line p-3">
                <p className="text-[11px] text-ink-muted">Status</p>
                <p className="text-sm font-medium text-ink mt-1 capitalize inline-flex items-center gap-1.5">
                  {summary.totalLimit === 0 ? (
                    'No limits set'
                  ) : summary.status === 'over' ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#B25C4F]" /> Over budget
                    </>
                  ) : summary.status === 'warning' ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#C98C52]" /> Near limit
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#5C7B67]" /> On track
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 daybloom-card p-6">
          <h3 className="font-editorial text-xl text-ink mb-3">Most expenses ({selectedMonth})</h3>
          {mostExpenses.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              No expenses recorded in {selectedMonth}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {mostExpenses.slice(0, 5).map((item) => (
                <div key={item.category} className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{item.category}</span>
                  <span className="font-medium text-ink tabular-nums">
                    {formatMoney(item.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Category Budget Cards */}
      {summary.rows.length === 0 ? (
        <EmptyState
          title={`No budgets set for ${selectedMonth}`}
          description="Choose an expense category and set a monthly spending cap to track remaining allowance automatically."
          actionLabel="Add budget"
          onAction={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {summary.rows.map((r) => (
            <div key={r.budget.id} className="daybloom-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-editorial text-xl text-ink">{r.budget.category}</h3>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium mt-0.5 ${
                      r.status === 'over'
                        ? 'text-[#B25C4F]'
                        : r.status === 'warning'
                        ? 'text-[#B67A3D]'
                        : 'text-[#4D7758] dark:text-[#98C2A2]'
                    }`}
                  >
                    {r.status === 'over'
                      ? 'Over budget'
                      : r.status === 'warning'
                      ? 'Near limit'
                      : 'On track'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(r.budget);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit ${r.budget.category} budget`}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(r.budget)}
                    aria-label={`Delete ${r.budget.category} budget`}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between text-sm tabular-nums">
                <span className="font-medium text-ink">{formatMoney(r.spent, currency)}</span>
                <span className="text-xs text-ink-muted">
                  / {formatMoney(r.budget.limitAmount, currency)} ({r.pct}%)
                </span>
              </div>

              <div className="h-2.5 rounded-full bg-sand overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, r.pct)}%`,
                    backgroundColor:
                      r.status === 'over' ? '#B25C4F' : r.status === 'warning' ? '#C98C52' : '#789783',
                  }}
                />
              </div>

              <p className="text-[11px] text-ink-muted tabular-nums">
                {r.remaining >= 0
                  ? `${formatMoney(r.remaining, currency)} remaining`
                  : `${formatMoney(Math.abs(r.remaining), currency)} over limit`}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.category} budget` : `New budget (${selectedMonth})`}
        maxWidth="max-w-sm"
      >
        <BudgetFormInner
          key={editing?.id || (modalOpen ? `new-${selectedMonth}` : 'closed')}
          initial={editing}
          selectedMonth={selectedMonth}
          currency={currency}
          onSave={async (payload, id) => {
            await onSaveBudget(payload, id);
            setModalOpen(false);
          }}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete category budget?"
        message={`Remove the ${deleting?.category} limit for ${deleting?.month}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await onDeleteBudget(deleting.id);
        }}
      />
    </div>
  );
}

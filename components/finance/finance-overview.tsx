'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Edit3,
  PiggyBank,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ProgressRing, primaryBtnClass, secondaryBtnClass } from '@/components/ui/primitives';
import {
  calculateAccountBalances,
  calculateBudgetProgress,
  computeMonthlySummary,
  deriveGoalStatus,
  filterTransactionsByDateRange,
  getAccountDisplayName,
  type DateRangePreset,
} from '@/lib/finance-utils';
import { formatMoney, monthKey, todayKey } from '@/lib/format';
import type {
  Budget,
  CurrencyCode,
  FinanceAccount,
  SavingsGoal,
  Transaction,
  TransactionType,
} from '@/lib/types';
import { FinanceDateFilter } from './finance-date-filter';

export function FinanceOverview({
  currency,
  accounts,
  transactions,
  budgets,
  savingsGoals,
  onOpenNewTx,
  onEditTx,
  onNavigateTab,
  onOpenNewAccount,
}: {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  onOpenNewTx: (type?: TransactionType) => void;
  onEditTx: (tx: Transaction) => void;
  onNavigateTab: (tab: 'overview' | 'wallet' | 'transactions' | 'goals' | 'budgets' | 'analytics' | 'etsy') => void;
  onOpenNewAccount: () => void;
}) {
  const [datePreset, setDatePreset] = useState<DateRangePreset>('thisMonth');
  const [customStart, setCustomStart] = useState(todayKey());
  const [customEnd, setCustomEnd] = useState(todayKey());

  const currentMonth = monthKey();

  const allTimeBalances = useMemo(
    () => calculateAccountBalances(accounts, transactions),
    [accounts, transactions]
  );

  const periodTxs = useMemo(
    () => filterTransactionsByDateRange(transactions, datePreset, customStart, customEnd),
    [transactions, datePreset, customStart, customEnd]
  );

  const periodBalances = useMemo(
    () => calculateAccountBalances(accounts, periodTxs),
    [accounts, periodTxs]
  );

  const totalSavings = useMemo(
    () => savingsGoals.reduce((s, g) => s + (Number(g.currentAmount) || 0), 0),
    [savingsGoals]
  );

  const activeGoals = useMemo(
    () => savingsGoals.filter((g) => deriveGoalStatus(g) !== 'achieved'),
    [savingsGoals]
  );

  const budgetSummary = useMemo(
    () => calculateBudgetProgress(budgets, transactions, currentMonth),
    [budgets, transactions, currentMonth]
  );

  const activityTrend = useMemo(
    () => computeMonthlySummary(transactions).slice(-6),
    [transactions]
  );

  const recentTxs = useMemo(
    () =>
      periodTxs
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [periodTxs]
  );

  return (
    <div className="space-y-6">
      {/* Date Filter & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <FinanceDateFilter
          preset={datePreset}
          onPresetChange={setDatePreset}
          customStart={customStart}
          customEnd={customEnd}
          onCustomStartChange={setCustomStart}
          onCustomEndChange={setCustomEnd}
          presets={['thisMonth', 'thisYear', 'allTime', 'custom']}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onOpenNewTx('transfer')} className={secondaryBtnClass}>
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer
          </button>
          <button type="button" onClick={() => onOpenNewTx('expense')} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Record transaction
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-[#6287A8]" />
            Combined balance
          </p>
          <p className="font-editorial text-2xl sm:text-[1.85rem] text-ink tabular-nums mt-1.5 truncate">
            {formatMoney(allTimeBalances.combined.balance, currency)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} · All time
          </p>
        </div>

        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#5C7B67]" />
            Total income
          </p>
          <p className="font-editorial text-2xl sm:text-[1.85rem] text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums mt-1.5 truncate">
            {formatMoney(periodBalances.combined.income, currency)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1">Filtered period</p>
        </div>

        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#B25C4F]" />
            Total expenses
          </p>
          <p className="font-editorial text-2xl sm:text-[1.85rem] text-[#9A4B3E] dark:text-[#E5A79D] tabular-nums mt-1.5 truncate">
            {formatMoney(periodBalances.combined.expense, currency)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
            Net {formatMoney(periodBalances.combined.net, currency)}
          </p>
        </div>

        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <PiggyBank className="w-3.5 h-3.5 text-[#9587B8]" />
            Total savings
          </p>
          <p className="font-editorial text-2xl sm:text-[1.85rem] text-ink tabular-nums mt-1.5 truncate">
            {formatMoney(totalSavings, currency)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
            {activeGoals.length} active {activeGoals.length === 1 ? 'goal' : 'goals'}
          </p>
        </div>
      </div>

      {/* Individual Accounts Strip */}
      <section className="daybloom-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-editorial text-xl sm:text-2xl text-ink">Wallet accounts</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewAccount}
              className="text-xs font-medium text-[#5C7B67] hover:underline"
            >
              + Add account
            </button>
            <span className="text-line">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('wallet')}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Manage wallet
            </button>
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl bg-sand/50 border border-dashed border-line p-6 text-center">
            <p className="text-sm text-ink font-medium">No wallet accounts yet</p>
            <p className="text-xs text-ink-muted mt-1 mb-4">
              Start fresh by creating accounts like Sofyan, Bitty, or any custom wallet.
            </p>
            <button type="button" onClick={() => onNavigateTab('wallet')} className={secondaryBtnClass}>
              Set up accounts
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allTimeBalances.list.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onNavigateTab('wallet')}
                className="text-left rounded-2xl bg-cream/75 border border-line p-4 hover:border-ink/25 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-ink truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: acc.color }} />
                    {acc.name}
                  </span>
                  <span className="text-[11px] text-ink-muted tabular-nums">{acc.txCount} tx</span>
                </div>
                <p className="font-editorial text-2xl text-ink tabular-nums mt-2 truncate">
                  {formatMoney(acc.balance, currency)}
                </p>
                <div className="flex items-center gap-3 text-[11px] text-ink-muted mt-1.5 tabular-nums">
                  <span className="text-[#4D7758] dark:text-[#98C2A2]">+{formatMoney(acc.income, currency)}</span>
                  <span className="text-[#9A4B3E] dark:text-[#E5A79D]">-{formatMoney(acc.expense, currency)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Activity Chart & Monthly Budget Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 daybloom-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-editorial text-2xl text-ink">Financial activity</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Open analytics
            </button>
          </div>
          {activityTrend.length === 0 ? (
            <p className="text-sm text-ink-muted py-12 text-center">
              Record income and expenses to see your monthly cash flow.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityTrend}>
                  <defs>
                    <linearGradient id="finIncGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#789783" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#789783" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="finExpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B87A6D" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#B87A6D" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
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
                  <Area type="monotone" dataKey="income" name="Income" stroke="#789783" strokeWidth={2} fill="url(#finIncGrad)" />
                  <Area type="monotone" dataKey="expense" name="Expenses" stroke="#B87A6D" strokeWidth={2} fill="url(#finExpGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 daybloom-card p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-editorial text-2xl text-ink">Monthly budget</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('budgets')}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Manage
            </button>
          </div>
          {budgetSummary.rows.length === 0 ? (
            <p className="text-sm text-ink-muted my-auto py-8 text-center">
              No category budgets set for {currentMonth} yet.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-2xl bg-cream/70 border border-line p-4">
                <ProgressRing
                  value={Math.min(100, budgetSummary.pct)}
                  size={68}
                  stroke={7}
                  color={
                    budgetSummary.status === 'over'
                      ? '#B25C4F'
                      : budgetSummary.status === 'warning'
                      ? '#C98C52'
                      : '#789783'
                  }
                  label={`${budgetSummary.pct}%`}
                />
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">{currentMonth} overview</p>
                  <p className="font-editorial text-xl text-ink tabular-nums truncate">
                    {formatMoney(budgetSummary.totalSpent, currency)}{' '}
                    <span className="text-xs font-sans text-ink-muted">
                      / {formatMoney(budgetSummary.totalLimit, currency)}
                    </span>
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                    {budgetSummary.remaining >= 0
                      ? `${formatMoney(budgetSummary.remaining, currency)} remaining`
                      : `${formatMoney(Math.abs(budgetSummary.remaining), currency)} over budget`}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {budgetSummary.rows.slice(0, 4).map((r) => (
                  <div key={r.budget.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink">{r.budget.category}</span>
                      <span className="text-ink-muted tabular-nums">
                        {formatMoney(r.spent, currency)} / {formatMoney(r.budget.limitAmount, currency)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-sand overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, r.pct)}%`,
                          backgroundColor:
                            r.status === 'over' ? '#B25C4F' : r.status === 'warning' ? '#C98C52' : '#789783',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions & Active Saving Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 daybloom-card overflow-hidden">
          <div className="p-6 pb-4 flex items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl text-ink">Recent transactions</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('transactions')}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              View all
            </button>
          </div>
          {recentTxs.length === 0 ? (
            <div className="p-6 pt-0">
              <EmptyState
                title="No transactions in this range"
                description="Add an income, expense, or transfer entry to start tracking your money."
                actionLabel="Record transaction"
                onAction={() => onOpenNewTx('expense')}
              />
            </div>
          ) : (
            <div className="divide-y divide-line border-t border-line">
              {recentTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-sand/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{tx.description}</p>
                    <p className="text-xs text-ink-muted truncate mt-0.5 tabular-nums">
                      {tx.date} ·{' '}
                      {tx.type === 'transfer'
                        ? `${getAccountDisplayName(tx.accountId, accounts)} → ${getAccountDisplayName(
                            tx.transferToAccountId,
                            accounts
                          )}`
                        : `${tx.category} · ${getAccountDisplayName(tx.accountId, accounts)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-medium tabular-nums ${
                        tx.type === 'income'
                          ? 'text-[#3F6B4B] dark:text-[#98C2A2]'
                          : tx.type === 'transfer'
                          ? 'text-[#4D6D8C] dark:text-[#9AC0E0]'
                          : 'text-ink'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTx(tx)}
                      aria-label={`Edit ${tx.description}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 daybloom-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-editorial text-2xl text-ink">Active saving goals</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              View goals
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <p className="text-sm text-ink-muted py-10 text-center">
              No active saving goals yet. Create a milestone in the Goals tab.
            </p>
          ) : (
            <div className="space-y-4">
              {activeGoals.slice(0, 4).map((g) => {
                const status = deriveGoalStatus(g);
                const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
                return (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-ink truncate">{g.name}</span>
                      <span className="text-xs text-ink-muted tabular-nums shrink-0">
                        {status === 'ready' ? 'Ready' : `${pct}%`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-sand overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: status === 'ready' ? '#5C7B67' : g.color || '#789783',
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {formatMoney(g.currentAmount, currency)} of {formatMoney(g.targetAmount, currency)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

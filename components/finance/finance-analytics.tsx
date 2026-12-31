'use client';

import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/ui/primitives';
import {
  calculateAccountBalances,
  computeMonthlySummary,
  computeRunningBalanceHistory,
  computeSourceBreakdown,
  filterTransactionsByDateRange,
  filterTransactionsForAccount,
  getAccountDisplayName,
  roundMoney,
  type DateRangePreset,
} from '@/lib/finance-utils';
import { formatMoney, todayKey } from '@/lib/format';
import type {
  CurrencyCode,
  FinanceAccount,
  SavingsGoal,
  Transaction,
} from '@/lib/types';
import { FinanceDateFilter } from './finance-date-filter';

const PIE_COLORS = [
  '#789783',
  '#B87A6D',
  '#6287A8',
  '#9587B8',
  '#C2945B',
  '#5A8C84',
  '#A4717A',
  '#8C7B61',
];

export function FinanceAnalytics({
  currency,
  accounts,
  transactions,
  savingsGoals,
}: {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
}) {
  const [accountFilter, setAccountFilter] = useState('all');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('allTime');
  const [customStart, setCustomStart] = useState(todayKey());
  const [customEnd, setCustomEnd] = useState(todayKey());
  const [drillMode, setDrillMode] = useState<'income' | 'expense'>('expense');
  const [selectedSource, setSelectedSource] = useState<string | null>(null);

  const periodTxs = useMemo(
    () => filterTransactionsByDateRange(transactions, datePreset, customStart, customEnd),
    [transactions, datePreset, customStart, customEnd]
  );

  const scopedTxs = useMemo(
    () => filterTransactionsForAccount(periodTxs, accountFilter),
    [periodTxs, accountFilter]
  );

  const balanceFlow = useMemo(
    () => computeRunningBalanceHistory(periodTxs, accountFilter),
    [periodTxs, accountFilter]
  );

  const monthlySummaries = useMemo(
    () => computeMonthlySummary(scopedTxs.filter((t) => t.type !== 'transfer')),
    [scopedTxs]
  );

  const accountComparisons = useMemo(
    () => calculateAccountBalances(accounts, periodTxs).list,
    [accounts, periodTxs]
  );

  const expensesByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of scopedTxs) {
      if (t.type !== 'expense') continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: roundMoney(value) }))
      .sort((a, b) => b.value - a.value);
  }, [scopedTxs]);

  const spendingTrends = useMemo(() => {
    const map = new Map<string, { date: string; expense: number; income: number }>();
    for (const t of scopedTxs) {
      if (t.type === 'transfer') continue;
      const cur = map.get(t.date) || { date: t.date, expense: 0, income: 0 };
      if (t.type === 'expense') cur.expense += t.amount;
      else cur.income += t.amount;
      map.set(t.date, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        date: r.date.slice(5),
        expense: roundMoney(r.expense),
        income: roundMoney(r.income),
      }));
  }, [scopedTxs]);

  const sourceBreakdown = useMemo(
    () => computeSourceBreakdown(scopedTxs, drillMode),
    [scopedTxs, drillMode]
  );

  const drillTransactions = useMemo(() => {
    if (!selectedSource) return [];
    const target = selectedSource.toLowerCase();
    return scopedTxs
      .filter((t) => t.type === drillMode && t.description.trim().toLowerCase() === target)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scopedTxs, drillMode, selectedSource]);

  const totalSavingsSaved = roundMoney(savingsGoals.reduce((s, g) => s + g.currentAmount, 0));
  const totalSavingsTarget = roundMoney(savingsGoals.reduce((s, g) => s + g.targetAmount, 0));
  const totalIncome = roundMoney(
    scopedTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  );
  const totalExpense = roundMoney(
    scopedTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  );
  const netCashFlow = roundMoney(totalIncome - totalExpense);
  const savingsRate = totalIncome > 0 ? Math.round((netCashFlow / totalIncome) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Financial analytics</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Real-time trends, balance history, category splits, account comparisons, and source drill-down.
          </p>
        </div>

        <select
          aria-label="Filter analytics by account"
          value={accountFilter}
          onChange={(e) => {
            setAccountFilter(e.target.value);
            setSelectedSource(null);
          }}
          className="rounded-full bg-card border border-line px-4 py-2 text-xs font-medium text-ink self-start lg:self-auto"
        >
          <option value="all">Combined (all accounts)</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <FinanceDateFilter
        preset={datePreset}
        onPresetChange={(p) => {
          setDatePreset(p);
          setSelectedSource(null);
        }}
        customStart={customStart}
        customEnd={customEnd}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        presets={['today', '7days', '14days', '30days', 'thisMonth', 'thisYear', 'allTime', 'custom']}
      />

      {/* Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Income</p>
          <p className="font-editorial text-2xl text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums mt-1 truncate">
            {formatMoney(totalIncome, currency)}
          </p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Expenses</p>
          <p className="font-editorial text-2xl text-[#9A4B3E] dark:text-[#E5A79D] tabular-nums mt-1 truncate">
            {formatMoney(totalExpense, currency)}
          </p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Net cash flow</p>
          <p className="font-editorial text-2xl text-ink tabular-nums mt-1 truncate">
            {formatMoney(netCashFlow, currency)}
          </p>
          <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">Savings rate: {savingsRate}%</p>
        </div>
        <div className="daybloom-card p-5">
          <p className="text-xs text-ink-muted">Saving goals</p>
          <p className="font-editorial text-2xl text-ink tabular-nums mt-1 truncate">
            {formatMoney(totalSavingsSaved, currency)}
          </p>
          <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
            of {formatMoney(totalSavingsTarget, currency)} target
          </p>
        </div>
      </div>

      {scopedTxs.length === 0 ? (
        <EmptyState
          title="No data for this period"
          description="Record transactions or expand your date range to visualize balance history and spending trends."
        />
      ) : (
        <>
          {/* Live Balance Flow & Income vs Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="daybloom-card p-6">
              <h3 className="font-editorial text-xl text-ink mb-4">Balance history</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={balanceFlow}>
                    <defs>
                      <linearGradient id="balFlowGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6287A8" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6287A8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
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
                    <Area
                      type="monotone"
                      dataKey="balance"
                      name="Cumulative balance"
                      stroke="#6287A8"
                      strokeWidth={2}
                      fill="url(#balFlowGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="daybloom-card p-6">
              <h3 className="font-editorial text-xl text-ink mb-4">Income vs expenses</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySummaries}>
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
                    <Bar dataKey="income" name="Income" fill="#789783" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Expenses" fill="#B87A6D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Expenses by Category & Daily Spending Trends */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-5 daybloom-card p-6 flex flex-col">
              <h3 className="font-editorial text-xl text-ink mb-3">Expenses by category</h3>
              {expensesByCategory.length === 0 ? (
                <p className="text-sm text-ink-muted py-12 text-center">No expenses in this period.</p>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-4 my-auto">
                  <div className="w-44 h-44 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expensesByCategory}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={72}
                          paddingAngle={2}
                        >
                          {expensesByCategory.map((e, i) => (
                            <Cell key={e.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatMoney(Number(v ?? 0), currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-1.5 text-xs flex-1 w-full">
                    {expensesByCategory.map((row, idx) => (
                      <li key={row.name} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-ink-muted truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          {row.name}
                        </span>
                        <span className="font-medium text-ink tabular-nums">
                          {formatMoney(row.value, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="lg:col-span-7 daybloom-card p-6">
              <h3 className="font-editorial text-xl text-ink mb-4">Spending trends</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spendingTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(136,107,84,0.12)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7F7A6E' }} axisLine={false} tickLine={false} />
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
                    <Area type="monotone" dataKey="expense" name="Expense" stroke="#B87A6D" fill="#B87A6D" fillOpacity={0.2} strokeWidth={2} />
                    <Area type="monotone" dataKey="income" name="Income" stroke="#789783" fill="#789783" fillOpacity={0.14} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Account Comparison */}
          {accountComparisons.length > 0 && (
            <section className="daybloom-card p-6">
              <h3 className="font-editorial text-xl text-ink mb-4">Account comparison</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accountComparisons}>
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
                    <Bar dataKey="income" name="Income" fill="#789783" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Expenses" fill="#B87A6D" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="balance" name="Balance" fill="#6287A8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Source Drill-Down (matches budget.html clickable source analysis) */}
          <section className="daybloom-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-xl text-ink">Source breakdown & drill-down</h3>
                <p className="text-xs text-ink-muted">Click any item to inspect its individual transactions.</p>
              </div>
              <div className="flex gap-1 p-1 rounded-full bg-sand self-start">
                {(['expense', 'income'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDrillMode(m);
                      setSelectedSource(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                      drillMode === m ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {m === 'income' ? 'Income sources' : 'Expense items'}
                  </button>
                ))}
              </div>
            </div>

            {selectedSource && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-ink-muted">Filtered source:</span>
                <button
                  type="button"
                  onClick={() => setSelectedSource(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-soft-green text-[#2F4D37] dark:text-[#CBE3CF] px-3 py-1 font-medium"
                >
                  {selectedSource}
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {sourceBreakdown.length === 0 ? (
              <p className="text-sm text-ink-muted py-6 text-center">No {drillMode} entries in this range.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 space-y-2 max-h-72 overflow-y-auto pr-1">
                  {sourceBreakdown.map((row) => {
                    const active = selectedSource?.toLowerCase() === row.name.toLowerCase();
                    return (
                      <button
                        key={row.name}
                        type="button"
                        onClick={() => setSelectedSource(active ? null : row.name)}
                        className={`w-full text-left rounded-xl px-4 py-3 border transition-colors flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-soft-green/60 border-[#789783]'
                            : 'bg-cream/60 border-line hover:border-ink/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{row.name}</p>
                          <p className="text-[11px] text-ink-muted tabular-nums">
                            {row.count} {row.count === 1 ? 'entry' : 'entries'} · Avg {formatMoney(row.avg, currency)}
                          </p>
                        </div>
                        <span className="font-editorial text-lg text-ink tabular-nums shrink-0">
                          {formatMoney(row.total, currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-6 rounded-2xl bg-cream/60 border border-line p-4 max-h-72 overflow-y-auto">
                  {!selectedSource ? (
                    <p className="text-xs text-ink-muted text-center py-12">
                      Select a source on the left to inspect all matching transactions.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-ink mb-2">
                        {drillTransactions.length} transactions for “{selectedSource}”
                      </p>
                      {drillTransactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 text-xs py-2 border-b border-line last:border-0"
                        >
                          <div className="min-w-0">
                            <p className="text-ink tabular-nums">
                              {tx.date} · {getAccountDisplayName(tx.accountId, accounts)}
                            </p>
                            <p className="text-ink-muted truncate">
                              {tx.category} · {tx.paymentMethod || 'Other'}
                            </p>
                          </div>
                          <span className="font-medium text-ink tabular-nums shrink-0">
                            {formatMoney(tx.amount, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Monthly Financial Summary Table */}
          {monthlySummaries.length > 0 && (
            <section className="daybloom-card overflow-hidden">
              <div className="p-6 pb-3">
                <h3 className="font-editorial text-xl text-ink">Monthly summary</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="border-y border-line bg-cream/60 text-xs text-ink-muted">
                    <tr>
                      <th className="text-left font-medium px-6 py-3">Month</th>
                      <th className="text-right font-medium px-3 py-3">Income</th>
                      <th className="text-right font-medium px-3 py-3">Expenses</th>
                      <th className="text-right font-medium px-3 py-3">Net</th>
                      <th className="text-right font-medium px-6 py-3">Savings rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {monthlySummaries
                      .slice()
                      .reverse()
                      .map((m) => (
                        <tr key={m.month} className="hover:bg-sand/30 transition-colors">
                          <td className="px-6 py-3 font-medium text-ink tabular-nums">{m.month}</td>
                          <td className="px-3 py-3 text-right text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums">
                            {formatMoney(m.income, currency)}
                          </td>
                          <td className="px-3 py-3 text-right text-[#9A4B3E] dark:text-[#E5A79D] tabular-nums">
                            {formatMoney(m.expense, currency)}
                          </td>
                          <td className="px-3 py-3 text-right font-medium text-ink tabular-nums">
                            {formatMoney(m.net, currency)}
                          </td>
                          <td className="px-6 py-3 text-right text-ink-muted tabular-nums">
                            {m.savingsRate}%
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

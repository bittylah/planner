'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  EmptyState,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import {
  calculateAccountBalances,
  filterTransactionsByDateRange,
  filterTransactionsForAccount,
  getAccountDisplayName,
  type DateRangePreset,
} from '@/lib/finance-utils';
import { downloadCsv, formatMoney, todayKey } from '@/lib/format';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CurrencyCode,
  type FinanceAccount,
  type Transaction,
  type TransactionType,
} from '@/lib/types';
import { FinanceDateFilter } from './finance-date-filter';

type SortOption = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export function FinanceTransactions({
  currency,
  accounts,
  transactions,
  onOpenNewTx,
  onEditTx,
  onDeleteTx,
}: {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  transactions: Transaction[];
  onOpenNewTx: (type?: TransactionType, accountId?: string) => void;
  onEditTx: (tx: Transaction) => void;
  onDeleteTx: (tx: Transaction) => void;
}) {
  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('allTime');
  const [customStart, setCustomStart] = useState(todayKey());
  const [customEnd, setCustomEnd] = useState(todayKey());
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');

  const allCategories = useMemo(() => {
    const set = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Transfer']);
    for (const t of transactions) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const filtered = useMemo(() => {
    let list = filterTransactionsByDateRange(transactions, datePreset, customStart, customEnd);
    list = filterTransactionsForAccount(list, accountFilter);

    if (typeFilter !== 'all') {
      list = list.filter((t) => t.type === typeFilter);
    }
    if (categoryFilter !== 'all') {
      list = list.filter((t) => t.category.toLowerCase() === categoryFilter.toLowerCase());
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((t) => {
        const accName = getAccountDisplayName(t.accountId, accounts).toLowerCase();
        const toName = t.transferToAccountId
          ? getAccountDisplayName(t.transferToAccountId, accounts).toLowerCase()
          : '';
        return (
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.paymentMethod || '').toLowerCase().includes(q) ||
          (t.notes || '').toLowerCase().includes(q) ||
          accName.includes(q) ||
          toName.includes(q)
        );
      });
    }

    return list.slice().sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return a.date.localeCompare(b.date);
        case 'amount-desc':
          return b.amount - a.amount;
        case 'amount-asc':
          return a.amount - b.amount;
        case 'date-desc':
        default:
          return b.date.localeCompare(a.date);
      }
    });
  }, [
    transactions,
    accounts,
    datePreset,
    customStart,
    customEnd,
    accountFilter,
    typeFilter,
    categoryFilter,
    search,
    sortBy,
  ]);

  const summary = useMemo(
    () => calculateAccountBalances(accounts, filtered).combined,
    [accounts, filtered]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    accountFilter !== 'all' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    datePreset !== 'allTime';

  const clearFilters = () => {
    setSearch('');
    setAccountFilter('all');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDatePreset('allTime');
    setSortBy('date-desc');
  };

  const handleExport = () => {
    downloadCsv(`daybloom-transactions-${todayKey()}.csv`, [
      ['Date', 'Type', 'Description', 'Account', 'To Account', 'Category', 'Payment Method', 'Amount', 'Notes'],
      ...filtered.map((t) => [
        t.date,
        t.type,
        t.description,
        getAccountDisplayName(t.accountId, accounts),
        t.type === 'transfer' ? getAccountDisplayName(t.transferToAccountId, accounts) : '',
        t.category,
        t.paymentMethod || '',
        t.amount,
        t.notes || '',
      ]),
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Transactions</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Search, filter, sort, export, and manage all income, expenses, and transfers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExport} className={secondaryBtnClass}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTx('transfer', accountFilter)}
            className={secondaryBtnClass}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTx('expense', accountFilter)}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            New transaction
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="daybloom-card p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, method, note..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className={`${inputClass} md:col-span-2`}
          >
            <option value="all">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
            className={`${inputClass} md:col-span-2`}
          >
            <option value="all">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="transfer">Transfer</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`${inputClass} md:col-span-2`}
          >
            <option value="all">All categories</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort transactions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className={`${inputClass} md:col-span-2`}
          >
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="amount-desc">Highest amount</option>
            <option value="amount-asc">Lowest amount</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <FinanceDateFilter
            preset={datePreset}
            onPresetChange={setDatePreset}
            customStart={customStart}
            customEnd={customEnd}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
            presets={['allTime', 'thisMonth', 'thisYear', '30days', '7days', 'custom']}
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="daybloom-card px-4 py-3">
          <p className="text-[11px] text-ink-muted">Matching</p>
          <p className="font-editorial text-xl text-ink tabular-nums">{filtered.length}</p>
        </div>
        <div className="daybloom-card px-4 py-3">
          <p className="text-[11px] text-ink-muted">Income</p>
          <p className="font-editorial text-xl text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums truncate">
            {formatMoney(summary.income, currency)}
          </p>
        </div>
        <div className="daybloom-card px-4 py-3">
          <p className="text-[11px] text-ink-muted">Expenses</p>
          <p className="font-editorial text-xl text-[#9A4B3E] dark:text-[#E5A79D] tabular-nums truncate">
            {formatMoney(summary.expense, currency)}
          </p>
        </div>
        <div className="daybloom-card px-4 py-3">
          <p className="text-[11px] text-ink-muted">Net (excl. transfers)</p>
          <p className="font-editorial text-xl text-ink tabular-nums truncate">
            {formatMoney(summary.net, currency)}
          </p>
        </div>
      </div>

      {/* Table */}
      <section className="daybloom-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title={hasActiveFilters ? 'No matching transactions' : 'No transactions recorded yet'}
              description={
                hasActiveFilters
                  ? 'Try adjusting your search or date range filters.'
                  : 'Log your first income, expense, or transfer to begin tracking your finances.'
              }
              actionLabel={hasActiveFilters ? 'Clear filters' : 'Add transaction'}
              onAction={hasActiveFilters ? clearFilters : () => onOpenNewTx('expense')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-sm">
              <thead className="border-b border-line bg-cream/60 text-xs text-ink-muted">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Date</th>
                  <th className="text-left font-medium px-3 py-3">Description</th>
                  <th className="text-left font-medium px-3 py-3">Account</th>
                  <th className="text-left font-medium px-3 py-3">Category</th>
                  <th className="text-left font-medium px-3 py-3">Method</th>
                  <th className="text-right font-medium px-3 py-3">Amount</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-sand/30 transition-colors">
                    <td className="px-5 py-3 text-ink-muted tabular-nums whitespace-nowrap">{t.date}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">{t.description}</p>
                      {t.notes && <p className="text-[11px] text-ink-muted truncate max-w-[260px]">{t.notes}</p>}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted whitespace-nowrap">
                      {t.type === 'transfer'
                        ? `${getAccountDisplayName(t.accountId, accounts)} → ${getAccountDisplayName(
                            t.transferToAccountId,
                            accounts
                          )}`
                        : getAccountDisplayName(t.accountId, accounts)}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted whitespace-nowrap">
                      {t.type === 'transfer' ? 'Transfer' : t.category}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted whitespace-nowrap">
                      {t.paymentMethod || (t.type === 'transfer' ? 'Transfer' : 'Other')}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-medium tabular-nums whitespace-nowrap ${
                        t.type === 'income'
                          ? 'text-[#3F6B4B] dark:text-[#98C2A2]'
                          : t.type === 'transfer'
                          ? 'text-[#4D6D8C] dark:text-[#9AC0E0]'
                          : 'text-ink'
                      }`}
                    >
                      {t.type === 'income' ? '+' : t.type === 'transfer' ? '⇄ ' : '-'}
                      {formatMoney(t.amount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTx(t)}
                          aria-label="Edit transaction"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTx(t)}
                          aria-label="Delete transaction"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

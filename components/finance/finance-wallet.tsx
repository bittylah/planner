'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CreditCard,
  Edit3,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import {
  calculateAccountBalances,
  filterTransactionsForAccount,
  getAccountDisplayName,
  getPaymentMethodBreakdown,
} from '@/lib/finance-utils';
import { formatMoney } from '@/lib/format';
import {
  FINANCE_ACCOUNT_COLORS,
  type CurrencyCode,
  type FinanceAccount,
  type Transaction,
  type TransactionType,
} from '@/lib/types';

export function FinanceWallet({
  currency,
  accounts,
  transactions,
  onSaveAccount,
  onDeleteAccount,
  onOpenAccountModal,
  onOpenNewTx,
  onEditTx,
  onDeleteTx,
}: {
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  transactions: Transaction[];
  onSaveAccount: (
    payload: Omit<FinanceAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onOpenAccountModal: (acc: FinanceAccount | null) => void;
  onOpenNewTx: (type: TransactionType, defaultAccountId?: string) => void;
  onEditTx: (tx: Transaction) => void;
  onDeleteTx: (tx: Transaction) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>('all');
  const [deletingAccount, setDeletingAccount] = useState<FinanceAccount | null>(null);

  const balances = useMemo(
    () => calculateAccountBalances(accounts, transactions),
    [accounts, transactions]
  );

  // Fallback to 'all' if currently selected account was deleted
  const effectiveSelectedId =
    selectedId === 'all' ||
    selectedId === 'unassigned' ||
    accounts.some((a) => a.id === selectedId)
      ? selectedId
      : 'all';

  const activeAccount =
    effectiveSelectedId !== 'all' && effectiveSelectedId !== 'unassigned'
      ? accounts.find((a) => a.id === effectiveSelectedId) || null
      : null;

  const activeStats =
    effectiveSelectedId === 'all'
      ? {
          label: 'Combined wallet',
          balance: balances.combined.balance,
          income: balances.combined.income,
          expense: balances.combined.expense,
          transferIn: 0,
          transferOut: 0,
          txCount: balances.combined.txCount,
        }
      : effectiveSelectedId === 'unassigned' && balances.unassigned
      ? {
          label: 'Unassigned',
          ...balances.unassigned,
        }
      : balances.byAccount[effectiveSelectedId]
      ? {
          label: balances.byAccount[effectiveSelectedId].name,
          ...balances.byAccount[effectiveSelectedId],
        }
      : {
          label: 'Combined wallet',
          balance: balances.combined.balance,
          income: balances.combined.income,
          expense: balances.combined.expense,
          transferIn: 0,
          transferOut: 0,
          txCount: balances.combined.txCount,
        };

  const methodBreakdown = useMemo(
    () => getPaymentMethodBreakdown(transactions, effectiveSelectedId),
    [transactions, effectiveSelectedId]
  );

  const filteredTxs = useMemo(
    () =>
      filterTransactionsForAccount(transactions, effectiveSelectedId)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, effectiveSelectedId]
  );

  const quickCreateNamed = async (name: string, colorIndex: number) => {
    const exists = accounts.some((a) => a.name.toLowerCase() === name.toLowerCase());
    if (exists) return;
    await onSaveAccount({
      name,
      color: FINANCE_ACCOUNT_COLORS[colorIndex % FINANCE_ACCOUNT_COLORS.length],
      notes: '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink">Wallet & accounts</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Track each account separately or inspect combined cash flow across all wallets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenNewTx('transfer', effectiveSelectedId)}
            className={secondaryBtnClass}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer
          </button>
          <button type="button" onClick={() => onOpenAccountModal(null)} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Add account
          </button>
        </div>
      </div>

      {/* Empty Wallet Quick Setup */}
      {accounts.length === 0 && (
        <div className="daybloom-card p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#DCE7F0] dark:bg-[#263542] flex items-center justify-center text-[#5E7287] dark:text-[#A9C4DC]">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-editorial text-2xl text-ink">Set up your accounts</h3>
            <p className="text-sm text-ink-muted max-w-md mx-auto mt-1">
              Your wallet starts completely fresh with zero balances. Add your accounts below to track
              Sofyan, Bitty, or any custom account.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void quickCreateNamed('Sofyan', 0)}
              className={secondaryBtnClass}
            >
              <Plus className="w-3.5 h-3.5" />
              Create Sofyan
            </button>
            <button
              type="button"
              onClick={() => void quickCreateNamed('Bitty', 1)}
              className={secondaryBtnClass}
            >
              <Plus className="w-3.5 h-3.5" />
              Create Bitty
            </button>
            <button type="button" onClick={() => onOpenAccountModal(null)} className={primaryBtnClass}>
              Custom account
            </button>
          </div>
        </div>
      )}

      {/* Account Switcher */}
      {accounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedId('all')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors border ${
              effectiveSelectedId === 'all'
                ? 'bg-ink text-card border-ink'
                : 'bg-card text-ink-muted border-line hover:text-ink'
            }`}
          >
            Combined ({accounts.length})
          </button>
          {balances.list.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setSelectedId(acc.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-colors border ${
                effectiveSelectedId === acc.id
                  ? 'bg-card text-ink border-ink/40 shadow-xs'
                  : 'bg-sand/60 text-ink-muted border-line hover:text-ink'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: acc.color }} />
              {acc.name}
              <span className="tabular-nums opacity-75">{formatMoney(acc.balance, currency)}</span>
            </button>
          ))}
          {balances.unassigned && (
            <button
              type="button"
              onClick={() => setSelectedId('unassigned')}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-colors border ${
                effectiveSelectedId === 'unassigned'
                  ? 'bg-card text-ink border-ink/40 shadow-xs'
                  : 'bg-sand/60 text-ink-muted border-line hover:text-ink'
              }`}
            >
              Unassigned ({formatMoney(balances.unassigned.balance, currency)})
            </button>
          )}
        </div>
      )}

      {/* Active Account Summary Card */}
      <div className="daybloom-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-xs text-ink-muted uppercase tracking-wider">{activeStats.label}</p>
            <p className="font-editorial text-4xl text-ink tabular-nums mt-1">
              {formatMoney(activeStats.balance, currency)}
            </p>
            {activeAccount?.notes && (
              <p className="text-xs text-ink-muted mt-1">{activeAccount.notes}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenNewTx('income', effectiveSelectedId)}
              className={secondaryBtnClass}
            >
              + Income
            </button>
            <button
              type="button"
              onClick={() => onOpenNewTx('expense', effectiveSelectedId)}
              className={secondaryBtnClass}
            >
              + Expense
            </button>
            {activeAccount && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAccountModal(activeAccount)}
                  aria-label="Edit account"
                  className="w-9 h-9 rounded-full bg-sand flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingAccount(activeAccount)}
                  aria-label="Delete account"
                  className="w-9 h-9 rounded-full bg-sand flex items-center justify-center text-ink-muted hover:text-[#B25C4F] transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-line">
          <div className="rounded-xl bg-cream/65 p-3.5">
            <p className="text-[11px] text-ink-muted">Total income</p>
            <p className="font-editorial text-xl text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums mt-0.5">
              {formatMoney(activeStats.income, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-cream/65 p-3.5">
            <p className="text-[11px] text-ink-muted">Total expenses</p>
            <p className="font-editorial text-xl text-[#9A4B3E] dark:text-[#E5A79D] tabular-nums mt-0.5">
              {formatMoney(activeStats.expense, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-cream/65 p-3.5">
            <p className="text-[11px] text-ink-muted">
              {effectiveSelectedId === 'all' ? 'Net cash flow' : 'Transfers (in / out)'}
            </p>
            {effectiveSelectedId === 'all' ? (
              <p className="font-editorial text-xl text-ink tabular-nums mt-0.5">
                {formatMoney(activeStats.income - activeStats.expense, currency)}
              </p>
            ) : (
              <p className="text-sm font-medium text-ink tabular-nums mt-1">
                <span className="text-[#4D7758] dark:text-[#98C2A2]">+{formatMoney(activeStats.transferIn, currency)}</span>
                {' / '}
                <span className="text-[#9A4B3E] dark:text-[#E5A79D]">-{formatMoney(activeStats.transferOut, currency)}</span>
              </p>
            )}
          </div>
          <div className="rounded-xl bg-cream/65 p-3.5">
            <p className="text-[11px] text-ink-muted">Transactions</p>
            <p className="font-editorial text-xl text-ink tabular-nums mt-0.5">{activeStats.txCount}</p>
          </div>
        </div>
      </div>

      {/* Payment Method Breakdown */}
      <section className="space-y-3">
        <h3 className="font-editorial text-xl text-ink flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-ink-muted" />
          Payment methods
        </h3>
        {methodBreakdown.length === 0 ? (
          <div className="daybloom-card p-6 text-sm text-ink-muted text-center">
            Payment method statistics appear once you record transactions.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {methodBreakdown.map((m) => (
              <div key={m.method} className="daybloom-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">{m.method}</span>
                  <span className="text-[11px] text-ink-muted tabular-nums">{m.count} entries</span>
                </div>
                <p className="font-editorial text-2xl text-ink tabular-nums">
                  {formatMoney(m.net, currency)}
                </p>
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-[#4D7758] dark:text-[#98C2A2]">In: {formatMoney(m.income, currency)}</span>
                  <span className="text-[#9A4B3E] dark:text-[#E5A79D]">Out: {formatMoney(m.expense, currency)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account Transaction History */}
      <section className="daybloom-card overflow-hidden">
        <div className="p-6 pb-4 flex items-center justify-between">
          <h3 className="font-editorial text-xl text-ink">
            {effectiveSelectedId === 'all' ? 'All wallet history' : `${activeStats.label} history`}
          </h3>
          <span className="text-xs text-ink-muted tabular-nums">{filteredTxs.length} entries</span>
        </div>
        {filteredTxs.length === 0 ? (
          <div className="p-6 pt-0">
            <EmptyState
              title="No activity yet"
              description="Record an income, expense, or transfer to see this account's history."
              actionLabel="Record transaction"
              onAction={() => onOpenNewTx('expense', effectiveSelectedId)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-y border-line bg-cream/60 text-xs text-ink-muted">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Date</th>
                  <th className="text-left font-medium px-3 py-3">Description</th>
                  <th className="text-left font-medium px-3 py-3">Category / Flow</th>
                  <th className="text-left font-medium px-3 py-3">Method</th>
                  <th className="text-right font-medium px-3 py-3">Amount</th>
                  <th className="text-right font-medium px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredTxs.slice(0, 50).map((t) => {
                  const isTransferIn = t.type === 'transfer' && t.transferToAccountId === effectiveSelectedId;
                  const isPositive = t.type === 'income' || isTransferIn;
                  return (
                    <tr key={t.id} className="hover:bg-sand/30 transition-colors">
                      <td className="px-6 py-3 text-ink-muted tabular-nums">{t.date}</td>
                      <td className="px-3 py-3 font-medium text-ink">{t.description}</td>
                      <td className="px-3 py-3 text-ink-muted text-xs">
                        {t.type === 'transfer'
                          ? `${getAccountDisplayName(t.accountId, accounts)} → ${getAccountDisplayName(
                              t.transferToAccountId,
                              accounts
                            )}`
                          : t.category}
                      </td>
                      <td className="px-3 py-3 text-ink-muted text-xs">{t.paymentMethod || 'Other'}</td>
                      <td
                        className={`px-3 py-3 text-right font-medium tabular-nums ${
                          isPositive
                            ? 'text-[#3F6B4B] dark:text-[#98C2A2]'
                            : t.type === 'transfer' && effectiveSelectedId === 'all'
                            ? 'text-[#4D6D8C] dark:text-[#9AC0E0]'
                            : 'text-ink'
                        }`}
                      >
                        {t.type === 'transfer' && effectiveSelectedId === 'all'
                          ? `⇄ ${formatMoney(t.amount, currency)}`
                          : `${isPositive ? '+' : '-'}${formatMoney(t.amount, currency)}`}
                      </td>
                      <td className="px-6 py-3 text-right">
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingAccount)}
        onClose={() => setDeletingAccount(null)}
        title="Remove wallet account?"
        message={`Remove "${deletingAccount?.name}"? Existing transactions referencing it will stay preserved under Removed account so your history is not lost.`}
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (deletingAccount) {
            await onDeleteAccount(deletingAccount.id);
          }
        }}
      />
    </div>
  );
}

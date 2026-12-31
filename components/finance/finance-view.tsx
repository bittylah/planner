'use client';

import React, { useState } from 'react';
import {
  BarChart3,
  LayoutDashboard,
  ListOrdered,
  PiggyBank,
  Plus,
  ShoppingBag,
  Target,
  Wallet,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import { ConfirmDialog, primaryBtnClass } from '@/components/ui/primitives';
import type { FinanceAccount, Transaction, TransactionType } from '@/lib/types';
import { FinanceAccountModal } from './finance-account-modal';
import { FinanceAnalytics } from './finance-analytics';
import { FinanceBudgets } from './finance-budgets';
import { FinanceEtsy } from './finance-etsy';
import { FinanceGoals } from './finance-goals';
import { FinanceOverview } from './finance-overview';
import { FinanceTransactions } from './finance-transactions';
import { FinanceTxModal } from './finance-tx-modal';
import { FinanceWallet } from './finance-wallet';

type FinanceTab =
  | 'overview'
  | 'wallet'
  | 'transactions'
  | 'goals'
  | 'budgets'
  | 'analytics'
  | 'etsy';

const TABS: Array<{ id: FinanceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'goals', label: 'Goals', icon: PiggyBank },
  { id: 'budgets', label: 'Budgets', icon: Target },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'etsy', label: 'Etsy Sales', icon: ShoppingBag },
];

export function FinanceView() {
  const {
    account,
    financeAccounts,
    transactions,
    budgets,
    savingsGoals,
    etsyProducts,
    etsyEntries,
    saveFinanceAccount,
    deleteFinanceAccount,
    saveTransaction,
    deleteTransaction,
    saveBudget,
    deleteBudget,
    saveSavingsGoal,
    deleteSavingsGoal,
    saveEtsyProduct,
    deleteEtsyProduct,
    saveEtsyEntry,
    deleteEtsyEntry,
  } = useDaybloom();

  const currency = account?.currency ?? 'USD';
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');

  // Shared modals across tabs
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [txDefaultAccountId, setTxDefaultAccountId] = useState('');
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);

  const openNewTx = (type: TransactionType = 'expense', defaultAccountId = '') => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxDefaultAccountId(defaultAccountId);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxDefaultAccountId(tx.accountId || '');
    setTxModalOpen(true);
  };

  const openAccountModal = (acc: FinanceAccount | null = null) => {
    setEditingAccount(acc);
    setAccountModalOpen(true);
  };

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">Finance</h1>
          <p className="text-sm text-ink-muted mt-1">
            Personal wallets, transfers, budgets, saving goals, analytics, and Etsy profit tracking in {currency}.
          </p>
        </div>

        <button type="button" onClick={() => openNewTx('expense')} className={primaryBtnClass}>
          <Plus className="w-4 h-4" />
          New transaction
        </button>
      </header>

      {/* Section Navigation */}
      <nav
        aria-label="Finance sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors border ${
                active
                  ? 'bg-ink text-card border-ink shadow-xs'
                  : 'bg-card text-ink-muted border-line hover:text-ink hover:bg-sand/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content */}
      {activeTab === 'overview' && (
        <FinanceOverview
          currency={currency}
          accounts={financeAccounts}
          transactions={transactions}
          budgets={budgets}
          savingsGoals={savingsGoals}
          onOpenNewTx={openNewTx}
          onEditTx={openEditTx}
          onNavigateTab={setActiveTab}
          onOpenNewAccount={() => openAccountModal(null)}
        />
      )}

      {activeTab === 'wallet' && (
        <FinanceWallet
          currency={currency}
          accounts={financeAccounts}
          transactions={transactions}
          onSaveAccount={async (payload, id) => {
            await saveFinanceAccount(payload, id);
          }}
          onDeleteAccount={async (id) => {
            await deleteFinanceAccount(id);
          }}
          onOpenAccountModal={openAccountModal}
          onOpenNewTx={openNewTx}
          onEditTx={openEditTx}
          onDeleteTx={setDeletingTx}
        />
      )}

      {activeTab === 'transactions' && (
        <FinanceTransactions
          currency={currency}
          accounts={financeAccounts}
          transactions={transactions}
          onOpenNewTx={openNewTx}
          onEditTx={openEditTx}
          onDeleteTx={setDeletingTx}
        />
      )}

      {activeTab === 'goals' && (
        <FinanceGoals
          currency={currency}
          accounts={financeAccounts}
          goals={savingsGoals}
          onSaveGoal={async (payload, id) => {
            await saveSavingsGoal(payload, id);
          }}
          onDeleteGoal={async (id) => {
            await deleteSavingsGoal(id);
          }}
          onSaveTransaction={async (payload) => {
            await saveTransaction(payload);
          }}
        />
      )}

      {activeTab === 'budgets' && (
        <FinanceBudgets
          currency={currency}
          budgets={budgets}
          transactions={transactions}
          onSaveBudget={async (payload, id) => {
            await saveBudget(payload, id);
          }}
          onDeleteBudget={async (id) => {
            await deleteBudget(id);
          }}
        />
      )}

      {activeTab === 'analytics' && (
        <FinanceAnalytics
          currency={currency}
          accounts={financeAccounts}
          transactions={transactions}
          savingsGoals={savingsGoals}
        />
      )}

      {activeTab === 'etsy' && (
        <FinanceEtsy
          currency={currency}
          products={etsyProducts}
          entries={etsyEntries}
          onSaveProduct={async (payload, id) => {
            await saveEtsyProduct(payload, id);
          }}
          onDeleteProduct={async (id) => {
            await deleteEtsyProduct(id);
          }}
          onSaveEntry={async (payload, id) => {
            await saveEtsyEntry(payload, id);
          }}
          onDeleteEntry={async (id) => {
            await deleteEtsyEntry(id);
          }}
        />
      )}

      {/* Shared Modals */}
      <FinanceTxModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        editing={editingTx}
        defaultType={txDefaultType}
        defaultAccountId={txDefaultAccountId}
        accounts={financeAccounts}
        allTransactions={transactions}
        currency={currency}
        onSave={async (payload, id) => {
          await saveTransaction(payload, id);
        }}
      />

      <FinanceAccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        editing={editingAccount}
        accounts={financeAccounts}
        onSave={async (payload, id) => {
          await saveFinanceAccount(payload, id);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Delete transaction?"
        message={`Remove "${deletingTx?.description}" from your records? All balances, budgets, and analytics will update automatically.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingTx) await deleteTransaction(deletingTx.id);
        }}
      />
    </div>
  );
}

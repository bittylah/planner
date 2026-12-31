'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft } from 'lucide-react';
import {
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { calculateAccountBalances, roundMoney } from '@/lib/finance-utils';
import { formatMoney, todayKey } from '@/lib/format';
import {
  EXPENSE_CATEGORIES,
  FINANCE_PAYMENT_METHODS,
  INCOME_CATEGORIES,
  type CurrencyCode,
  type FinanceAccount,
  type Transaction,
  type TransactionType,
} from '@/lib/types';

function TxFormInner({
  initial,
  defaultType,
  defaultAccountId,
  accounts,
  allTransactions,
  currency,
  onSave,
  onCancel,
}: {
  initial: Transaction | null;
  defaultType: TransactionType;
  defaultAccountId: string;
  accounts: FinanceAccount[];
  allTransactions: Transaction[];
  currency: CurrencyCode;
  onSave: (payload: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const startType: TransactionType = initial?.type ?? defaultType;
  const fallbackAccId =
    initial?.accountId ||
    (defaultAccountId && defaultAccountId !== 'all' && defaultAccountId !== 'unassigned'
      ? defaultAccountId
      : accounts[0]?.id || '');

  const fallbackToId =
    initial?.transferToAccountId ||
    accounts.find((a) => a.id !== fallbackAccId)?.id ||
    '';

  const [type, setType] = useState<TransactionType>(startType);
  const [description, setDescription] = useState(initial?.description || '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [category, setCategory] = useState(
    initial?.category || (startType === 'income' ? 'Salary' : startType === 'transfer' ? 'Transfer' : 'Food')
  );
  const [date, setDate] = useState(initial?.date || todayKey());
  const [paymentMethod, setPaymentMethod] = useState(initial?.paymentMethod || 'Card');
  const [accountId, setAccountId] = useState(fallbackAccId);
  const [transferToAccountId, setTransferToAccountId] = useState(fallbackToId);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Exclude the transaction currently being edited when checking source balance
  const availableBalances = useMemo(() => {
    const others = initial ? allTransactions.filter((t) => t.id !== initial.id) : allTransactions;
    return calculateAccountBalances(accounts, others).byAccount;
  }, [accounts, allTransactions, initial]);

  const numericAmt = Number(amount) || 0;
  const sourceBalance = accountId && availableBalances[accountId] ? availableBalances[accountId].balance : null;
  const insufficientWarning =
    (type === 'expense' || type === 'transfer') &&
    sourceBalance !== null &&
    numericAmt > 0 &&
    numericAmt > sourceBalance;

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setError('');
    if (next === 'income') {
      if (!INCOME_CATEGORIES.includes(category as (typeof INCOME_CATEGORIES)[number])) {
        setCategory('Salary');
      }
    } else if (next === 'expense') {
      if (!EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number])) {
        setCategory('Food');
      }
    } else {
      setCategory('Transfer');
      if (!transferToAccountId || transferToAccountId === accountId) {
        const other = accounts.find((a) => a.id !== accountId);
        setTransferToAccountId(other?.id || '');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = roundMoney(Number(amount));
    if (Number.isNaN(amt) || amt <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }

    if (type === 'transfer') {
      if (accounts.length < 2) {
        setError('Add at least two wallet accounts before recording a transfer.');
        return;
      }
      if (!accountId || !transferToAccountId) {
        setError('Select both source and destination accounts.');
        return;
      }
      if (accountId === transferToAccountId) {
        setError('Source and destination accounts must be different.');
        return;
      }
    }

    const cleanDesc =
      description.trim() ||
      (type === 'transfer'
        ? `Transfer: ${accounts.find((a) => a.id === accountId)?.name || 'Account'} → ${
            accounts.find((a) => a.id === transferToAccountId)?.name || 'Account'
          }`
        : '');

    if (!cleanDesc) {
      setError('Please enter a description or name.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          description: cleanDesc.slice(0, 200),
          amount: amt,
          type,
          category: type === 'transfer' ? 'Transfer' : category,
          date,
          paymentMethod: type === 'transfer' ? 'Transfer' : paymentMethod,
          accountId: accountId || '',
          transferToAccountId: type === 'transfer' ? transferToAccountId : '',
          notes: notes.trim().slice(0, 500),
        },
        initial?.id
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="flex gap-1 p-1 rounded-full bg-sand">
        {(['expense', 'income', 'transfer'] as const).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => handleTypeChange(tp)}
            className={`flex-1 py-2 rounded-full text-xs font-medium capitalize transition-colors ${
              type === tp
                ? tp === 'income'
                  ? 'bg-[#DCE8D9] text-[#2F4D37] shadow-xs dark:bg-[#2B3B2E] dark:text-[#CBE3CF]'
                  : tp === 'transfer'
                  ? 'bg-[#DCE7F0] text-[#2E4860] shadow-xs dark:bg-[#263542] dark:text-[#C5D8E9]'
                  : 'bg-card text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tp}
          </button>
        ))}
      </div>

      {type === 'transfer' && accounts.length < 2 && (
        <div className="rounded-xl bg-[#F5E3D4]/70 dark:bg-[#423326]/70 border border-line p-3 text-xs text-ink flex items-center gap-2">
          <ArrowRightLeft className="w-4 h-4 shrink-0 text-[#B9825A]" />
          Create at least two accounts in the Wallet tab to transfer funds between them.
        </div>
      )}

      <div>
        <label className={labelClass}>
          {type === 'transfer' ? 'Description (optional)' : 'Name / description'}
        </label>
        <input
          type="text"
          required={type !== 'transfer'}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            type === 'income'
              ? 'e.g. Client payout, Etsy deposit'
              : type === 'transfer'
              ? 'e.g. Monthly wallet rebalance'
              : 'e.g. Groceries, Studio subscription'
          }
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Amount ({currency})</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Date</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      {type === 'transfer' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>From account</label>
            <select
              value={accountId}
              onChange={(e) => {
                const next = e.target.value;
                setAccountId(next);
                if (next === transferToAccountId) {
                  setTransferToAccountId(accounts.find((a) => a.id !== next)?.id || '');
                }
              }}
              className={inputClass}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(availableBalances[a.id]?.balance ?? 0, currency)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>To account</label>
            <select
              value={transferToAccountId}
              onChange={(e) => setTransferToAccountId(e.target.value)}
              className={inputClass}
            >
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatMoney(availableBalances[a.id]?.balance ?? 0, currency)})
                  </option>
                ))}
            </select>
          </div>
        </div>
      ) : (
        <>
          <div>
            <label className={labelClass}>Account</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
              {accounts.length === 0 ? (
                <option value="">Unassigned (add accounts in Wallet)</option>
              ) : (
                <>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatMoney(availableBalances[a.id]?.balance ?? 0, currency)})
                    </option>
                  ))}
                  <option value="">Unassigned</option>
                </>
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Payment method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
                {FINANCE_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      {insufficientWarning && sourceBalance !== null && (
        <div className="rounded-xl bg-[#F8E7E4]/80 dark:bg-[#422B27]/80 border border-[#DFC0BA] dark:border-[#6B453F] px-3 py-2 text-xs text-[#7D3A30] dark:text-[#F5CEC7] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            This amount exceeds the current balance ({formatMoney(sourceBalance, currency)}) on{' '}
            {accounts.find((a) => a.id === accountId)?.name || 'this account'}.
          </span>
        </div>
      )}

      <div>
        <label className={labelClass}>Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional memo or reference"
          className={inputClass}
        />
      </div>

      {error && <p className="text-xs text-[#B25C4F]">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-full text-sm text-ink-muted hover:bg-sand transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || (type === 'transfer' && accounts.length < 2)}
          className={primaryBtnClass}
        >
          {saving ? 'Saving...' : initial ? 'Update transaction' : type === 'transfer' ? 'Record transfer' : 'Save transaction'}
        </button>
      </div>
    </form>
  );
}

export function FinanceTxModal({
  open,
  onClose,
  editing,
  defaultType = 'expense',
  defaultAccountId = '',
  accounts,
  allTransactions,
  currency,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editing: Transaction | null;
  defaultType?: TransactionType;
  defaultAccountId?: string;
  accounts: FinanceAccount[];
  allTransactions: Transaction[];
  currency: CurrencyCode;
  onSave: (payload: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
}) {
  const modalKey = `${open ? 'open' : 'closed'}_${editing?.id || 'new'}_${defaultType}_${defaultAccountId}`;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit transaction' : defaultType === 'transfer' ? 'Transfer funds' : 'New transaction'}
      description={
        defaultType === 'transfer' && !editing
          ? 'Transfers move funds between accounts without changing combined income or expenses.'
          : undefined
      }
      maxWidth="max-w-lg"
    >
      <TxFormInner
        key={modalKey}
        initial={editing}
        defaultType={defaultType}
        defaultAccountId={defaultAccountId}
        accounts={accounts}
        allTransactions={allTransactions}
        currency={currency}
        onSave={async (payload, id) => {
          await onSave(payload, id);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}

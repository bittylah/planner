'use client';

import React, { useState } from 'react';
import {
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
} from '@/components/ui/primitives';
import { FINANCE_ACCOUNT_COLORS, type FinanceAccount } from '@/lib/types';

function AccountFormInner({
  initial,
  existingNames,
  onSave,
  onCancel,
}: {
  initial: FinanceAccount | null;
  existingNames: string[];
  onSave: (payload: Omit<FinanceAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [color, setColor] = useState(initial?.color || FINANCE_ACCOUNT_COLORS[0]);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an account name.');
      return;
    }
    const duplicate = existingNames.some(
      (n) => n.toLowerCase() === trimmed.toLowerCase() && n.toLowerCase() !== (initial?.name || '').toLowerCase()
    );
    if (duplicate) {
      setError('An account with this name already exists.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          name: trimmed.slice(0, 80),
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
        <label className={labelClass}>Account name</label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          placeholder="e.g. Sofyan, Bitty, Cash wallet"
          className={inputClass}
        />
        {error && <p className="text-xs text-[#B25C4F] mt-1.5">{error}</p>}
      </div>

      <div>
        <label className={labelClass}>Accent color</label>
        <div className="flex flex-wrap gap-2">
          {FINANCE_ACCOUNT_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setColor(hex)}
              aria-label={`Pick color ${hex}`}
              className={`w-8 h-8 rounded-full transition-transform ${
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
          placeholder="Bank name, card ending, or purpose"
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
          {saving ? 'Saving...' : initial ? 'Save changes' : 'Add account'}
        </button>
      </div>
    </form>
  );
}

export function FinanceAccountModal({
  open,
  onClose,
  editing,
  accounts,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editing: FinanceAccount | null;
  accounts: FinanceAccount[];
  onSave: (payload: Omit<FinanceAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit account' : 'New wallet account'}
      description="Track balances, income, expenses, and transfers separately for each account."
      maxWidth="max-w-md"
    >
      <AccountFormInner
        key={editing?.id || (open ? 'new-open' : 'closed')}
        initial={editing}
        existingNames={accounts.map((a) => a.name)}
        onSave={async (payload, id) => {
          await onSave(payload, id);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}

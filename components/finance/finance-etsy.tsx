'use client';

import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Edit3,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import {
  calculateEtsyStats,
  computeEtsyProductPerformance,
  getAvailableMonthsFromDates,
  isDateInBounds,
  roundMoney,
  type EtsyProductPerformance,
} from '@/lib/finance-utils';
import { formatMoney, todayKey } from '@/lib/format';
import {
  ETSY_CATEGORIES,
  type CurrencyCode,
  type EtsyEntry,
  type EtsyEntryType,
  type EtsyProduct,
} from '@/lib/types';
import { format, startOfMonth, subDays } from 'date-fns';

function ProductImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full bg-sand/80 flex items-center justify-center text-ink-muted">
        <Package className="w-6 h-6" />
      </div>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

function ProductFormInner({
  initial,
  onSave,
  onCancel,
}: {
  initial: EtsyProduct | null;
  onSave: (
    payload: Omit<EtsyProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [category, setCategory] = useState(initial?.category || ETSY_CATEGORIES[0]);
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || '');
  const [createdDate, setCreatedDate] = useState(initial?.createdDate || todayKey());
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim().slice(0, 160),
          category: category.trim().slice(0, 60),
          imageUrl: imageUrl.trim().slice(0, 500),
          createdDate,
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
      <div>
        <label className={labelClass}>Product name</label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Minimalist Daily Planner PDF"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
            {ETSY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Created date</label>
          <input
            type="date"
            value={createdDate}
            onChange={(e) => setCreatedDate(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Image URL (optional)</label>
        <input
          type="url"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://..."
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass}>Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="SKU, supplier link, or listing notes"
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
          {saving ? 'Saving...' : initial ? 'Update product' : 'Add product'}
        </button>
      </div>
    </form>
  );
}

function EntryFormInner({
  initial,
  defaultType,
  products,
  currency,
  onSave,
  onCancel,
}: {
  initial: EtsyEntry | null;
  defaultType: EtsyEntryType;
  products: EtsyProduct[];
  currency: CurrencyCode;
  onSave: (
    payload: Omit<EtsyEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const [type, setType] = useState<EtsyEntryType>(initial?.type || defaultType);
  const [date, setDate] = useState(initial?.date || todayKey());
  const [productId, setProductId] = useState(initial?.productId || '');
  const [cost, setCost] = useState(initial?.cost !== undefined ? String(initial.cost) : '0');
  const [profit, setProfit] = useState(initial?.profit !== undefined ? String(initial.profit) : '');
  const [amount, setAmount] = useState(initial?.amount !== undefined ? String(initial.amount) : '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (type === 'sale') {
        await onSave(
          {
            type: 'sale',
            date,
            productId: productId || '',
            cost: Math.max(0, roundMoney(Number(cost) || 0)),
            profit: roundMoney(Number(profit) || 0),
            amount: 0,
            notes: notes.trim().slice(0, 500),
          },
          initial?.id
        );
      } else {
        await onSave(
          {
            type,
            date,
            productId: productId || '',
            cost: 0,
            profit: 0,
            amount: Math.max(0, roundMoney(Number(amount) || 0)),
            notes: notes.trim().slice(0, 500),
          },
          initial?.id
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="flex gap-1 p-1 rounded-full bg-sand">
        {(['sale', 'refund', 'return'] as const).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => setType(tp)}
            className={`flex-1 py-2 rounded-full text-xs font-medium capitalize transition-colors ${
              type === tp
                ? tp === 'sale'
                  ? 'bg-[#DCE8D9] text-[#2F4D37] shadow-xs dark:bg-[#2B3B2E] dark:text-[#CBE3CF]'
                  : tp === 'refund'
                  ? 'bg-[#F8E7E4] text-[#7D3A30] shadow-xs dark:bg-[#422B27] dark:text-[#F5CEC7]'
                  : 'bg-[#DCE7F0] text-[#2E4860] shadow-xs dark:bg-[#263542] dark:text-[#C5D8E9]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tp}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        <div>
          <label className={labelClass}>Product</label>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputClass}>
            <option value="">Legacy / General (No Product)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {type === 'sale' ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Cost I Pay ({currency})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Profit Net ({currency})</label>
            <input
              type="number"
              step="0.01"
              required
              value={profit}
              onChange={(e) => setProfit(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>
      ) : (
        <div>
          <label className={labelClass}>
            {type === 'refund' ? `Refund amount (${currency})` : `Return back amount (${currency})`}
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
          <p className="text-[11px] text-ink-muted mt-1">
            {type === 'refund'
              ? 'Refunds are subtracted from Gross Profit.'
              : 'Returns Back are added back into Net Profit.'}
          </p>
        </div>
      )}

      <div>
        <label className={labelClass}>Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Order ID or reason"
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
          {saving ? 'Saving...' : initial ? 'Update entry' : `Log ${type}`}
        </button>
      </div>
    </form>
  );
}

export function FinanceEtsy({
  currency,
  products,
  entries,
  onSaveProduct,
  onDeleteProduct,
  onSaveEntry,
  onDeleteEntry,
}: {
  currency: CurrencyCode;
  products: EtsyProduct[];
  entries: EtsyEntry[];
  onSaveProduct: (
    payload: Omit<EtsyProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSaveEntry: (
    payload: Omit<EtsyEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'overview' | 'products' | 'entries'>('overview');
  const [monthFilter, setMonthFilter] = useState('all');

  // Products state
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState('all');
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<EtsyProduct | null>(null);
  const [deletingProd, setDeletingProd] = useState<EtsyProduct | null>(null);
  const [detailPerf, setDetailPerf] = useState<EtsyProductPerformance | null>(null);

  // Entries state
  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | EtsyEntryType>('all');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EtsyEntry | null>(null);
  const [entryDefaultType, setEntryDefaultType] = useState<EtsyEntryType>('sale');
  const [deletingEntry, setDeletingEntry] = useState<EtsyEntry | null>(null);
  const [visibleCount, setVisibleCount] = useState(25);

  // Calculator modal
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcStart, setCalcStart] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [calcEnd, setCalcEnd] = useState(todayKey());

  const availableMonths = useMemo(
    () => getAvailableMonthsFromDates(entries.map((e) => e.date)),
    [entries]
  );

  const overviewEntries = useMemo(
    () =>
      monthFilter === 'all' ? entries : entries.filter((e) => e.date.startsWith(monthFilter)),
    [entries, monthFilter]
  );

  const overviewStats = useMemo(() => calculateEtsyStats(overviewEntries), [overviewEntries]);

  const topProducts = useMemo(
    () => computeEtsyProductPerformance(products, overviewEntries),
    [products, overviewEntries]
  );

  const lifetimePerf = useMemo(
    () => computeEtsyProductPerformance(products, entries),
    [products, entries]
  );

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) map.set(p.id, p.name);
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodCatFilter !== 'all' && (p.category || 'Other') !== prodCatFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.category || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, prodSearch, prodCatFilter]);

  const filteredEntries = useMemo(() => {
    const list =
      entryTypeFilter === 'all' ? entries : entries.filter((e) => e.type === entryTypeFilter);
    return list.slice().sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, entryTypeFilter]);

  const calcStats = useMemo(() => {
    const matched = entries.filter((e) =>
      isDateInBounds(e.date, { start: calcStart || null, end: calcEnd || null })
    );
    return calculateEtsyStats(matched);
  }, [entries, calcStart, calcEnd]);

  const applyCalcPreset = (preset: 'today' | '7d' | '30d' | 'month') => {
    const now = new Date();
    const t = format(now, 'yyyy-MM-dd');
    if (preset === 'today') {
      setCalcStart(t);
      setCalcEnd(t);
    } else if (preset === '7d') {
      setCalcStart(format(subDays(now, 6), 'yyyy-MM-dd'));
      setCalcEnd(t);
    } else if (preset === '30d') {
      setCalcStart(format(subDays(now, 29), 'yyyy-MM-dd'));
      setCalcEnd(t);
    } else {
      setCalcStart(format(startOfMonth(now), 'yyyy-MM-dd'));
      setCalcEnd(t);
    }
  };

  const openNewEntry = (tp: EtsyEntryType) => {
    setEditingEntry(null);
    setEntryDefaultType(tp);
    setEntryModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl text-ink flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#B67D62]" />
            Etsy sales & products
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Net profit formula: Gross Profit − Refunds + Returns Back.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setCalcOpen(true)} className={secondaryBtnClass}>
            <Calculator className="w-3.5 h-3.5" />
            Date calculator
          </button>
          <button
            type="button"
            onClick={() => openNewEntry('sale')}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            Log sale
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-sand/80 border border-line">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'products', label: `Products (${products.length})` },
            { id: 'entries', label: `Sales & Entries (${entries.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === tab.id ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs text-ink-muted">Performance snapshot</p>
            <select
              aria-label="Filter Etsy overview by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-full bg-card border border-line px-4 py-1.5 text-xs font-medium text-ink"
            >
              <option value="all">All Time</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="daybloom-card p-5">
              <p className="text-xs text-ink-muted">Total cost (I Pay)</p>
              <p className="font-editorial text-2xl text-ink tabular-nums mt-1 truncate">
                {formatMoney(overviewStats.totalCost, currency)}
              </p>
            </div>
            <div className="daybloom-card p-5">
              <p className="text-xs text-ink-muted">Net profit</p>
              <p
                className={`font-editorial text-2xl tabular-nums mt-1 truncate ${
                  overviewStats.netProfit < 0
                    ? 'text-[#B25C4F]'
                    : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                }`}
              >
                {formatMoney(overviewStats.netProfit, currency)}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                Gross {formatMoney(overviewStats.grossProfit, currency)} · −{formatMoney(overviewStats.totalRefunds, currency)} · +{formatMoney(overviewStats.totalReturns, currency)}
              </p>
            </div>
            <div className="daybloom-card p-5">
              <p className="text-xs text-ink-muted">Units sold</p>
              <p className="font-editorial text-2xl text-ink tabular-nums mt-1">
                {overviewStats.unitsSold}
              </p>
            </div>
            <div className="daybloom-card p-5">
              <p className="text-xs text-ink-muted">Total products</p>
              <p className="font-editorial text-2xl text-ink tabular-nums mt-1">
                {products.length}
              </p>
            </div>
          </div>

          <section className="daybloom-card overflow-hidden">
            <div className="p-6 pb-3 flex items-center justify-between">
              <h3 className="font-editorial text-xl text-ink">Top performing products</h3>
              <button
                type="button"
                onClick={() => setSubTab('products')}
                className="text-xs font-medium text-ink-muted hover:text-ink"
              >
                Manage products
              </button>
            </div>
            {topProducts.length === 0 ? (
              <div className="p-6 pt-0">
                <EmptyState
                  title="No Etsy activity yet"
                  description="Add a product or log your first sale, refund, or return to track net profits."
                  actionLabel="Log first sale"
                  onAction={() => openNewEntry('sale')}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead className="border-y border-line bg-cream/60 text-xs text-ink-muted">
                    <tr>
                      <th className="text-left font-medium px-6 py-3">Product</th>
                      <th className="text-right font-medium px-3 py-3">Units</th>
                      <th className="text-right font-medium px-3 py-3">Cost</th>
                      <th className="text-right font-medium px-3 py-3">Refunds</th>
                      <th className="text-right font-medium px-3 py-3">Returns</th>
                      <th className="text-right font-medium px-6 py-3">Net profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {topProducts.map((row) => (
                      <tr
                        key={row.productId}
                        onClick={() => setDetailPerf(row)}
                        className="hover:bg-sand/30 transition-colors cursor-pointer"
                      >
                        <td className="px-6 py-3">
                          <p className="font-medium text-ink">{row.name}</p>
                          <p className="text-[11px] text-ink-muted">{row.category}</p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">{row.unitsSold}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                          {formatMoney(row.totalCost, currency)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-[#9A4B3E] dark:text-[#E5A79D]">
                          {formatMoney(row.totalRefunds, currency)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-[#4D6D8C] dark:text-[#9AC0E0]">
                          {formatMoney(row.totalReturns, currency)}
                        </td>
                        <td
                          className={`px-6 py-3 text-right font-medium tabular-nums ${
                            row.netProfit < 0
                              ? 'text-[#B25C4F]'
                              : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                          }`}
                        >
                          {formatMoney(row.netProfit, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PRODUCTS */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Search products..."
                  className={`${inputClass} pl-10`}
                />
              </div>
              <select
                aria-label="Filter by product category"
                value={prodCatFilter}
                onChange={(e) => setProdCatFilter(e.target.value)}
                className={`${inputClass} w-auto`}
              >
                <option value="all">All categories</option>
                {ETSY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProd(null);
                setProdModalOpen(true);
              }}
              className={primaryBtnClass}
            >
              <Plus className="w-4 h-4" />
              Add product
            </button>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              title={products.length === 0 ? 'No Etsy products yet' : 'No matching products'}
              description="Add your shop listings to organize sales, cost, refunds, and lifetime profit per item."
              actionLabel={products.length === 0 ? 'Add product' : undefined}
              onAction={
                products.length === 0
                  ? () => {
                      setEditingProd(null);
                      setProdModalOpen(true);
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((p) => {
                const perf = lifetimePerf.find((lp) => lp.productId === p.id);
                return (
                  <div
                    key={p.id}
                    className="daybloom-card overflow-hidden flex flex-col hover:border-ink/25 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => perf && setDetailPerf(perf)}
                      className="h-36 w-full overflow-hidden border-b border-line block"
                    >
                      <ProductImage src={p.imageUrl} alt={p.name} />
                    </button>
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => perf && setDetailPerf(perf)}
                          className="text-left min-w-0"
                        >
                          <h3 className="font-editorial text-lg text-ink truncate">{p.name}</h3>
                          <p className="text-[11px] text-ink-muted">{p.category || 'Uncategorized'}</p>
                        </button>
                        <span className="shrink-0 rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-medium text-ink tabular-nums">
                          {perf?.unitsSold ?? 0} sold
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-line mt-auto">
                        <span className="text-ink-muted tabular-nums">
                          Net{' '}
                          <strong
                            className={
                              (perf?.netProfit ?? 0) < 0
                                ? 'text-[#B25C4F]'
                                : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                            }
                          >
                            {formatMoney(perf?.netProfit ?? 0, currency)}
                          </strong>
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProd(p);
                              setProdModalOpen(true);
                            }}
                            aria-label={`Edit ${p.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProd(p)}
                            aria-label={`Delete ${p.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SALES & ENTRIES */}
      {subTab === 'entries' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 p-1 rounded-2xl bg-sand/80 border border-line">
              {(['all', 'sale', 'refund', 'return'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setEntryTypeFilter(t);
                    setVisibleCount(25);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors ${
                    entryTypeFilter === t ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t === 'all' ? 'All' : `${t}s`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openNewEntry('refund')} className={secondaryBtnClass}>
                + Refund
              </button>
              <button type="button" onClick={() => openNewEntry('return')} className={secondaryBtnClass}>
                + Return
              </button>
              <button type="button" onClick={() => openNewEntry('sale')} className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                Sale
              </button>
            </div>
          </div>

          <section className="daybloom-card overflow-hidden">
            {filteredEntries.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No Etsy entries recorded"
                  description="Log sales, refunds, or return-back credits to track accurate net profit."
                  actionLabel="Log entry"
                  onAction={() => openNewEntry('sale')}
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] text-sm">
                    <thead className="border-b border-line bg-cream/60 text-xs text-ink-muted">
                      <tr>
                        <th className="text-left font-medium px-5 py-3">Date</th>
                        <th className="text-left font-medium px-3 py-3">Type</th>
                        <th className="text-left font-medium px-3 py-3">Product</th>
                        <th className="text-right font-medium px-3 py-3">Cost</th>
                        <th className="text-right font-medium px-3 py-3">Profit / Amount</th>
                        <th className="text-right font-medium px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredEntries.slice(0, visibleCount).map((e) => {
                        const prodLabel =
                          e.productId && productNameById.has(e.productId)
                            ? productNameById.get(e.productId)!
                            : 'Legacy / General';
                        return (
                          <tr key={e.id} className="hover:bg-sand/30 transition-colors">
                            <td className="px-5 py-3 text-ink-muted tabular-nums whitespace-nowrap">{e.date}</td>
                            <td className="px-3 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                  e.type === 'sale'
                                    ? 'bg-soft-green text-[#2F4D37] dark:text-[#CBE3CF]'
                                    : e.type === 'refund'
                                    ? 'bg-[#F8E7E4] text-[#7D3A30] dark:bg-[#422B27] dark:text-[#F5CEC7]'
                                    : 'bg-[#DCE7F0] text-[#2E4860] dark:bg-[#263542] dark:text-[#C5D8E9]'
                                }`}
                              >
                                {e.type}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <p className="text-ink font-medium">{prodLabel}</p>
                              {e.notes && <p className="text-[11px] text-ink-muted truncate max-w-[240px]">{e.notes}</p>}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                              {e.type === 'sale' ? formatMoney(e.cost || 0, currency) : '—'}
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-medium tabular-nums ${
                                e.type === 'refund'
                                  ? 'text-[#B25C4F]'
                                  : e.type === 'return'
                                  ? 'text-[#4D6D8C] dark:text-[#9AC0E0]'
                                  : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                              }`}
                            >
                              {e.type === 'sale'
                                ? formatMoney(e.profit || 0, currency)
                                : e.type === 'refund'
                                ? `-${formatMoney(e.amount || 0, currency)}`
                                : `+${formatMoney(e.amount || 0, currency)}`}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEntry(e);
                                    setEntryDefaultType(e.type);
                                    setEntryModalOpen(true);
                                  }}
                                  aria-label="Edit entry"
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-ink-muted hover:bg-sand hover:text-ink"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingEntry(e)}
                                  aria-label="Delete entry"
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

                {filteredEntries.length > visibleCount && (
                  <div className="p-4 border-t border-line text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + 25)}
                      className={secondaryBtnClass}
                    >
                      Load more ({filteredEntries.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProd ? 'Edit Etsy product' : 'New Etsy product'}
        maxWidth="max-w-md"
      >
        <ProductFormInner
          key={editingProd?.id || (prodModalOpen ? 'new' : 'closed')}
          initial={editingProd}
          onSave={async (payload, id) => {
            await onSaveProduct(payload, id);
            setProdModalOpen(false);
          }}
          onCancel={() => setProdModalOpen(false)}
        />
      </Modal>

      {/* Entry Modal */}
      <Modal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={editingEntry ? 'Edit Etsy entry' : `Log Etsy ${entryDefaultType}`}
        maxWidth="max-w-md"
      >
        <EntryFormInner
          key={`${entryModalOpen ? 'open' : 'closed'}_${editingEntry?.id || 'new'}_${entryDefaultType}`}
          initial={editingEntry}
          defaultType={entryDefaultType}
          products={products}
          currency={currency}
          onSave={async (payload, id) => {
            await onSaveEntry(payload, id);
            setEntryModalOpen(false);
          }}
          onCancel={() => setEntryModalOpen(false)}
        />
      </Modal>

      {/* Product Details Modal */}
      <Modal
        open={Boolean(detailPerf)}
        onClose={() => setDetailPerf(null)}
        title={detailPerf?.name || 'Product details'}
        description={detailPerf?.category}
        maxWidth="max-w-xl"
      >
        {detailPerf && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-cream/70 border border-line p-3.5 text-center">
                <p className="text-[11px] text-ink-muted">Units sold</p>
                <p className="font-editorial text-2xl text-ink tabular-nums">{detailPerf.unitsSold}</p>
              </div>
              <div className="rounded-xl bg-cream/70 border border-line p-3.5 text-center">
                <p className="text-[11px] text-ink-muted">Total cost</p>
                <p className="font-editorial text-2xl text-ink tabular-nums">
                  {formatMoney(detailPerf.totalCost, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-cream/70 border border-line p-3.5 text-center">
                <p className="text-[11px] text-ink-muted">Net profit</p>
                <p
                  className={`font-editorial text-2xl tabular-nums ${
                    detailPerf.netProfit < 0
                      ? 'text-[#B25C4F]'
                      : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                  }`}
                >
                  {formatMoney(detailPerf.netProfit, currency)}
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              <p className="text-xs font-medium text-ink">Entry history ({detailPerf.entries.length})</p>
              {detailPerf.entries.length === 0 ? (
                <p className="text-xs text-ink-muted py-4 text-center">No sales, refunds, or returns yet.</p>
              ) : (
                detailPerf.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 text-xs py-2 border-b border-line last:border-0"
                  >
                    <div>
                      <span className="font-medium capitalize text-ink">{entry.type}</span>
                      <span className="text-ink-muted tabular-nums ml-2">{entry.date}</span>
                      {entry.notes && <p className="text-ink-muted mt-0.5">{entry.notes}</p>}
                    </div>
                    <span className="tabular-nums font-medium text-ink">
                      {entry.type === 'sale'
                        ? `Cost ${formatMoney(entry.cost || 0, currency)} · Profit ${formatMoney(entry.profit || 0, currency)}`
                        : entry.type === 'refund'
                        ? `-${formatMoney(entry.amount || 0, currency)}`
                        : `+${formatMoney(entry.amount || 0, currency)}`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Date Range Calculator Modal */}
      <Modal
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        title="Etsy date range calculator"
        description="Calculate Cost I Pay, Gross Profit, Refunds, Returns Back, and Net Profit for any range."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 days' },
                { id: '30d', label: '30 days' },
                { id: 'month', label: 'This month' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyCalcPreset(p.id)}
                className="px-3 py-1 rounded-full bg-sand text-xs font-medium text-ink hover:opacity-85"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Start date</label>
              <input
                type="date"
                value={calcStart}
                onChange={(e) => setCalcStart(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>End date</label>
              <input
                type="date"
                value={calcEnd}
                onChange={(e) => setCalcEnd(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-cream/75 border border-line p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Sales count</span>
              <span className="font-medium text-ink tabular-nums">{calcStats.unitsSold}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Total cost (I Pay)</span>
              <span className="font-medium text-ink tabular-nums">
                {formatMoney(calcStats.totalCost, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Gross profit</span>
              <span className="font-medium text-[#3F6B4B] dark:text-[#98C2A2] tabular-nums">
                {formatMoney(calcStats.grossProfit, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Refunds (−)</span>
              <span className="font-medium text-[#B25C4F] tabular-nums">
                -{formatMoney(calcStats.totalRefunds, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Returns back (+)</span>
              <span className="font-medium text-[#4D6D8C] dark:text-[#9AC0E0] tabular-nums">
                +{formatMoney(calcStats.totalReturns, currency)}
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-line">
              <span className="font-medium text-ink">Net profit</span>
              <span
                className={`font-editorial text-2xl tabular-nums ${
                  calcStats.netProfit < 0
                    ? 'text-[#B25C4F]'
                    : 'text-[#3F6B4B] dark:text-[#98C2A2]'
                }`}
              >
                {formatMoney(calcStats.netProfit, currency)}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingProd)}
        onClose={() => setDeletingProd(null)}
        title="Delete product?"
        message={`Delete "${deletingProd?.name}"? Existing sales entries will be preserved under Legacy / General.`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingProd) await onDeleteProduct(deletingProd.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        title="Delete Etsy entry?"
        message={`Remove this ${deletingEntry?.type} entry from ${deletingEntry?.date}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deletingEntry) await onDeleteEntry(deletingEntry.id);
        }}
      />
    </div>
  );
}

import { format, startOfMonth, startOfYear, subDays } from 'date-fns';
import type {
  Budget,
  EtsyEntry,
  EtsyProduct,
  FinanceAccount,
  SavingsGoal,
  SavingsGoalStatus,
  Transaction,
} from './types';

export type DateRangePreset =
  | 'today'
  | '7days'
  | '14days'
  | '30days'
  | 'thisMonth'
  | 'thisYear'
  | 'allTime'
  | 'custom';

export interface DateBounds {
  start: string | null;
  end: string | null;
}

export interface AccountBalanceStats {
  id: string;
  name: string;
  color: string;
  balance: number;
  income: number;
  expense: number;
  transferIn: number;
  transferOut: number;
  txCount: number;
}

export interface CombinedBalanceSummary {
  byAccount: Record<string, AccountBalanceStats>;
  list: AccountBalanceStats[];
  unassigned: AccountBalanceStats | null;
  combined: {
    balance: number;
    income: number;
    expense: number;
    net: number;
    txCount: number;
  };
}

export interface MethodBreakdownRow {
  method: string;
  income: number;
  expense: number;
  net: number;
  count: number;
}

export interface SourceBreakdownRow {
  name: string;
  total: number;
  count: number;
  avg: number;
}

export interface BudgetRowProgress {
  budget: Budget;
  spent: number;
  remaining: number;
  pct: number;
  status: 'on_track' | 'warning' | 'over';
}

export interface BudgetSummary {
  rows: BudgetRowProgress[];
  totalLimit: number;
  totalSpent: number;
  remaining: number;
  pct: number;
  status: 'on_track' | 'warning' | 'over';
}

export interface EtsyStats {
  totalCost: number;
  grossProfit: number;
  totalRefunds: number;
  totalReturns: number;
  netProfit: number;
  unitsSold: number;
  refundCount: number;
  returnCount: number;
  entryCount: number;
}

export interface EtsyProductPerformance extends EtsyStats {
  productId: string;
  name: string;
  category: string;
  imageUrl?: string;
  isLegacy: boolean;
  entries: EtsyEntry[];
}

export function roundMoney(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export function getDateRangeBounds(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): DateBounds {
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');

  switch (preset) {
    case 'today':
      return { start: todayStr, end: todayStr };
    case '7days':
      return { start: format(subDays(now, 6), 'yyyy-MM-dd'), end: todayStr };
    case '14days':
      return { start: format(subDays(now, 13), 'yyyy-MM-dd'), end: todayStr };
    case '30days':
      return { start: format(subDays(now, 29), 'yyyy-MM-dd'), end: todayStr };
    case 'thisMonth':
      return { start: format(startOfMonth(now), 'yyyy-MM-dd'), end: todayStr };
    case 'thisYear':
      return { start: format(startOfYear(now), 'yyyy-MM-dd'), end: todayStr };
    case 'custom':
      return {
        start: customStart && customStart.trim() ? customStart : null,
        end: customEnd && customEnd.trim() ? customEnd : null,
      };
    case 'allTime':
    default:
      return { start: null, end: null };
  }
}

export function isDateInBounds(dateStr: string, bounds: DateBounds): boolean {
  if (!dateStr) return false;
  if (bounds.start && dateStr < bounds.start) return false;
  if (bounds.end && dateStr > bounds.end) return false;
  return true;
}

export function filterTransactionsByDateRange(
  txs: Transaction[],
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): Transaction[] {
  if (preset === 'allTime') return txs;
  const bounds = getDateRangeBounds(preset, customStart, customEnd);
  return txs.filter((t) => isDateInBounds(t.date, bounds));
}

export function filterTransactionsForAccount(
  txs: Transaction[],
  accountId: string
): Transaction[] {
  if (accountId === 'all') return txs;
  if (accountId === 'unassigned') {
    return txs.filter((t) => !t.accountId);
  }
  return txs.filter((t) => t.accountId === accountId || t.transferToAccountId === accountId);
}

export function calculateAccountBalances(
  accounts: FinanceAccount[],
  transactions: Transaction[]
): CombinedBalanceSummary {
  const byAccount: Record<string, AccountBalanceStats> = {};
  for (const acc of accounts) {
    byAccount[acc.id] = {
      id: acc.id,
      name: acc.name,
      color: acc.color || '#789783',
      balance: 0,
      income: 0,
      expense: 0,
      transferIn: 0,
      transferOut: 0,
      txCount: 0,
    };
  }

  let unassigned: AccountBalanceStats | null = null;
  const ensureUnassigned = () => {
    if (!unassigned) {
      unassigned = {
        id: 'unassigned',
        name: 'Unassigned',
        color: '#8C7B61',
        balance: 0,
        income: 0,
        expense: 0,
        transferIn: 0,
        transferOut: 0,
        txCount: 0,
      };
    }
    return unassigned;
  };

  let combinedIncome = 0;
  let combinedExpense = 0;

  for (const tx of transactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'income') {
      const target = tx.accountId && byAccount[tx.accountId] ? byAccount[tx.accountId] : ensureUnassigned();
      target.balance += amt;
      target.income += amt;
      target.txCount += 1;
      combinedIncome += amt;
    } else if (tx.type === 'expense') {
      const target = tx.accountId && byAccount[tx.accountId] ? byAccount[tx.accountId] : ensureUnassigned();
      target.balance -= amt;
      target.expense += amt;
      target.txCount += 1;
      combinedExpense += amt;
    } else if (tx.type === 'transfer') {
      // Transfers shift funds between accounts without inflating combined income/expense totals
      const src = tx.accountId && byAccount[tx.accountId] ? byAccount[tx.accountId] : ensureUnassigned();
      const dst =
        tx.transferToAccountId && byAccount[tx.transferToAccountId]
          ? byAccount[tx.transferToAccountId]
          : ensureUnassigned();
      src.balance -= amt;
      src.transferOut += amt;
      src.txCount += 1;
      dst.balance += amt;
      dst.transferIn += amt;
      if (dst.id !== src.id) {
        dst.txCount += 1;
      }
    }
  }

  const list = Object.values(byAccount).map((a) => ({
    ...a,
    balance: roundMoney(a.balance),
    income: roundMoney(a.income),
    expense: roundMoney(a.expense),
    transferIn: roundMoney(a.transferIn),
    transferOut: roundMoney(a.transferOut),
  }));

  const normalizedUnassigned = unassigned
    ? {
        ...(unassigned as AccountBalanceStats),
        balance: roundMoney((unassigned as AccountBalanceStats).balance),
        income: roundMoney((unassigned as AccountBalanceStats).income),
        expense: roundMoney((unassigned as AccountBalanceStats).expense),
        transferIn: roundMoney((unassigned as AccountBalanceStats).transferIn),
        transferOut: roundMoney((unassigned as AccountBalanceStats).transferOut),
      }
    : null;

  const totalBalance = roundMoney(
    list.reduce((s, a) => s + a.balance, 0) + (normalizedUnassigned?.balance ?? 0)
  );
  const inc = roundMoney(combinedIncome);
  const exp = roundMoney(combinedExpense);

  return {
    byAccount: list.reduce<Record<string, AccountBalanceStats>>((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {}),
    list,
    unassigned: normalizedUnassigned,
    combined: {
      balance: totalBalance,
      income: inc,
      expense: exp,
      net: roundMoney(inc - exp),
      txCount: transactions.length,
    },
  };
}

export function getPaymentMethodBreakdown(
  transactions: Transaction[],
  accountFilter: string
): MethodBreakdownRow[] {
  const map = new Map<string, MethodBreakdownRow>();
  const ensure = (method: string) => {
    let row = map.get(method);
    if (!row) {
      row = { method, income: 0, expense: 0, net: 0, count: 0 };
      map.set(method, row);
    }
    return row;
  };

  for (const tx of transactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'transfer') {
      if (accountFilter === 'all') continue;
      if (tx.accountId === accountFilter) {
        const row = ensure('Transfers');
        row.expense += amt;
        row.net -= amt;
        row.count += 1;
      }
      if (tx.transferToAccountId === accountFilter) {
        const row = ensure('Transfers');
        row.income += amt;
        row.net += amt;
        row.count += 1;
      }
      continue;
    }

    if (accountFilter === 'unassigned' && tx.accountId) continue;
    if (accountFilter !== 'all' && accountFilter !== 'unassigned' && tx.accountId !== accountFilter) {
      continue;
    }

    const method = (tx.paymentMethod || 'Other').trim() || 'Other';
    const row = ensure(method);
    if (tx.type === 'income') {
      row.income += amt;
      row.net += amt;
    } else {
      row.expense += amt;
      row.net -= amt;
    }
    row.count += 1;
  }

  return Array.from(map.values())
    .map((r) => ({
      ...r,
      income: roundMoney(r.income),
      expense: roundMoney(r.expense),
      net: roundMoney(r.net),
    }))
    .sort((a, b) => Math.abs(b.income + b.expense) - Math.abs(a.income + a.expense));
}

export function computeRunningBalanceHistory(
  transactions: Transaction[],
  accountFilter: string
): Array<{ date: string; balance: number; income: number; expense: number }> {
  const relevant = filterTransactionsForAccount(transactions, accountFilter)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const byDate = new Map<string, { delta: number; income: number; expense: number }>();

  for (const tx of relevant) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    const entry = byDate.get(tx.date) || { delta: 0, income: 0, expense: 0 };
    if (tx.type === 'income') {
      entry.delta += amt;
      entry.income += amt;
    } else if (tx.type === 'expense') {
      entry.delta -= amt;
      entry.expense += amt;
    } else if (tx.type === 'transfer' && accountFilter !== 'all') {
      if (tx.accountId === accountFilter) {
        entry.delta -= amt;
      }
      if (tx.transferToAccountId === accountFilter) {
        entry.delta += amt;
      }
    }
    byDate.set(tx.date, entry);
  }

  let running = 0;
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => {
      running = roundMoney(running + vals.delta);
      return {
        date,
        balance: running,
        income: roundMoney(vals.income),
        expense: roundMoney(vals.expense),
      };
    });
}

export function computeSourceBreakdown(
  transactions: Transaction[],
  type: 'income' | 'expense'
): SourceBreakdownRow[] {
  const map = new Map<string, { name: string; total: number; count: number }>();
  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const name = tx.description.trim() || 'Untitled';
    const key = name.toLowerCase();
    const cur = map.get(key) || { name, total: 0, count: 0 };
    cur.total += Math.max(0, Number(tx.amount) || 0);
    cur.count += 1;
    map.set(key, cur);
  }
  return Array.from(map.values())
    .map((r) => ({
      name: r.name,
      total: roundMoney(r.total),
      count: r.count,
      avg: roundMoney(r.count > 0 ? r.total / r.count : 0),
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeMonthlySummary(
  transactions: Transaction[]
): Array<{ month: string; income: number; expense: number; net: number; savingsRate: number }> {
  const map = new Map<string, { month: string; income: number; expense: number }>();
  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const m = tx.date.slice(0, 7);
    if (!m) continue;
    const row = map.get(m) || { month: m, income: 0, expense: 0 };
    if (tx.type === 'income') row.income += tx.amount;
    else if (tx.type === 'expense') row.expense += tx.amount;
    map.set(m, row);
  }
  return Array.from(map.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((r) => {
      const income = roundMoney(r.income);
      const expense = roundMoney(r.expense);
      const net = roundMoney(income - expense);
      const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
      return { month: r.month, income, expense, net, savingsRate };
    });
}

export function calculateBudgetProgress(
  budgets: Budget[],
  transactions: Transaction[],
  monthStr: string
): BudgetSummary {
  const monthBudgets = budgets.filter((b) => b.month === monthStr);
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(monthStr)
  );

  const rows: BudgetRowProgress[] = monthBudgets
    .map((budget) => {
      const catLower = budget.category.trim().toLowerCase();
      const spent = roundMoney(
        monthExpenses
          .filter((t) => t.category.trim().toLowerCase() === catLower)
          .reduce((s, t) => s + t.amount, 0)
      );
      const remaining = roundMoney(budget.limitAmount - spent);
      const pct = budget.limitAmount > 0 ? Math.round((spent / budget.limitAmount) * 100) : 0;
      const status: 'on_track' | 'warning' | 'over' =
        pct > 100 ? 'over' : pct >= 85 ? 'warning' : 'on_track';
      return { budget, spent, remaining, pct, status };
    })
    .sort((a, b) => b.pct - a.pct);

  const totalLimit = roundMoney(rows.reduce((s, r) => s + r.budget.limitAmount, 0));
  const totalSpent = roundMoney(rows.reduce((s, r) => s + r.spent, 0));
  const remaining = roundMoney(totalLimit - totalSpent);
  const pct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
  const status: 'on_track' | 'warning' | 'over' =
    pct > 100 ? 'over' : pct >= 85 ? 'warning' : 'on_track';

  return { rows, totalLimit, totalSpent, remaining, pct, status };
}

export function deriveGoalStatus(goal: Pick<SavingsGoal, 'currentAmount' | 'targetAmount' | 'status'>): SavingsGoalStatus {
  const reached = goal.currentAmount >= Math.max(1, goal.targetAmount);
  if (goal.status === 'achieved' && reached) return 'achieved';
  if (reached) return 'ready';
  return 'saving';
}

export function calculateEtsyStats(entries: EtsyEntry[]): EtsyStats {
  let totalCost = 0;
  let grossProfit = 0;
  let totalRefunds = 0;
  let totalReturns = 0;
  let unitsSold = 0;
  let refundCount = 0;
  let returnCount = 0;

  for (const e of entries) {
    if (e.type === 'sale') {
      totalCost += Number(e.cost) || 0;
      grossProfit += Number(e.profit) || 0;
      unitsSold += 1;
    } else if (e.type === 'refund') {
      totalRefunds += Number(e.amount) || 0;
      refundCount += 1;
    } else if (e.type === 'return') {
      totalReturns += Number(e.amount) || 0;
      returnCount += 1;
    }
  }

  // Exact formula from budget.html: netProfit = grossProfit - totalRefunds + totalReturns
  const netProfit = grossProfit - totalRefunds + totalReturns;

  return {
    totalCost: roundMoney(totalCost),
    grossProfit: roundMoney(grossProfit),
    totalRefunds: roundMoney(totalRefunds),
    totalReturns: roundMoney(totalReturns),
    netProfit: roundMoney(netProfit),
    unitsSold,
    refundCount,
    returnCount,
    entryCount: entries.length,
  };
}

export function computeEtsyProductPerformance(
  products: EtsyProduct[],
  entries: EtsyEntry[]
): EtsyProductPerformance[] {
  const productMap = new Map<string, EtsyProduct>();
  for (const p of products) {
    productMap.set(p.id, p);
  }

  const buckets = new Map<string, EtsyEntry[]>();
  for (const e of entries) {
    const key = e.productId && productMap.has(e.productId) ? e.productId : 'legacy';
    const arr = buckets.get(key) || [];
    arr.push(e);
    buckets.set(key, arr);
  }

  const results: EtsyProductPerformance[] = [];
  for (const p of products) {
    const pEntries = (buckets.get(p.id) || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const stats = calculateEtsyStats(pEntries);
    results.push({
      productId: p.id,
      name: p.name,
      category: p.category || 'Uncategorized',
      imageUrl: p.imageUrl,
      isLegacy: false,
      entries: pEntries,
      ...stats,
    });
  }

  const legacyEntries = (buckets.get('legacy') || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  if (legacyEntries.length > 0) {
    const stats = calculateEtsyStats(legacyEntries);
    results.push({
      productId: 'legacy',
      name: 'Legacy / General (No Product)',
      category: 'General',
      isLegacy: true,
      entries: legacyEntries,
      ...stats,
    });
  }

  return results.sort((a, b) => b.netProfit - a.netProfit || b.unitsSold - a.unitsSold);
}

export function getAvailableMonthsFromDates(dates: string[]): string[] {
  const set = new Set<string>();
  for (const d of dates) {
    if (d && d.length >= 7) {
      set.add(d.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getAccountDisplayName(
  accountId: string | undefined,
  accounts: FinanceAccount[]
): string {
  if (!accountId) return 'Unassigned';
  const match = accounts.find((a) => a.id === accountId);
  return match ? match.name : 'Removed account';
}

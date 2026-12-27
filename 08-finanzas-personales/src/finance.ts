import type { Transaction } from './types';

export const TRANSACTIONS_STORAGE_KEY = 'finance-transactions';

export function formatCategoryLabel(name: unknown, percent: unknown) {
  const normalizedPercent = typeof percent === 'number' && Number.isFinite(percent) ? percent : 0;
  return `${String(name ?? '')} ${(normalizedPercent * 100).toFixed(0)}%`;
}

export function calculateTotals(transactions: Transaction[]) {
  return transactions.reduce(
    (totals, transaction) => {
      if (transaction.type === 'income') totals.income += transaction.amount;
      else totals.expenses += transaction.amount;
      return totals;
    },
    { income: 0, expenses: 0 },
  );
}

export function loadTransactions(storage: Pick<Storage, 'getItem'>): Transaction[] | null {
  const saved = storage.getItem(TRANSACTIONS_STORAGE_KEY);
  if (!saved) return null;

  try {
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed as Transaction[] : null;
  } catch {
    return null;
  }
}

export function saveTransactions(storage: Pick<Storage, 'setItem'>, transactions: Transaction[]) {
  storage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(transactions));
}

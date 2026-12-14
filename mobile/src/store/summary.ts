import { useMemo } from 'react';
import { useAppSelector } from './index';
import { monthRange } from '../lib/format';
import type { Budget, Transaction } from '../types';

export interface MonthSummary {
  income: number;
  expense: number;
  balance: number;
  transactions: Transaction[];
  byCategory: { category: string; total: number }[];
  daily: { day: number; income: number; expense: number }[];
  budgets: (Budget & { spent: number; percent: number })[];
}

/**
 * All dashboard numbers are computed on the phone from local data,
 * so the dashboard works offline and updates instantly after an edit.
 */
export function computeSummary(all: Transaction[], budgets: Budget[], year: number, month: number): MonthSummary {
  const { from, to } = monthRange(year, month);
  const transactions = all.filter((t) => t.date >= from && t.date < to);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, income: 0, expense: 0 }));
  const cat = new Map<string, number>();
  let income = 0;
  let expense = 0;

  for (const t of transactions) {
    const day = new Date(t.date).getDate() - 1;
    if (t.type === 'income') {
      income += t.amount;
      daily[day].income += t.amount;
    } else {
      expense += t.amount;
      daily[day].expense += t.amount;
      cat.set(t.category, (cat.get(t.category) ?? 0) + t.amount);
    }
  }

  return {
    income,
    expense,
    balance: income - expense,
    transactions,
    byCategory: [...cat.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
    daily,
    budgets: budgets.map((b) => {
      const spent = cat.get(b.category) ?? 0;
      return { ...b, spent, percent: b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0 };
    }),
  };
}

export function useMonthSummary(year: number, month: number) {
  const transactions = useAppSelector((s) => s.data.transactions);
  const budgets = useAppSelector((s) => s.data.budgets);
  return useMemo(() => computeSummary(transactions, budgets, year, month), [transactions, budgets, year, month]);
}

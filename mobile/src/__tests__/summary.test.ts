import { computeSummary } from '../store/summary';
import type { Budget, Transaction } from '../types';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime();

let n = 0;
const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: `t${++n}`,
  type: 'expense',
  amount: 100,
  category: 'Food',
  note: '',
  date: at(2026, 11, 10),
  createdAt: 0,
  updatedAt: 0,
  deleted: false,
  ...overrides,
});

const budget = (category: string, limit: number): Budget => ({
  id: `b-${category}`, category, limit, createdAt: 0, updatedAt: 0, deleted: false,
});

describe('computeSummary (dashboard math, runs offline on the phone)', () => {
  const data = [
    tx({ type: 'income', amount: 50000, category: 'Salary', date: at(2026, 11, 1) }),
    tx({ amount: 300, category: 'Food', date: at(2026, 11, 10) }),
    tx({ amount: 200, category: 'Food', date: at(2026, 11, 10, 22) }),
    tx({ amount: 1200, category: 'Transport', date: at(2026, 11, 31, 23) }),
    tx({ amount: 999, category: 'Food', date: at(2027, 0, 1, 0) }), // next month: excluded
    tx({ amount: 999, category: 'Food', date: at(2026, 10, 30, 23) }), // previous month: excluded
  ];

  const s = computeSummary(data, [budget('Food', 400), budget('Rent', 15000)], 2026, 11);

  it('totals income, expense and balance for the month only', () => {
    expect(s.income).toBe(50000);
    expect(s.expense).toBe(1700);
    expect(s.balance).toBe(48300);
    expect(s.transactions).toHaveLength(4);
  });

  it('splits expenses by category, biggest first', () => {
    expect(s.byCategory).toEqual([
      { category: 'Transport', total: 1200 },
      { category: 'Food', total: 500 },
    ]);
  });

  it('builds one bar per day of the month', () => {
    expect(s.daily).toHaveLength(31);
    expect(s.daily[0]).toEqual({ day: 1, income: 50000, expense: 0 });
    expect(s.daily[9]).toEqual({ day: 10, income: 0, expense: 500 });
    expect(s.daily[30]).toEqual({ day: 31, income: 0, expense: 1200 });
  });

  it('calculates budget usage, including over-budget and unused budgets', () => {
    expect(s.budgets).toEqual([
      expect.objectContaining({ category: 'Food', spent: 500, percent: 125 }),
      expect.objectContaining({ category: 'Rent', spent: 0, percent: 0 }),
    ]);
  });

  it('handles February in a non-leap year', () => {
    expect(computeSummary([], [], 2027, 1).daily).toHaveLength(28);
  });
});

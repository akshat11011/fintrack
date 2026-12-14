export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export const EXPENSE_CATEGORIES = [
  'Food', 'Transport', 'Shopping', 'Bills', 'Rent', 'Health', 'Entertainment', 'Education', 'EMI', 'Other',
];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gift', 'Other'];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#f97316', Transport: '#3b82f6', Shopping: '#ec4899', Bills: '#eab308', Rent: '#8b5cf6',
  Health: '#10b981', Entertainment: '#f43f5e', Education: '#06b6d4', EMI: '#6366f1', Other: '#94a3b8',
  Salary: '#22c55e', Freelance: '#14b8a6', Investments: '#0ea5e9', Gift: '#d946ef',
};

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
export const formatMoney = (n: number) => inr.format(n);

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Start (inclusive) and end (exclusive) of a month in local time, as ms. month is 0-11. */
export function monthRange(year: number, month: number) {
  return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
}

export const monthLabel = (year: number, month: number) =>
  new Date(year, month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/** "2026-12-14" for <input type="date"> in local time. */
export function toDateInput(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateInput(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime(); // noon avoids time-zone edge cases
}

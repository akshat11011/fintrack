export const EXPENSE_CATEGORIES = [
  'Food', 'Transport', 'Shopping', 'Bills', 'Rent', 'Health', 'Entertainment', 'Education', 'EMI', 'Other',
];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gift', 'Other'];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#f97316', Transport: '#3b82f6', Shopping: '#ec4899', Bills: '#eab308', Rent: '#8b5cf6',
  Health: '#10b981', Entertainment: '#f43f5e', Education: '#06b6d4', EMI: '#6366f1', Other: '#94a3b8',
  Salary: '#22c55e', Freelance: '#14b8a6', Investments: '#0ea5e9', Gift: '#d946ef',
};

export const CATEGORY_ICONS: Record<string, string> = {
  Food: 'fast-food', Transport: 'car', Shopping: 'bag-handle', Bills: 'receipt', Rent: 'home',
  Health: 'medkit', Entertainment: 'film', Education: 'school', EMI: 'card', Other: 'ellipsis-horizontal',
  Salary: 'briefcase', Freelance: 'laptop', Investments: 'trending-up', Gift: 'gift',
};

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
export const formatMoney = (n: number) => inr.format(n);

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Start (inclusive) and end (exclusive) of a month in local time. month is 0-11. */
export function monthRange(year: number, month: number) {
  return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
}

export const monthLabel = (year: number, month: number) =>
  new Date(year, month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

export const startOfDay = (ms: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

export function relativeDay(ms: number) {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(ms)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return formatDate(ms);
}

export function timeAgo(ms: number | null) {
  if (!ms) return 'never';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return formatDate(ms);
}

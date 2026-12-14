export type TxType = 'income' | 'expense';

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  category: string;
  note: string;
  date: number; // ms since epoch
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

export type TransactionInput = Pick<Transaction, 'type' | 'amount' | 'category' | 'note' | 'date'>;

export interface Budget {
  id: string;
  category: string;
  limit: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface Summary {
  income: number;
  expense: number;
  balance: number;
  transactionCount: number;
  byCategory: { category: string; total: number }[];
  daily: { day: string; income: number; expense: number }[];
  budgets: { id: string; category: string; limit: number; spent: number; percent: number }[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

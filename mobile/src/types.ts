export type TxType = 'income' | 'expense';

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
}

/** Same shape as the server, so records can be synced without conversion. */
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

export interface Budget {
  id: string;
  category: string;
  limit: number;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

export type TransactionInput = Pick<Transaction, 'type' | 'amount' | 'category' | 'note' | 'date'>;

export interface AuthResponse {
  token: string;
  user: User;
}

import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { API_URL } from '../lib/format';
import { getSocketId } from '../lib/socket';
import { loggedOut } from './authSlice';
import type { AuthResponse, Budget, Paginated, Summary, Transaction, TransactionInput, User } from '../types';

/**
 * RTK Query handles fetching, caching, loading states and re-fetching.
 * Mutations "invalidate" tags, and every query that "provides" that tag re-fetches automatically,
 * so the dashboard updates by itself after you add a transaction.
 */
const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${API_URL}/api`,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth: { token: string | null } }).auth.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const socketId = getSocketId();
    if (socketId) headers.set('x-socket-id', socketId);
    return headers;
  },
});

// Log out automatically when the token expires.
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  if (result.error?.status === 401) api.dispatch(loggedOut());
  return result;
};

export interface TxQuery {
  from?: number;
  to?: number;
  type?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Transactions', 'Budgets', 'Summary'],
  endpoints: (b) => ({
    register: b.mutation<AuthResponse, { name: string; email: string; password: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    login: b.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    me: b.query<{ user: User }, void>({ query: () => '/auth/me' }),

    getTransactions: b.query<Paginated<Transaction>, TxQuery>({
      query: (params) => ({ url: '/transactions', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) }),
      providesTags: ['Transactions'],
    }),
    addTransaction: b.mutation<Transaction, TransactionInput>({
      query: (body) => ({ url: '/transactions', method: 'POST', body }),
      invalidatesTags: ['Transactions', 'Summary'],
    }),
    updateTransaction: b.mutation<Transaction, TransactionInput & { id: string }>({
      query: ({ id, ...body }) => ({ url: `/transactions/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Transactions', 'Summary'],
    }),
    deleteTransaction: b.mutation<void, string>({
      query: (id) => ({ url: `/transactions/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Transactions', 'Summary'],
    }),

    getBudgets: b.query<{ items: Budget[] }, void>({ query: () => '/budgets', providesTags: ['Budgets'] }),
    addBudget: b.mutation<Budget, { category: string; limit: number }>({
      query: (body) => ({ url: '/budgets', method: 'POST', body }),
      invalidatesTags: ['Budgets', 'Summary'],
    }),
    updateBudget: b.mutation<Budget, { id: string; category: string; limit: number }>({
      query: ({ id, ...body }) => ({ url: `/budgets/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Budgets', 'Summary'],
    }),
    deleteBudget: b.mutation<void, string>({
      query: (id) => ({ url: `/budgets/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Budgets', 'Summary'],
    }),

    getSummary: b.query<Summary, { from: number; to: number; tz: string }>({
      query: (params) => ({ url: '/stats/summary', params }),
      providesTags: ['Summary'],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useGetTransactionsQuery,
  useAddTransactionMutation,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
  useGetBudgetsQuery,
  useAddBudgetMutation,
  useUpdateBudgetMutation,
  useDeleteBudgetMutation,
  useGetSummaryQuery,
} = api;

/** Turn an RTK Query error into a message for the UI. */
export function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'data' in err) {
    const data = (err as { data?: { message?: string } }).data;
    if (data?.message) return data.message;
  }
  if (err && typeof err === 'object' && 'status' in err && (err as { status: unknown }).status === 'FETCH_ERROR') {
    return 'Cannot reach the server. Is the backend running?';
  }
  return 'Something went wrong';
}

import { configureStore } from '@reduxjs/toolkit';
import * as repo from '../db/repo';
import { notifyBudget } from '../lib/notifications';
import { saveTransaction } from '../store/actions';
import { authSlice, dataSlice, onlineChanged, settingsSlice, syncSlice } from '../store/slices';
import type { Budget, Transaction } from '../types';

// In-memory fake of the SQLite repo so the real thunks can run in a test.
jest.mock('../db/repo', () => {
  const state = { transactions: [] as Transaction[], budgets: [] as Budget[] };
  return {
    __state: state,
    getTransactions: jest.fn(async () => state.transactions.filter((t) => !t.deleted)),
    getBudgets: jest.fn(async () => state.budgets),
    countDirty: jest.fn(async () => 0),
    findTransaction: jest.fn(async (id: string) => state.transactions.find((t) => t.id === id) ?? null),
    writeTransaction: jest.fn(async (t: Transaction) => {
      state.transactions = [...state.transactions.filter((x) => x.id !== t.id), t];
    }),
  };
});
jest.mock('../lib/notifications', () => ({ notifyBudget: jest.fn(async () => undefined) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${Math.random()}` }));
jest.mock('../sync/realtime', () => ({ getSocketId: () => undefined, connectRealtime: jest.fn(), disconnectRealtime: jest.fn() }));
jest.mock('../lib/secure', () => ({}));
jest.mock('../lib/api', () => ({ request: jest.fn(), ApiError: class extends Error {} }));

const fakeDb = (repo as unknown as { __state: { transactions: Transaction[]; budgets: Budget[] } }).__state;
const mockNotify = notifyBudget as jest.MockedFunction<typeof notifyBudget>;

function makeStore() {
  const store = configureStore({
    reducer: { auth: authSlice.reducer, data: dataSlice.reducer, sync: syncSlice.reducer, settings: settingsSlice.reducer },
  });
  store.dispatch(onlineChanged(false)); // offline, so the thunk doesn't try to sync
  return store;
}

const food = (amount: number) => ({ type: 'expense' as const, amount, category: 'Food', note: '', date: Date.now() });

beforeEach(() => {
  fakeDb.transactions = [];
  fakeDb.budgets = [{ id: 'b1', category: 'Food', limit: 1000, createdAt: 0, updatedAt: 0, deleted: false }];
  mockNotify.mockClear();
});

it('notifies when spending crosses 80% of a budget', async () => {
  const store = makeStore();
  await store.dispatch(saveTransaction(food(500)));
  expect(mockNotify).not.toHaveBeenCalled(); // 50%

  await store.dispatch(saveTransaction(food(350))); // 85%
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledWith('Food', 850, 1000);
});

it('does not repeat the 80% alert, but alerts again when crossing 100%', async () => {
  const store = makeStore();
  await store.dispatch(saveTransaction(food(850))); // crosses 80%
  await store.dispatch(saveTransaction(food(50))); // 90%: no new alert
  await store.dispatch(saveTransaction(food(200))); // 110%: crosses 100%
  expect(mockNotify.mock.calls.map((c) => c[1])).toEqual([850, 1100]);
});

it('ignores income and categories without a budget', async () => {
  const store = makeStore();
  await store.dispatch(saveTransaction({ ...food(5000), type: 'income', category: 'Salary' }));
  await store.dispatch(saveTransaction({ ...food(5000), category: 'Transport' }));
  expect(mockNotify).not.toHaveBeenCalled();
});

it('saves offline: the transaction is in the store immediately', async () => {
  const store = makeStore();
  await store.dispatch(saveTransaction(food(42)));
  expect(store.getState().data.transactions).toEqual([expect.objectContaining({ amount: 42, category: 'Food' })]);
});

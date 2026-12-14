import { randomUUID } from 'expo-crypto';
import * as repo from '../db/repo';
import { request } from '../lib/api';
import { clearSession, loadSession, saveSession } from '../lib/secure';
import { notifyBudget } from '../lib/notifications';
import { monthRange } from '../lib/format';
import { runSync, isAuthError, errorText } from '../sync/syncEngine';
import { connectRealtime, disconnectRealtime } from '../sync/realtime';
import type { AppDispatch, RootState } from './index';
import {
  dataCleared, dataLoaded, lastSyncedLoaded, liveChanged, pendingChanged, signedIn, signedOut,
  syncFailed, syncStarted, syncSucceeded, themeChanged, type ThemePref,
} from './slices';
import type { AuthResponse, Budget, Transaction, TransactionInput } from '../types';

type Thunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => Promise<R>;

/** Re-read SQLite into Redux so every screen re-renders with the latest local data. */
export const reloadLocal = (): Thunk => async (dispatch) => {
  const [transactions, budgets, pending] = await Promise.all([repo.getTransactions(), repo.getBudgets(), repo.countDirty()]);
  dispatch(dataLoaded({ transactions, budgets }));
  dispatch(pendingChanged(pending));
};

// ---------------- startup & auth ----------------

export const bootstrap = (): Thunk => async (dispatch) => {
  const theme = (await repo.getMeta('theme')) as ThemePref | null;
  if (theme) dispatch(themeChanged(theme));

  const session = await loadSession();
  if (!session) {
    dispatch(signedOut());
    return;
  }
  // Show local data immediately (works offline), then sync in the background.
  dispatch(signedIn(session));
  await dispatch(startSession());
};

const startSession = (): Thunk => async (dispatch, getState) => {
  const last = await repo.getMeta('lastPulledAt');
  dispatch(lastSyncedLoaded(last ? Number(last) : null));
  await dispatch(reloadLocal());

  const token = getState().auth.token;
  if (token) {
    connectRealtime(token, {
      onChange: () => void dispatch(syncNow()),
      onStatus: (live) => dispatch(liveChanged(live)),
    });
  }
  void dispatch(syncNow());
};

const authenticate = (path: string, body: object): Thunk => async (dispatch) => {
  const res = await request<AuthResponse>(path, { method: 'POST', body });
  await repo.clearUserData(); // never mix another account's offline data
  await saveSession(res.token, res.user);
  dispatch(signedIn(res));
  await dispatch(startSession());
};

export const login = (email: string, password: string) => authenticate('/auth/login', { email, password });
export const register = (name: string, email: string, password: string) =>
  authenticate('/auth/register', { name, email, password });

export const logout = (): Thunk => async (dispatch) => {
  disconnectRealtime();
  await clearSession();
  await repo.clearUserData();
  dispatch(dataCleared());
  dispatch(pendingChanged(0));
  dispatch(lastSyncedLoaded(null));
  dispatch(signedOut());
};

// ---------------- sync ----------------

export const syncNow = (): Thunk => async (dispatch, getState) => {
  const { auth, sync } = getState();
  if (!auth.token || !sync.online) return;
  const token = auth.token;

  dispatch(syncStarted());
  try {
    const timestamp = await runSync(token);
    if (getState().auth.token !== token) return; // logged out while syncing
    dispatch(syncSucceeded(timestamp));
    await dispatch(reloadLocal());
  } catch (err) {
    if (isAuthError(err)) {
      await dispatch(logout());
      return;
    }
    dispatch(syncFailed(errorText(err)));
  }
};

// ---------------- local writes (instant, then synced) ----------------

function monthSpent(transactions: Transaction[], category: string, at: number) {
  const d = new Date(at);
  const { from, to } = monthRange(d.getFullYear(), d.getMonth());
  return transactions
    .filter((t) => t.type === 'expense' && t.category === category && t.date >= from && t.date < to)
    .reduce((sum, t) => sum + t.amount, 0);
}

/** Notify when an expense pushes a budget past 80% or 100% (only on the crossing, not every time). */
const checkBudget = (category: string, date: number, before: Transaction[]): Thunk => async (_dispatch, getState) => {
  const { transactions, budgets } = getState().data;
  const budget = budgets.find((b) => b.category === category);
  const now = new Date();
  const sameMonth = new Date(date).getMonth() === now.getMonth() && new Date(date).getFullYear() === now.getFullYear();
  if (!budget || !sameMonth) return;

  const prev = monthSpent(before, category, date) / budget.limit;
  const spent = monthSpent(transactions, category, date);
  const next = spent / budget.limit;
  if ((prev < 1 && next >= 1) || (prev < 0.8 && next >= 0.8)) {
    await notifyBudget(category, spent, budget.limit).catch(() => undefined);
  }
};

export const saveTransaction = (input: TransactionInput, id?: string): Thunk => async (dispatch, getState) => {
  const before = getState().data.transactions;
  const now = Date.now();
  const existing = id ? await repo.findTransaction(id) : null;
  const tx: Transaction = {
    id: existing?.id ?? randomUUID(),
    ...input,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deleted: false,
  };
  await repo.writeTransaction(tx);
  await dispatch(reloadLocal());
  if (tx.type === 'expense') await dispatch(checkBudget(tx.category, tx.date, before));
  void dispatch(syncNow());
};

export const deleteTransaction = (id: string): Thunk => async (dispatch) => {
  const existing = await repo.findTransaction(id);
  if (!existing) return;
  await repo.writeTransaction({ ...existing, deleted: true, updatedAt: Date.now() });
  await dispatch(reloadLocal());
  void dispatch(syncNow());
};

export const saveBudget = (category: string, limit: number, id?: string): Thunk => async (dispatch, getState) => {
  const duplicate = getState().data.budgets.find((b) => b.category === category && b.id !== id);
  if (duplicate) throw new Error(`A budget for ${category} already exists`);

  const now = Date.now();
  const existing = id ? await repo.findBudget(id) : null;
  const budget: Budget = {
    id: existing?.id ?? randomUUID(),
    category,
    limit,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deleted: false,
  };
  await repo.writeBudget(budget);
  await dispatch(reloadLocal());
  void dispatch(syncNow());
};

export const deleteBudget = (id: string): Thunk => async (dispatch) => {
  const existing = await repo.findBudget(id);
  if (!existing) return;
  await repo.writeBudget({ ...existing, deleted: true, updatedAt: Date.now() });
  await dispatch(reloadLocal());
  void dispatch(syncNow());
};

export const setTheme = (theme: ThemePref): Thunk => async (dispatch) => {
  dispatch(themeChanged(theme));
  await repo.setMeta('theme', theme);
};

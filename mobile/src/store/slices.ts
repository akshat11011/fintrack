import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Budget, Transaction, User } from '../types';

// ---------- auth ----------
interface AuthState {
  status: 'checking' | 'signedOut' | 'signedIn';
  token: string | null;
  user: User | null;
}

const initialAuth: AuthState = { status: 'checking', token: null, user: null };

export const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuth,
  reducers: {
    signedIn: (_s, a: PayloadAction<{ token: string; user: User }>): AuthState => ({ status: 'signedIn', ...a.payload }),
    signedOut: (): AuthState => ({ status: 'signedOut', token: null, user: null }),
  },
});

// ---------- data (mirror of SQLite for rendering) ----------
interface DataState {
  transactions: Transaction[];
  budgets: Budget[];
  loaded: boolean;
}

export const dataSlice = createSlice({
  name: 'data',
  initialState: { transactions: [], budgets: [], loaded: false } as DataState,
  reducers: {
    dataLoaded: (s, a: PayloadAction<{ transactions: Transaction[]; budgets: Budget[] }>) => {
      s.transactions = a.payload.transactions;
      s.budgets = a.payload.budgets;
      s.loaded = true;
    },
    dataCleared: (): DataState => ({ transactions: [], budgets: [], loaded: false }),
  },
});

// ---------- sync status ----------
interface SyncState {
  online: boolean;
  status: 'idle' | 'syncing' | 'error';
  error: string | null;
  lastSyncedAt: number | null;
  pending: number; // local changes not yet on the server
  live: boolean; // socket connected
}

export const syncSlice = createSlice({
  name: 'sync',
  initialState: { online: true, status: 'idle', error: null, lastSyncedAt: null, pending: 0, live: false } as SyncState,
  reducers: {
    onlineChanged: (s, a: PayloadAction<boolean>) => { s.online = a.payload; },
    liveChanged: (s, a: PayloadAction<boolean>) => { s.live = a.payload; },
    pendingChanged: (s, a: PayloadAction<number>) => { s.pending = a.payload; },
    syncStarted: (s) => { s.status = 'syncing'; s.error = null; },
    syncSucceeded: (s, a: PayloadAction<number>) => { s.status = 'idle'; s.lastSyncedAt = a.payload; },
    syncFailed: (s, a: PayloadAction<string>) => { s.status = 'error'; s.error = a.payload; },
    lastSyncedLoaded: (s, a: PayloadAction<number | null>) => { s.lastSyncedAt = a.payload; },
  },
});

// ---------- settings ----------
export type ThemePref = 'system' | 'light' | 'dark';

export const settingsSlice = createSlice({
  name: 'settings',
  initialState: { theme: 'system' as ThemePref },
  reducers: {
    themeChanged: (s, a: PayloadAction<ThemePref>) => { s.theme = a.payload; },
  },
});

export const { signedIn, signedOut } = authSlice.actions;
export const { dataLoaded, dataCleared } = dataSlice.actions;
export const { onlineChanged, liveChanged, pendingChanged, syncStarted, syncSucceeded, syncFailed, lastSyncedLoaded } = syncSlice.actions;
export const { themeChanged } = settingsSlice.actions;

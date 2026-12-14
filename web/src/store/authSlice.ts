import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthResponse, User } from '../types';

interface AuthState {
  token: string | null;
  user: User | null;
}

const STORAGE_KEY = 'ft-auth';

function load(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AuthState;
  } catch {
    /* corrupted storage: start logged out */
  }
  return { token: null, user: null };
}

const authSlice = createSlice({
  name: 'auth',
  initialState: load,
  reducers: {
    loggedIn(_state, action: PayloadAction<AuthResponse>) {
      const next = { token: action.payload.token, user: action.payload.user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    },
    loggedOut() {
      localStorage.removeItem(STORAGE_KEY);
      return { token: null, user: null };
    },
  },
});

export const { loggedIn, loggedOut } = authSlice.actions;
export default authSlice.reducer;

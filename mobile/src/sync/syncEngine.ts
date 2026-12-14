import * as repo from '../db/repo';
import { request, ApiError } from '../lib/api';
import { getSocketId } from './realtime';
import type { Budget, Transaction } from '../types';

interface SyncResponse {
  timestamp: number;
  changes: { transactions: Transaction[]; budgets: Budget[] };
}

const LAST_PULLED_KEY = 'lastPulledAt';

/**
 * One sync round:
 *   1. PUSH every dirty (unsent) local row to POST /api/sync
 *   2. mark those rows clean (unless they were edited again meanwhile)
 *   3. PULL: merge what the server says changed since our last pull
 *   4. remember the server timestamp for next time
 * Only one round runs at a time; a request made during a round queues exactly one more.
 */
let running: Promise<number> | null = null;
let again = false;

export function runSync(token: string): Promise<number> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let timestamp = 0;
    do {
      again = false;
      timestamp = await syncOnce(token);
    } while (again);
    return timestamp;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(token: string): Promise<number> {
  const dirty = await repo.getDirty();
  const lastPulled = await repo.getMeta(LAST_PULLED_KEY);
  const socketId = getSocketId();

  const res = await request<SyncResponse>('/sync', {
    method: 'POST',
    token,
    headers: socketId ? { 'x-socket-id': socketId } : undefined,
    body: {
      lastPulledAt: lastPulled ? Number(lastPulled) : null,
      changes: {
        transactions: dirty.transactions.map(({ id, type, amount, category, note, date, createdAt, updatedAt, deleted }) => ({
          id, type, amount, category, note, date, createdAt, updatedAt, deleted,
        })),
        budgets: dirty.budgets.map(({ id, category, limit, createdAt, updatedAt, deleted }) => ({
          id, category, limit, createdAt, updatedAt, deleted,
        })),
      },
    },
  });

  await repo.markClean('transactions', dirty.transactions);
  await repo.markClean('budgets', dirty.budgets);
  await repo.applyRemote(res.changes.transactions, res.changes.budgets);
  await repo.setMeta(LAST_PULLED_KEY, String(res.timestamp));
  return res.timestamp;
}

export const isAuthError = (err: unknown) => err instanceof ApiError && err.status === 401;
export const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Sync failed');

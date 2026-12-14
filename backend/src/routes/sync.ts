import { Router } from 'express';
import { TransactionModel, toClientTransaction } from '../models/Transaction';
import { BudgetModel, toClientBudget } from '../models/Budget';
import { requireAuth, getUserId } from '../middleware/auth';
import { parse } from '../middleware/validate';
import { syncSchema } from '../schemas';
import { upsertTransaction, upsertBudget } from '../services/records';
import { notifyUser, ChangeKind } from '../socket';

export const syncRouter = Router();
syncRouter.use(requireAuth);

/**
 * Small overlap window on pulls. A write that started just before `timestamp`
 * but finished just after the pull query could otherwise be missed.
 * Re-sending a few records is harmless because clients apply them idempotently.
 */
const PULL_OVERLAP_MS = 10_000;

/**
 * POST /api/sync — used by the offline-first mobile app.
 *
 * 1. PUSH: the client sends everything it changed while offline (creates, edits, deletes).
 *    Each change goes through "last write wins" using the client's `updatedAt`.
 * 2. PULL: the server returns every record changed since the client's last pull
 *    (including changes from other devices), plus a new `timestamp` to store.
 */
syncRouter.post('/', async (req, res) => {
  const userId = getUserId(req);
  const { lastPulledAt, changes } = parse(syncSchema, req.body);

  // --- push ---
  for (const t of changes.transactions) await upsertTransaction(userId, t);
  for (const b of changes.budgets) await upsertBudget(userId, b);

  const changed: ChangeKind[] = [];
  if (changes.transactions.length) changed.push('transactions');
  if (changes.budgets.length) changed.push('budgets');
  if (changed.length) notifyUser(userId, changed, typeof req.headers['x-socket-id'] === 'string' ? req.headers['x-socket-id'] : undefined);

  // --- pull ---
  const timestamp = Date.now();
  // First sync (lastPulledAt = null): send everything except deleted records.
  const since = lastPulledAt === null ? null : Math.max(0, lastPulledAt - PULL_OVERLAP_MS);
  const filter = since === null ? { user: userId, deleted: false } : { user: userId, serverUpdatedAt: { $gt: since } };

  const [transactions, budgets] = await Promise.all([
    TransactionModel.find(filter).lean(),
    BudgetModel.find(filter).lean(),
  ]);

  res.json({
    timestamp,
    changes: {
      transactions: transactions.map(toClientTransaction),
      budgets: budgets.map(toClientBudget),
    },
  });
});

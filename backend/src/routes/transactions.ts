import { Router } from 'express';
import { TransactionModel, toClientTransaction } from '../models/Transaction';
import { requireAuth, getUserId } from '../middleware/auth';
import { parse } from '../middleware/validate';
import { listTransactionsQuery, transactionInputSchema } from '../schemas';
import { upsertTransaction, softDelete } from '../services/records';
import { notifyUser } from '../socket';
import { HttpError } from '../utils/HttpError';

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth);

const sourceSocket = (h: unknown) => (typeof h === 'string' ? h : undefined);

/** GET /api/transactions?from&to&type&category&search&page&limit  (newest first, paginated) */
transactionsRouter.get('/', async (req, res) => {
  const userId = getUserId(req);
  const q = parse(listTransactionsQuery, req.query);

  const filter: Record<string, unknown> = { user: userId, deleted: false };
  if (q.from !== undefined || q.to !== undefined) {
    filter.date = { ...(q.from !== undefined && { $gte: q.from }), ...(q.to !== undefined && { $lt: q.to }) };
  }
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  if (q.search) {
    // Escape regex special characters so user input is matched literally.
    filter.note = { $regex: q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }

  const [items, total] = await Promise.all([
    TransactionModel.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    TransactionModel.countDocuments(filter),
  ]);

  res.json({
    items: items.map(toClientTransaction),
    page: q.page,
    limit: q.limit,
    total,
    hasMore: q.page * q.limit < total,
  });
});

transactionsRouter.post('/', async (req, res) => {
  const userId = getUserId(req);
  const input = parse(transactionInputSchema, req.body);
  const saved = await upsertTransaction(userId, { ...input, updatedAt: Date.now() });
  notifyUser(userId, ['transactions'], sourceSocket(req.headers['x-socket-id']));
  res.status(201).json(toClientTransaction(saved));
});

transactionsRouter.put('/:id', async (req, res) => {
  const userId = getUserId(req);
  const exists = await TransactionModel.exists({ _id: req.params.id, user: userId, deleted: false });
  if (!exists) throw new HttpError(404, 'Not found');

  const input = parse(transactionInputSchema, req.body);
  const saved = await upsertTransaction(userId, { ...input, id: req.params.id, updatedAt: Date.now() });
  notifyUser(userId, ['transactions'], sourceSocket(req.headers['x-socket-id']));
  res.json(toClientTransaction(saved));
});

transactionsRouter.delete('/:id', async (req, res) => {
  const userId = getUserId(req);
  await softDelete('transaction', userId, req.params.id);
  notifyUser(userId, ['transactions'], sourceSocket(req.headers['x-socket-id']));
  res.status(204).end();
});

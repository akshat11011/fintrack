import { Router } from 'express';
import { BudgetModel, toClientBudget } from '../models/Budget';
import { requireAuth, getUserId } from '../middleware/auth';
import { parse } from '../middleware/validate';
import { budgetInputSchema } from '../schemas';
import { upsertBudget, softDelete } from '../services/records';
import { notifyUser } from '../socket';
import { HttpError } from '../utils/HttpError';

export const budgetsRouter = Router();
budgetsRouter.use(requireAuth);

const sourceSocket = (h: unknown) => (typeof h === 'string' ? h : undefined);

budgetsRouter.get('/', async (req, res) => {
  const items = await BudgetModel.find({ user: getUserId(req), deleted: false }).sort({ category: 1 }).lean();
  res.json({ items: items.map(toClientBudget) });
});

budgetsRouter.post('/', async (req, res) => {
  const userId = getUserId(req);
  const input = parse(budgetInputSchema, req.body);

  // One budget per category: creating a second one is a mistake the UI should show.
  const duplicate = await BudgetModel.exists({ user: userId, category: input.category, deleted: false });
  if (duplicate) throw new HttpError(409, `A budget for ${input.category} already exists`);

  const saved = await upsertBudget(userId, { ...input, updatedAt: Date.now() });
  notifyUser(userId, ['budgets'], sourceSocket(req.headers['x-socket-id']));
  res.status(201).json(toClientBudget(saved));
});

budgetsRouter.put('/:id', async (req, res) => {
  const userId = getUserId(req);
  const exists = await BudgetModel.exists({ _id: req.params.id, user: userId, deleted: false });
  if (!exists) throw new HttpError(404, 'Not found');

  const input = parse(budgetInputSchema, req.body);
  const saved = await upsertBudget(userId, { ...input, id: req.params.id, updatedAt: Date.now() });
  notifyUser(userId, ['budgets'], sourceSocket(req.headers['x-socket-id']));
  res.json(toClientBudget(saved));
});

budgetsRouter.delete('/:id', async (req, res) => {
  const userId = getUserId(req);
  await softDelete('budget', userId, req.params.id);
  notifyUser(userId, ['budgets'], sourceSocket(req.headers['x-socket-id']));
  res.status(204).end();
});

import { randomUUID } from 'crypto';
import { TransactionModel, Transaction } from '../models/Transaction';
import { BudgetModel, Budget } from '../models/Budget';
import { TransactionInput, BudgetInput } from '../schemas';
import { HttpError } from '../utils/HttpError';

/**
 * Create or update a transaction using "last write wins":
 * if the stored copy was edited more recently than the incoming one, keep the stored copy.
 * Used by both the REST routes (web) and the /sync route (offline mobile).
 */
export async function upsertTransaction(userId: string, input: TransactionInput): Promise<Transaction> {
  const now = Date.now();
  const id = input.id ?? randomUUID();
  const updatedAt = input.updatedAt ?? now;

  const existing = await TransactionModel.findById(id).lean();
  if (existing) {
    if (existing.user.toString() !== userId) throw new HttpError(403, 'Not your record');
    if (existing.updatedAt >= updatedAt) return existing; // stored copy is newer: keep it
  }

  const doc = {
    _id: id,
    user: userId,
    type: input.type,
    amount: input.amount,
    category: input.category,
    note: input.note ?? '',
    date: input.date,
    createdAt: existing?.createdAt ?? input.createdAt ?? now,
    updatedAt,
    serverUpdatedAt: now,
    deleted: input.deleted ?? false,
  };
  const saved = await TransactionModel.findByIdAndUpdate(id, doc, { upsert: true, returnDocument: 'after', lean: true });
  return saved as Transaction;
}

export async function upsertBudget(userId: string, input: BudgetInput): Promise<Budget> {
  const now = Date.now();
  const id = input.id ?? randomUUID();
  const updatedAt = input.updatedAt ?? now;

  const existing = await BudgetModel.findById(id).lean();
  if (existing) {
    if (existing.user.toString() !== userId) throw new HttpError(403, 'Not your record');
    if (existing.updatedAt >= updatedAt) return existing;
  }

  const doc = {
    _id: id,
    user: userId,
    category: input.category,
    limit: input.limit,
    createdAt: existing?.createdAt ?? input.createdAt ?? now,
    updatedAt,
    serverUpdatedAt: now,
    deleted: input.deleted ?? false,
  };
  const saved = await BudgetModel.findByIdAndUpdate(id, doc, { upsert: true, returnDocument: 'after', lean: true });
  return saved as Budget;
}

/** Soft delete: keeps a tombstone so offline devices learn about the deletion on their next sync. */
export async function softDelete(model: 'transaction' | 'budget', userId: string, id: string) {
  const Model = model === 'transaction' ? TransactionModel : BudgetModel;
  const now = Date.now();
  const res = await (Model as typeof TransactionModel).updateOne(
    { _id: id, user: userId, deleted: false },
    { deleted: true, updatedAt: now, serverUpdatedAt: now },
  );
  if (res.matchedCount === 0) throw new HttpError(404, 'Not found');
}

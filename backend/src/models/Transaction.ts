import { Schema, model, InferSchemaType } from 'mongoose';

/**
 * Sync-friendly design (used by the offline-first mobile app):
 * - `_id` is a UUID string generated on the CLIENT, so a record created offline
 *   keeps the same id after it reaches the server (no id remapping needed).
 * - `updatedAt` is the client's edit time (ms). Used for "last write wins" conflicts.
 * - `serverUpdatedAt` is when the server stored the change (ms). Clients pull
 *   "everything changed since my last pull" using this field.
 * - `deleted` is a soft-delete flag (tombstone) so deletions can sync too.
 */
const transactionSchema = new Schema(
  {
    _id: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, required: true },
    note: { type: String, default: '' },
    date: { type: Number, required: true }, // ms since epoch
    createdAt: { type: Number, required: true },
    updatedAt: { type: Number, required: true },
    serverUpdatedAt: { type: Number, required: true, index: true },
    deleted: { type: Boolean, default: false },
  },
  { versionKey: false },
);

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, serverUpdatedAt: 1 });

export type Transaction = InferSchemaType<typeof transactionSchema>;
export const TransactionModel = model('Transaction', transactionSchema);

export function toClientTransaction(t: Transaction) {
  return {
    id: t._id,
    type: t.type,
    amount: t.amount,
    category: t.category,
    note: t.note,
    date: t.date,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    deleted: t.deleted,
  };
}

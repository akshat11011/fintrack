import { Schema, model, InferSchemaType } from 'mongoose';

/** Monthly spending limit for one category. Same sync fields as Transaction. */
const budgetSchema = new Schema(
  {
    _id: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, required: true },
    limit: { type: Number, required: true, min: 0 },
    createdAt: { type: Number, required: true },
    updatedAt: { type: Number, required: true },
    serverUpdatedAt: { type: Number, required: true, index: true },
    deleted: { type: Boolean, default: false },
  },
  { versionKey: false },
);

budgetSchema.index({ user: 1, serverUpdatedAt: 1 });

export type Budget = InferSchemaType<typeof budgetSchema>;
export const BudgetModel = model('Budget', budgetSchema);

export function toClientBudget(b: Budget) {
  return {
    id: b._id,
    category: b.category,
    limit: b.limit,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    deleted: b.deleted,
  };
}

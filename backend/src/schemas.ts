import { z } from 'zod';

const ms = z.number().int().nonnegative();

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().max(120),
  password: z.string().min(6).max(100),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const transactionInputSchema = z.object({
  id: z.uuid().optional(),
  type: z.enum(['income', 'expense']),
  amount: z.number().positive().max(1_000_000_000),
  category: z.string().trim().min(1).max(40),
  note: z.string().trim().max(200).default(''),
  date: ms,
  createdAt: ms.optional(),
  updatedAt: ms.optional(),
  deleted: z.boolean().optional(),
});
export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const budgetInputSchema = z.object({
  id: z.uuid().optional(),
  category: z.string().trim().min(1).max(40),
  limit: z.number().positive().max(1_000_000_000),
  createdAt: ms.optional(),
  updatedAt: ms.optional(),
  deleted: z.boolean().optional(),
});
export type BudgetInput = z.infer<typeof budgetInputSchema>;

export const listTransactionsQuery = z.object({
  from: z.coerce.number().int().optional(),
  to: z.coerce.number().int().optional(),
  type: z.enum(['income', 'expense']).optional(),
  category: z.string().optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const summaryQuery = z.object({
  from: z.coerce.number().int(),
  to: z.coerce.number().int(),
  tz: z
    .string()
    .default('UTC')
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid time zone'),
});

export const syncSchema = z.object({
  lastPulledAt: ms.nullable(),
  changes: z
    .object({
      transactions: z.array(transactionInputSchema.required({ id: true, updatedAt: true })).max(500).default([]),
      budgets: z.array(budgetInputSchema.required({ id: true, updatedAt: true })).max(500).default([]),
    })
    .default({ transactions: [], budgets: [] }),
});

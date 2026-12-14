import { Router } from 'express';
import { Types } from 'mongoose';
import { TransactionModel } from '../models/Transaction';
import { BudgetModel } from '../models/Budget';
import { requireAuth, getUserId } from '../middleware/auth';
import { parse } from '../middleware/validate';
import { summaryQuery } from '../schemas';

export const statsRouter = Router();
statsRouter.use(requireAuth);

/**
 * GET /api/stats/summary?from=<ms>&to=<ms>&tz=Asia/Kolkata
 * Returns totals, spending by category, daily spending (in the user's time zone)
 * and how much of each budget has been used. Computed in MongoDB with aggregation.
 */
statsRouter.get('/summary', async (req, res) => {
  const userId = new Types.ObjectId(getUserId(req));
  const { from, to, tz } = parse(summaryQuery, req.query);
  const match = { user: userId, deleted: false, date: { $gte: from, $lt: to } };

  const [totals, byCategory, daily, budgets] = await Promise.all([
    TransactionModel.aggregate<{ _id: 'income' | 'expense'; total: number; count: number }>([
      { $match: match },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    TransactionModel.aggregate<{ _id: string; total: number }>([
      { $match: { ...match, type: 'expense' } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
    ]),
    TransactionModel.aggregate<{ _id: { day: string; type: string }; total: number }>([
      { $match: match },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: { $toDate: '$date' }, timezone: tz } },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.day': 1 } },
    ]),
    BudgetModel.find({ user: userId, deleted: false }).lean(),
  ]);

  const income = totals.find((t) => t._id === 'income')?.total ?? 0;
  const expense = totals.find((t) => t._id === 'expense')?.total ?? 0;
  const spentByCategory = new Map(byCategory.map((c) => [c._id, c.total]));

  // Merge income/expense rows for the same day into one point.
  const dailyMap = new Map<string, { day: string; income: number; expense: number }>();
  for (const row of daily) {
    const point = dailyMap.get(row._id.day) ?? { day: row._id.day, income: 0, expense: 0 };
    point[row._id.type as 'income' | 'expense'] = row.total;
    dailyMap.set(row._id.day, point);
  }

  res.json({
    from,
    to,
    income,
    expense,
    balance: income - expense,
    transactionCount: totals.reduce((n, t) => n + t.count, 0),
    byCategory: byCategory.map((c) => ({ category: c._id, total: c.total })),
    daily: [...dailyMap.values()],
    budgets: budgets.map((b) => {
      const spent = spentByCategory.get(b.category) ?? 0;
      return {
        id: b._id,
        category: b.category,
        limit: b.limit,
        spent,
        percent: b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0,
      };
    }),
  });
});

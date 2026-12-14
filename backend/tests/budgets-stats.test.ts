import { describe, expect, it } from 'vitest';
import { expense, signUp } from './helpers';

describe('budgets', () => {
  it('allows one budget per category', async () => {
    const u = await signUp();
    await u.post('/api/budgets', { category: 'Food', limit: 5000 }).expect(201);
    const dup = await u.post('/api/budgets', { category: 'Food', limit: 100 });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toMatch(/Food/);
  });

  it('allows re-creating a budget after deleting it', async () => {
    const u = await signUp();
    const { body } = await u.post('/api/budgets', { category: 'Food', limit: 5000 }).expect(201);
    await u.del(`/api/budgets/${body.id}`).expect(204);
    await u.post('/api/budgets', { category: 'Food', limit: 3000 }).expect(201);
    const list = await u.get('/api/budgets');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].limit).toBe(3000);
  });
});

describe('stats summary', () => {
  it('computes totals, category split, daily series and budget usage', async () => {
    const u = await signUp();
    // Fixed dates in December 2026, Asia/Kolkata (UTC+05:30)
    const dec10 = Date.UTC(2026, 11, 10, 6, 0); // 11:30 IST on Dec 10
    const dec11Early = Date.UTC(2026, 11, 10, 20, 0); // 01:30 IST on Dec 11 (still Dec 10 in UTC!)
    const from = Date.UTC(2026, 11, 1) - 5.5 * 3600_000;
    const to = Date.UTC(2027, 0, 1) - 5.5 * 3600_000;

    await u.post('/api/transactions', { type: 'income', amount: 40000, category: 'Salary', date: dec10 }).expect(201);
    await u.post('/api/transactions', expense({ amount: 600, category: 'Food', date: dec10 })).expect(201);
    await u.post('/api/transactions', expense({ amount: 400, category: 'Food', date: dec11Early })).expect(201);
    await u.post('/api/transactions', expense({ amount: 1500, category: 'Transport', date: dec10 })).expect(201);
    await u.post('/api/transactions', expense({ amount: 999, category: 'Food', date: to + 1000 })).expect(201); // next month
    await u.post('/api/budgets', { category: 'Food', limit: 800 }).expect(201);

    const res = await u.get(`/api/stats/summary?from=${from}&to=${to}&tz=Asia/Kolkata`).expect(200);

    expect(res.body).toMatchObject({ income: 40000, expense: 2500, balance: 37500, transactionCount: 4 });
    expect(res.body.byCategory).toEqual([
      { category: 'Transport', total: 1500 },
      { category: 'Food', total: 1000 },
    ]);
    // The 01:30 IST expense belongs to Dec 11 in the user's time zone.
    expect(res.body.daily).toEqual([
      { day: '2026-12-10', income: 40000, expense: 2100 },
      { day: '2026-12-11', income: 0, expense: 400 },
    ]);
    expect(res.body.budgets[0]).toMatchObject({ category: 'Food', limit: 800, spent: 1000, percent: 125 });
  });

  it('rejects an invalid time zone', async () => {
    const u = await signUp();
    const res = await u.get('/api/stats/summary?from=0&to=1&tz=Mars/Olympus');
    expect(res.status).toBe(400);
  });
});

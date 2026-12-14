import { describe, expect, it } from 'vitest';
import { expense, signUp } from './helpers';

const DAY = 86_400_000;

describe('transactions', () => {
  it('creates, updates and soft-deletes a transaction', async () => {
    const u = await signUp();
    const created = await u.post('/api/transactions', expense()).expect(201);
    const id = created.body.id;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);

    const updated = await u.put(`/api/transactions/${id}`, expense({ amount: 300, note: 'Dinner' })).expect(200);
    expect(updated.body).toMatchObject({ id, amount: 300, note: 'Dinner' });
    expect(updated.body.updatedAt).toBeGreaterThanOrEqual(created.body.updatedAt);

    await u.del(`/api/transactions/${id}`).expect(204);
    const list = await u.get('/api/transactions').expect(200);
    expect(list.body.items).toHaveLength(0);

    // Deleting twice is a 404, not a crash.
    await u.del(`/api/transactions/${id}`).expect(404);
  });

  it('rejects invalid transactions', async () => {
    const u = await signUp();
    const res = await u.post('/api/transactions', { type: 'gift', amount: -5 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/type/);
    expect(res.body.message).toMatch(/amount/);
  });

  it("never shows or edits another user's data", async () => {
    const alice = await signUp('Alice');
    const bob = await signUp('Bob');
    const { body } = await alice.post('/api/transactions', expense()).expect(201);

    expect((await bob.get('/api/transactions')).body.items).toHaveLength(0);
    await bob.put(`/api/transactions/${body.id}`, expense({ amount: 1 })).expect(404);
    await bob.del(`/api/transactions/${body.id}`).expect(404);
    // Bob can't hijack Alice's id by "creating" with it either.
    await bob.post('/api/transactions', expense({ id: body.id })).expect(403);
  });

  it('filters by date range, type, category and note search', async () => {
    const u = await signUp();
    const now = Date.now();
    await u.post('/api/transactions', expense({ note: 'Pizza night', date: now })).expect(201);
    await u.post('/api/transactions', expense({ category: 'Transport', note: 'Metro', date: now - 40 * DAY })).expect(201);
    await u.post('/api/transactions', { type: 'income', amount: 50000, category: 'Salary', date: now }).expect(201);

    const recent = await u.get(`/api/transactions?from=${now - 7 * DAY}&to=${now + DAY}`);
    expect(recent.body.total).toBe(2);

    const expenses = await u.get('/api/transactions?type=expense');
    expect(expenses.body.total).toBe(2);

    const transport = await u.get('/api/transactions?category=Transport');
    expect(transport.body.items[0].note).toBe('Metro');

    const search = await u.get('/api/transactions?search=pizza');
    expect(search.body.total).toBe(1);
  });

  it('treats regex characters in search as plain text', async () => {
    const u = await signUp();
    await u.post('/api/transactions', expense({ note: 'a+b (test)' })).expect(201);
    const res = await u.get(`/api/transactions?search=${encodeURIComponent('.*')}`).expect(200);
    expect(res.body.total).toBe(0);
  });

  it('paginates newest first', async () => {
    const u = await signUp();
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      await u.post('/api/transactions', expense({ note: `#${i}`, date: now - i * DAY })).expect(201);
    }
    const page1 = await u.get('/api/transactions?limit=2&page=1');
    const page3 = await u.get('/api/transactions?limit=2&page=3');
    expect(page1.body.items.map((t: { note: string }) => t.note)).toEqual(['#0', '#1']);
    expect(page1.body.hasMore).toBe(true);
    expect(page3.body.items.map((t: { note: string }) => t.note)).toEqual(['#4']);
    expect(page3.body.hasMore).toBe(false);
  });
});

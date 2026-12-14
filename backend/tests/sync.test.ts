import { describe, expect, it } from 'vitest';
import { expense, signUp, uuid } from './helpers';

/** A record as the offline phone would send it: client id + client edit time. */
const offlineTx = (overrides: Record<string, unknown> = {}) => ({
  ...expense(),
  id: uuid(),
  createdAt: Date.now(),
  updatedAt: Date.now(),
  deleted: false,
  ...overrides,
});

describe('POST /api/sync (offline-first protocol)', () => {
  it('first sync pulls everything except deleted records', async () => {
    const u = await signUp();
    await u.post('/api/transactions', expense({ note: 'keep' })).expect(201);
    const gone = await u.post('/api/transactions', expense({ note: 'gone' })).expect(201);
    await u.del(`/api/transactions/${gone.body.id}`).expect(204);

    const res = await u.post('/api/sync', { lastPulledAt: null }).expect(200);
    expect(res.body.timestamp).toEqual(expect.any(Number));
    expect(res.body.changes.transactions.map((t: { note: string }) => t.note)).toEqual(['keep']);
  });

  it('keeps the client-generated id for records created offline', async () => {
    const u = await signUp();
    const tx = offlineTx({ note: 'made offline' });
    await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [tx] } }).expect(200);

    const list = await u.get('/api/transactions');
    expect(list.body.items[0]).toMatchObject({ id: tx.id, note: 'made offline' });
  });

  it('last write wins: an older offline edit does not overwrite a newer one', async () => {
    const u = await signUp();
    const t0 = Date.now();
    const tx = offlineTx({ amount: 100, updatedAt: t0 });
    await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [tx] } }).expect(200);

    // Newer edit arrives first…
    await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [{ ...tx, amount: 200, updatedAt: t0 + 2000 }] } });
    // …then a stale edit from a phone that was offline longer.
    await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [{ ...tx, amount: 999, updatedAt: t0 + 1000 }] } });

    const list = await u.get('/api/transactions');
    expect(list.body.items[0].amount).toBe(200);
  });

  it('incremental pull returns changes from other devices, including deletions (tombstones)', async () => {
    const u = await signUp();
    const first = await u.post('/api/sync', { lastPulledAt: null }).expect(200);

    // Another device (the web app) adds and deletes after our pull.
    const added = await u.post('/api/transactions', expense({ note: 'from web' })).expect(201);
    const removed = await u.post('/api/transactions', expense({ note: 'deleted on web' })).expect(201);
    await u.del(`/api/transactions/${removed.body.id}`).expect(204);

    const res = await u.post('/api/sync', { lastPulledAt: first.body.timestamp }).expect(200);
    const byId = Object.fromEntries(res.body.changes.transactions.map((t: { id: string }) => [t.id, t]));
    expect(byId[added.body.id]).toMatchObject({ note: 'from web', deleted: false });
    expect(byId[removed.body.id]).toMatchObject({ deleted: true });

    // A pull from "the future" has nothing new.
    const none = await u.post('/api/sync', { lastPulledAt: Date.now() + 60_000 }).expect(200);
    expect(none.body.changes.transactions).toHaveLength(0);
  });

  it('syncs offline deletions and budgets', async () => {
    const u = await signUp();
    const tx = offlineTx();
    const budget = { id: uuid(), category: 'Food', limit: 3000, createdAt: Date.now(), updatedAt: Date.now(), deleted: false };
    await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [tx], budgets: [budget] } }).expect(200);
    expect((await u.get('/api/budgets')).body.items).toHaveLength(1);

    await u.post('/api/sync', {
      lastPulledAt: null,
      changes: { transactions: [{ ...tx, deleted: true, updatedAt: tx.updatedAt + 1 }] },
    }).expect(200);
    expect((await u.get('/api/transactions')).body.items).toHaveLength(0);
  });

  it("refuses to overwrite another user's record through sync", async () => {
    const alice = await signUp('Alice');
    const bob = await signUp('Bob');
    const { body } = await alice.post('/api/transactions', expense()).expect(201);
    const attack = offlineTx({ id: body.id, amount: 1, updatedAt: Date.now() + 10_000 });
    await bob.post('/api/sync', { lastPulledAt: null, changes: { transactions: [attack] } }).expect(403);
    expect((await alice.get('/api/transactions')).body.items[0].amount).toBe(250);
  });

  it('validates pushed records', async () => {
    const u = await signUp();
    const res = await u.post('/api/sync', { lastPulledAt: null, changes: { transactions: [{ id: 'not-a-uuid', amount: 5 }] } });
    expect(res.status).toBe(400);
  });
});

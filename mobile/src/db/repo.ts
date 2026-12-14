import { getDb } from './database';
import type { Budget, Transaction } from '../types';

/** Raw rows as stored in SQLite (snake_case, numbers for booleans). */
interface TxRow {
  id: string; type: 'income' | 'expense'; amount: number; category: string; note: string;
  date: number; created_at: number; updated_at: number; deleted: number; dirty: number;
}
interface BudgetRow {
  id: string; category: string; limit_amount: number;
  created_at: number; updated_at: number; deleted: number; dirty: number;
}

const toTx = (r: TxRow): Transaction => ({
  id: r.id, type: r.type, amount: r.amount, category: r.category, note: r.note, date: r.date,
  createdAt: r.created_at, updatedAt: r.updated_at, deleted: r.deleted === 1,
});
const toBudget = (r: BudgetRow): Budget => ({
  id: r.id, category: r.category, limit: r.limit_amount,
  createdAt: r.created_at, updatedAt: r.updated_at, deleted: r.deleted === 1,
});

// ---------- reads ----------

export async function getTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TxRow>('SELECT * FROM transactions WHERE deleted = 0 ORDER BY date DESC, created_at DESC');
  return rows.map(toTx);
}

export async function getBudgets(): Promise<Budget[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<BudgetRow>('SELECT * FROM budgets WHERE deleted = 0 ORDER BY category');
  return rows.map(toBudget);
}

/** Everything changed locally that still has to be sent to the server (deletions included). */
export async function getDirty() {
  const db = await getDb();
  const [tx, budgets] = await Promise.all([
    db.getAllAsync<TxRow>('SELECT * FROM transactions WHERE dirty = 1'),
    db.getAllAsync<BudgetRow>('SELECT * FROM budgets WHERE dirty = 1'),
  ]);
  return { transactions: tx.map(toTx), budgets: budgets.map(toBudget) };
}

export async function countDirty(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT (SELECT COUNT(*) FROM transactions WHERE dirty = 1) + (SELECT COUNT(*) FROM budgets WHERE dirty = 1) AS n',
  );
  return row?.n ?? 0;
}

// ---------- local writes (from the UI) ----------

export async function writeTransaction(t: Transaction) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO transactions (id, type, amount, category, note, date, created_at, updated_at, deleted, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    t.id, t.type, t.amount, t.category, t.note, t.date, t.createdAt, t.updatedAt, t.deleted ? 1 : 0,
  );
}

export async function writeBudget(b: Budget) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO budgets (id, category, limit_amount, created_at, updated_at, deleted, dirty)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    b.id, b.category, b.limit, b.createdAt, b.updatedAt, b.deleted ? 1 : 0,
  );
}

export async function findTransaction(id: string): Promise<Transaction | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<TxRow>('SELECT * FROM transactions WHERE id = ?', id);
  return row ? toTx(row) : null;
}

export async function findBudget(id: string): Promise<Budget | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<BudgetRow>('SELECT * FROM budgets WHERE id = ?', id);
  return row ? toBudget(row) : null;
}

// ---------- sync helpers ----------

/**
 * After a successful push, clear the dirty flag, but only if the row wasn't edited
 * again while the request was in flight (its updated_at would have changed).
 */
export async function markClean(table: 'transactions' | 'budgets', items: { id: string; updatedAt: number }[]) {
  if (!items.length) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const it of items) {
      await db.runAsync(`UPDATE ${table} SET dirty = 0 WHERE id = ? AND updated_at = ?`, it.id, it.updatedAt);
    }
  });
}

/**
 * Apply records pulled from the server ("last write wins").
 * A server record replaces the local one unless the local copy has unsent edits that are newer.
 */
export async function applyRemote(transactions: Transaction[], budgets: Budget[]) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const t of transactions) {
      const local = await db.getFirstAsync<{ updated_at: number; dirty: number }>(
        'SELECT updated_at, dirty FROM transactions WHERE id = ?', t.id,
      );
      if (local?.dirty === 1 && local.updated_at > t.updatedAt) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions (id, type, amount, category, note, date, created_at, updated_at, deleted, dirty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        t.id, t.type, t.amount, t.category, t.note, t.date, t.createdAt, t.updatedAt, t.deleted ? 1 : 0,
      );
    }
    for (const b of budgets) {
      const local = await db.getFirstAsync<{ updated_at: number; dirty: number }>(
        'SELECT updated_at, dirty FROM budgets WHERE id = ?', b.id,
      );
      if (local?.dirty === 1 && local.updated_at > b.updatedAt) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO budgets (id, category, limit_amount, created_at, updated_at, deleted, dirty)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
        b.id, b.category, b.limit, b.createdAt, b.updatedAt, b.deleted ? 1 : 0,
      );
    }
  });
}

// ---------- key/value settings ----------

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}

/** On logout: remove the previous user's data from the phone (keeps app settings like theme). */
export async function clearUserData() {
  const db = await getDb();
  await db.execAsync(`DELETE FROM transactions; DELETE FROM budgets; DELETE FROM meta WHERE key != 'theme';`);
}

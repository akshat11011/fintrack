import { useEffect, useMemo, useState } from 'react';
import MonthSwitcher, { useCurrentMonth } from '../components/MonthSwitcher';
import TransactionForm from '../components/TransactionForm';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES, INCOME_CATEGORIES, formatDate, formatMoney, monthRange } from '../lib/format';
import { errorMessage, useDeleteTransactionMutation, useGetTransactionsQuery } from '../store/api';
import type { Transaction } from '../types';

const ALL_CATEGORIES = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]));
const PAGE_SIZE = 15;

export default function Transactions() {
  const [{ year, month }, setMonth] = useState(useCurrentMonth());
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Debounce search so we don't call the API on every keystroke.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  // Any filter change goes back to page 1.
  useEffect(() => setPage(1), [year, month, type, category, search]);

  const range = useMemo(() => monthRange(year, month), [year, month]);
  const { data, isFetching, isError } = useGetTransactionsQuery({ ...range, type, category, search, page, limit: PAGE_SIZE });
  const [remove] = useDeleteTransactionMutation();

  async function onDelete(t: Transaction) {
    if (!confirm(`Delete ${t.category} ${formatMoney(t.amount)}?`)) return;
    try {
      await remove(t.id).unwrap();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <header className="page-header">
        <h1>Transactions</h1>
        <div className="row">
          <MonthSwitcher year={year} month={month} onChange={(y, m) => setMonth({ year: y, month: m })} />
          <button onClick={() => { setEditing(null); setShowForm(true); }}>+ Add</button>
        </div>
      </header>

      <div className="card filters">
        <input placeholder="Search notes…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {ALL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {isError && <p className="error">Could not load transactions.</p>}

      <div className={`card table-card ${isFetching ? 'fetching' : ''}`}>
        <table>
          <thead>
            <tr><th>Date</th><th>Category</th><th>Note</th><th className="right">Amount</th><th /></tr>
          </thead>
          <tbody>
            {data?.items.map((t) => (
              <tr key={t.id}>
                <td>{formatDate(t.date)}</td>
                <td><span className="dot" style={{ background: CATEGORY_COLORS[t.category] }} />{t.category}</td>
                <td className="muted">{t.note || '—'}</td>
                <td className={`right ${t.type}`}>{t.type === 'expense' ? '−' : '+'}{formatMoney(t.amount)}</td>
                <td className="right nowrap">
                  <button className="ghost small" onClick={() => { setEditing(t); setShowForm(true); }}>Edit</button>
                  <button className="ghost small danger" onClick={() => onDelete(t)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.items.length === 0 && <p className="muted empty">No transactions match these filters.</p>}
      </div>

      {data && data.total > PAGE_SIZE && (
        <div className="row center pager">
          <button className="ghost" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>‹ Prev</button>
          <span className="muted">Page {page} of {totalPages}</span>
          <button className="ghost" disabled={!data.hasMore} onClick={() => setPage((p) => p + 1)}>Next ›</button>
        </div>
      )}

      {showForm && <TransactionForm editing={editing} onClose={() => setShowForm(false)} />}
    </>
  );
}

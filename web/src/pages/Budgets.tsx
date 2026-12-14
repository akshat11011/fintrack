import { useState, type FormEvent } from 'react';
import { BudgetProgress } from './Dashboard';
import { EXPENSE_CATEGORIES, formatMoney, monthLabel, monthRange, timeZone } from '../lib/format';
import { errorMessage, useAddBudgetMutation, useDeleteBudgetMutation, useGetSummaryQuery, useUpdateBudgetMutation } from '../store/api';

/** Monthly limits per category, with progress for the current month. */
export default function Budgets() {
  const now = new Date();
  const [range] = useState(() => monthRange(now.getFullYear(), now.getMonth()));
  const { data: summary, isLoading } = useGetSummaryQuery({ ...range, tz: timeZone });
  const [addBudget, addState] = useAddBudgetMutation();
  const [updateBudget] = useUpdateBudgetMutation();
  const [deleteBudget] = useDeleteBudgetMutation();

  const budgets = summary?.budgets ?? [];
  const unused = EXPENSE_CATEGORIES.filter((c) => !budgets.some((b) => b.category === c));
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');
  const selected = category || unused[0] || '';

  async function add(e: FormEvent) {
    e.preventDefault();
    setError('');
    const value = Number(limit);
    if (!value || value <= 0) return setError('Enter a limit greater than 0');
    try {
      await addBudget({ category: selected, limit: value }).unwrap();
      setLimit('');
      setCategory('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function edit(id: string, cat: string, current: number) {
    const input = prompt(`New monthly limit for ${cat}`, String(current));
    if (input === null) return;
    const value = Number(input);
    if (!value || value <= 0) return alert('Enter a limit greater than 0');
    try {
      await updateBudget({ id, category: cat, limit: value }).unwrap();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Budgets</h1>
          <p className="muted">Monthly limits · {monthLabel(now.getFullYear(), now.getMonth())}</p>
        </div>
      </header>

      {unused.length > 0 && (
        <form className="card row wrap" onSubmit={add}>
          <select value={selected} onChange={(e) => setCategory(e.target.value)}>
            {unused.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input type="number" min="1" placeholder="Monthly limit (₹)" value={limit} onChange={(e) => setLimit(e.target.value)} required />
          <button type="submit" disabled={addState.isLoading}>Add budget</button>
          {error && <span className="error">{error}</span>}
        </form>
      )}

      <div className="card">
        {isLoading && <p className="muted">Loading…</p>}
        {!isLoading && budgets.length === 0 && <p className="muted empty">No budgets yet. Add your first one above.</p>}
        {budgets.map((b) => (
          <div key={b.id} className="budget-row">
            <div className="grow"><BudgetProgress {...b} /></div>
            <button className="ghost small" onClick={() => edit(b.id, b.category, b.limit)}>Edit</button>
            <button
              className="ghost small danger"
              onClick={() => confirm(`Delete the ${b.category} budget (${formatMoney(b.limit)})?`) && deleteBudget(b.id)}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

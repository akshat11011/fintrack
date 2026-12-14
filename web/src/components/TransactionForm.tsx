import { useState, type FormEvent } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, fromDateInput, toDateInput } from '../lib/format';
import { errorMessage, useAddTransactionMutation, useUpdateTransactionMutation } from '../store/api';
import type { Transaction, TxType } from '../types';

interface Props {
  editing?: Transaction | null;
  onClose: () => void;
}

/** Modal form used for both "add" and "edit". */
export default function TransactionForm({ editing, onClose }: Props) {
  const [type, setType] = useState<TxType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [category, setCategory] = useState(editing?.category ?? 'Food');
  const [note, setNote] = useState(editing?.note ?? '');
  const [date, setDate] = useState(toDateInput(editing?.date ?? Date.now()));
  const [error, setError] = useState('');

  const [add, addState] = useAddTransactionMutation();
  const [update, updateState] = useUpdateTransactionMutation();
  const saving = addState.isLoading || updateState.isLoading;
  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const switchType = (t: TxType) => {
    setType(t);
    setCategory(t === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) return setError('Enter an amount greater than 0');
    const body = { type, amount: value, category, note: note.trim(), date: fromDateInput(date) };
    try {
      if (editing) await update({ id: editing.id, ...body }).unwrap();
      else await add(body).unwrap();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{editing ? 'Edit transaction' : 'Add transaction'}</h2>

        <div className="segmented">
          {(['expense', 'income'] as const).map((t) => (
            <button type="button" key={t} className={type === t ? `active ${t}` : ''} onClick={() => switchType(t)}>
              {t === 'expense' ? 'Expense' : 'Income'}
            </button>
          ))}
        </div>

        <label>
          Amount (₹)
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Note (optional)
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Dinner with friends" />
        </label>

        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}

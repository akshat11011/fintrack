import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import MonthSwitcher, { useCurrentMonth } from '../components/MonthSwitcher';
import TransactionForm from '../components/TransactionForm';
import { CATEGORY_COLORS, formatDate, formatMoney, monthRange, timeZone } from '../lib/format';
import { useGetSummaryQuery, useGetTransactionsQuery } from '../store/api';
import { useAppSelector } from '../store';

export default function Dashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const [{ year, month }, setMonth] = useState(useCurrentMonth());
  const [showForm, setShowForm] = useState(false);
  const range = useMemo(() => monthRange(year, month), [year, month]);

  const { data: summary, isLoading, isError } = useGetSummaryQuery({ ...range, tz: timeZone });
  const { data: recent } = useGetTransactionsQuery({ ...range, limit: 5 });

  const daily = summary?.daily.map((d) => ({ ...d, label: d.day.slice(8) })) ?? [];

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Hi {user?.name.split(' ')[0]} 👋</h1>
          <p className="muted">Here's your money at a glance.</p>
        </div>
        <div className="row">
          <MonthSwitcher year={year} month={month} onChange={(y, m) => setMonth({ year: y, month: m })} />
          <button onClick={() => setShowForm(true)}>+ Add</button>
        </div>
      </header>

      {isError && <p className="error">Could not load your summary. Is the backend running?</p>}

      <section className="stats">
        <StatCard label="Income" value={summary?.income} tone="income" loading={isLoading} />
        <StatCard label="Expenses" value={summary?.expense} tone="expense" loading={isLoading} />
        <StatCard label="Balance" value={summary?.balance} tone={summary && summary.balance < 0 ? 'expense' : 'neutral'} loading={isLoading} />
      </section>

      <section className="grid-2">
        <div className="card">
          <h3>Daily cash flow</h3>
          {daily.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} />
                <YAxis stroke="var(--muted)" fontSize={12} width={60} />
                <Tooltip formatter={(v) => formatMoney(Number(v))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)' }} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="var(--income)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expense" fill="var(--expense)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty text="No transactions this month yet." />
          )}
        </div>

        <div className="card">
          <h3>Spending by category</h3>
          {summary?.byCategory.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={summary.byCategory} dataKey="total" nameKey="category" innerRadius={60} outerRadius={95} paddingAngle={2}>
                  {summary.byCategory.map((c) => (
                    <Cell key={c.category} fill={CATEGORY_COLORS[c.category] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatMoney(Number(v))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <Empty text="No expenses this month yet." />
          )}
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <h3>Budgets</h3>
          {summary?.budgets.length ? (
            summary.budgets.map((b) => <BudgetProgress key={b.id} {...b} />)
          ) : (
            <Empty text="No budgets yet. Add one on the Budgets page." />
          )}
        </div>

        <div className="card">
          <h3>Recent transactions</h3>
          {recent?.items.length ? (
            <ul className="tx-list">
              {recent.items.map((t) => (
                <li key={t.id}>
                  <span className="dot" style={{ background: CATEGORY_COLORS[t.category] }} />
                  <div className="grow">
                    <div>{t.note || t.category}</div>
                    <div className="muted small">{t.category} · {formatDate(t.date)}</div>
                  </div>
                  <strong className={t.type}>{t.type === 'expense' ? '−' : '+'}{formatMoney(t.amount)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="Nothing here yet." />
          )}
        </div>
      </section>

      {showForm && <TransactionForm onClose={() => setShowForm(false)} />}
    </>
  );
}

function StatCard({ label, value, tone, loading }: { label: string; value?: number; tone: string; loading: boolean }) {
  return (
    <div className={`card stat ${tone}`}>
      <span className="muted">{label}</span>
      <strong>{loading ? '…' : formatMoney(value ?? 0)}</strong>
    </div>
  );
}

export function BudgetProgress({ category, limit, spent, percent }: { category: string; limit: number; spent: number; percent: number }) {
  const level = percent >= 100 ? 'over' : percent >= 80 ? 'warn' : 'ok';
  return (
    <div className="budget">
      <div className="row between">
        <span>{category}</span>
        <span className="muted small">{formatMoney(spent)} / {formatMoney(limit)}</span>
      </div>
      <div className="progress"><div className={level} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
      {percent >= 100 && <span className="error small">Over budget by {formatMoney(spent - limit)}</span>}
    </div>
  );
}

const Empty = ({ text }: { text: string }) => <p className="muted empty">{text}</p>;

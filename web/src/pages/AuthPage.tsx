import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { loggedIn } from '../store/authSlice';
import { errorMessage, useLoginMutation, useRegisterMutation } from '../store/api';

/** One component for both /login and /register. */
export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const token = useAppSelector((s) => s.auth.token);
  const dispatch = useAppDispatch();
  const [login, loginState] = useLoginMutation();
  const [register, registerState] = useRegisterMutation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const loading = loginState.isLoading || registerState.isLoading;
  const isRegister = mode === 'register';

  if (token) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = isRegister
        ? await register(form).unwrap()
        : await login({ email: form.email, password: form.password }).unwrap();
      dispatch(loggedIn(res));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit}>
        <div className="brand big">₹ FinTrack</div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">Track spending, set budgets and stay in sync across web and mobile.</p>

        {isRegister && (
          <label>
            Name
            <input value={form.name} onChange={set('name')} minLength={2} required autoFocus />
          </label>
        )}
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} required autoFocus={!isRegister} />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} minLength={isRegister ? 6 : 1} required />
        </label>

        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>{loading ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}</button>

        <p className="muted small center">
          {isRegister ? 'Already have an account? ' : "Don't have an account? "}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Sign up'}</Link>
        </p>
      </form>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAppDispatch, useAppSelector, loggedOut } from '../store';
import { api } from '../store/api';
import { connectSocket, disconnectSocket } from '../lib/socket';

type Theme = 'light' | 'dark';

function useTheme() {
  // index.html already picked the theme before the first paint; start from that.
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('ft-theme', theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))] as const;
}

/** Shell for logged-in pages: sidebar, theme toggle and the live-update socket. */
export default function Layout() {
  const { token, user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const [theme, toggleTheme] = useTheme();
  const [live, setLive] = useState(false);

  // Real-time: when another device changes data, re-fetch everything that depends on it.
  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);
    socket.on('connect', () => setLive(true));
    socket.on('disconnect', () => setLive(false));
    socket.on('data:changed', () => {
      dispatch(api.util.invalidateTags(['Transactions', 'Budgets', 'Summary']));
    });
    return () => disconnectSocket();
  }, [token, dispatch]);

  if (!token) return <Navigate to="/login" replace />;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">₹ FinTrack</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/transactions">Transactions</NavLink>
          <NavLink to="/budgets">Budgets</NavLink>
        </nav>
        <div className="sidebar-footer">
          <span className={`live-dot ${live ? 'on' : ''}`} title={live ? 'Live sync on' : 'Offline'} />
          <span className="muted small">{live ? 'Live' : 'Connecting…'}</span>
          <button className="ghost" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
        <div className="user-box">
          <div>
            <strong>{user?.name}</strong>
            <div className="muted small">{user?.email}</div>
          </div>
          <button className="ghost" onClick={() => dispatch(loggedOut())}>Log out</button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

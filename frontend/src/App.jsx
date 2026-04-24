import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import { api, getToken, clearToken } from './api.js';
import Login from './pages/Login.jsx';
import Sites from './pages/Sites.jsx';
import SiteDetail from './pages/SiteDetail.jsx';
import Users from './pages/Users.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const nav = useNavigate();

  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api('/api/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => { clearToken(); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 40 }}>Loading…</div>;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={setUser} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  function logout() {
    clearToken();
    setUser(null);
    nav('/login');
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Hostingan</h1>
        <NavLink to="/sites">Sites</NavLink>
        {user.role === 'admin' && <NavLink to="/users">Users</NavLink>}
        <div style={{ position: 'absolute', bottom: 16, left: 16, right: 16 }}>
          <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
            {user.username} <span className="pill">{user.role}</span>
          </div>
          <button className="secondary" onClick={logout}>Logout</button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/sites" replace />} />
          <Route path="/sites" element={<Sites user={user} />} />
          <Route path="/sites/:id" element={<SiteDetail user={user} />} />
          {user.role === 'admin' && <Route path="/users" element={<Users />} />}
          <Route path="*" element={<Navigate to="/sites" replace />} />
        </Routes>
      </main>
    </div>
  );
}

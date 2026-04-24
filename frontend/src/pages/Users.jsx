import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Users() {
  const [list, setList] = useState([]);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState({ email: '', username: '', password: '', role: 'user' });

  async function load() {
    try { setList((await api('/api/users')).users); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    try {
      await api('/api/users', { method: 'POST', body: JSON.stringify(form) });
      setForm({ email: '', username: '', password: '', role: 'user' });
      load();
    } catch (e) { setErr(e.message); }
  }

  async function remove(id) {
    if (!confirm('Delete this user?')) return;
    try { await api(`/api/users/${id}`, { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); }
  }

  return (
    <div>
      <h2>Users</h2>
      {err && <div className="error">{err}</div>}

      <div className="card">
        <h3>Create user</h3>
        <form onSubmit={create}>
          <div className="row">
            <div>
              <label>Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label>Username</label>
              <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </div>
            <div>
              <label>Password</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div>
              <label>Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="user">user</option>
                <option value="admin">admin</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button>Create user</button>
          </div>
        </form>
      </div>

      <div className="card">
        <table>
          <thead><tr><th>ID</th><th>Email</th><th>Username</th><th>Role</th><th /></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td><td>{u.email}</td><td>{u.username}</td><td>{u.role}</td>
                <td><button className="danger" onClick={() => remove(u.id)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

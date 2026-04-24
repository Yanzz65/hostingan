import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Sites() {
  const [sites, setSites] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [err, setErr] = useState(null);

  async function load() {
    try { setSites((await api('/api/sites')).sites); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, flex: 1 }}>Sites</h2>
        <div style={{ flex: 0 }}>
          <button onClick={() => setShowNew(true)}>+ New site</button>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="card">
        <table>
          <thead>
            <tr><th>Name</th><th>Domain</th><th>Type</th><th>Port</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {sites.map((s) => (
              <tr key={s.id}>
                <td><Link to={`/sites/${s.id}`}>{s.name}</Link></td>
                <td>{s.domain}</td>
                <td><span className="pill">{s.type}</span></td>
                <td>{s.port}</td>
                <td>
                  {s.enabled ? <span className="pill ok">enabled</span> : <span className="pill off">disabled</span>}
                </td>
                <td><Link to={`/sites/${s.id}`}>manage</Link></td>
              </tr>
            ))}
            {sites.length === 0 && (
              <tr><td colSpan="6" className="muted">No sites yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {showNew && <NewSite onClose={() => setShowNew(false)} onCreated={load} />}
    </div>
  );
}

function NewSite({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [type, setType] = useState('static');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api('/api/sites', {
        method: 'POST',
        body: JSON.stringify({ name, domain, type }),
      });
      onCreated();
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>New site</h2>
      <form onSubmit={submit}>
        <div className="row">
          <div>
            <label>Name (slug)</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-site" />
          </div>
          <div>
            <label>Domain</label>
            <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="my-site.example.com" />
          </div>
          <div>
            <label>Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="static">Static HTML</option>
              <option value="php">PHP</option>
              <option value="node">Node.js</option>
            </select>
          </div>
        </div>
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: 16 }}>
          <button disabled={busy}>{busy ? 'Creating…' : 'Create site'}</button>
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

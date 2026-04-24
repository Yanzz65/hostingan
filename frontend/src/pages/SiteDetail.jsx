import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api, upload } from '../api.js';

export default function SiteDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [err, setErr] = useState(null);

  async function load() {
    try { setData(await api(`/api/sites/${id}`)); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, [id]);

  if (!data) return err ? <div className="error">{err}</div> : <div>Loading…</div>;
  const { site, runtime } = data;

  async function act(action) {
    try {
      await api(`/api/sites/${id}/${action}`, { method: 'POST' });
      await load();
    } catch (e) { setErr(e.message); }
  }

  async function remove() {
    if (!confirm(`Delete site "${site.name}"? This removes files and nginx config.`)) return;
    try {
      await api(`/api/sites/${id}`, { method: 'DELETE' });
      nav('/sites');
    } catch (e) { setErr(e.message); }
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <Link to="/sites">← All sites</Link>
          <h2 style={{ margin: '4px 0' }}>{site.name}</h2>
          <div className="muted">{site.domain} • {site.type} • port {site.port}</div>
        </div>
        <div style={{ flex: 0, display: 'flex', gap: 8 }}>
          {site.enabled
            ? <button className="secondary" onClick={() => act('disable')}>Disable</button>
            : <button onClick={() => act('enable')}>Enable</button>}
          {site.type === 'node' && <button className="secondary" onClick={() => act('restart')}>Restart</button>}
          <button className="danger" onClick={remove}>Delete</button>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {runtime && (
        <div className="card">
          <h2>Runtime</h2>
          <pre>{JSON.stringify(runtime, null, 2)}</pre>
        </div>
      )}

      <div className="tabs">
        {['overview', 'files', 'databases', 'tunnel'].map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'overview' && <Overview site={site} />}
      {tab === 'files' && <Files siteId={site.id} />}
      {tab === 'databases' && <Databases siteId={site.id} />}
      {tab === 'tunnel' && <Tunnel siteId={site.id} site={site} onChange={load} />}
    </div>
  );
}

function Overview({ site }) {
  return (
    <div className="card">
      <h2>Overview</h2>
      <table>
        <tbody>
          <tr><th>ID</th><td>{site.id}</td></tr>
          <tr><th>Name</th><td>{site.name}</td></tr>
          <tr><th>Domain</th><td>{site.domain}</td></tr>
          <tr><th>Type</th><td>{site.type}</td></tr>
          <tr><th>Local port</th><td>127.0.0.1:{site.port}</td></tr>
          <tr><th>Enabled</th><td>{site.enabled ? 'yes' : 'no'}</td></tr>
          <tr><th>Tunnel hostname</th><td>{site.tunnel_hostname || <span className="muted">—</span>}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

function Files({ siteId }) {
  const [dir, setDir] = useState('.');
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [editing, setEditing] = useState(null);

  async function load(p = dir) {
    try {
      const r = await api(`/api/sites/${siteId}/files?path=${encodeURIComponent(p)}`);
      setData(r);
      setErr(null);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(dir); }, [dir]);

  async function open(entry) {
    const next = dir === '.' ? entry.name : `${dir}/${entry.name}`;
    if (entry.directory) { setDir(next); return; }
    try {
      const r = await api(`/api/sites/${siteId}/files?path=${encodeURIComponent(next)}`);
      setEditing({ path: next, content: r.content });
    } catch (e) { setErr(e.message); }
  }

  async function save() {
    try {
      await api(`/api/sites/${siteId}/files`, { method: 'PUT', body: JSON.stringify(editing) });
      setEditing(null);
      load();
    } catch (e) { setErr(e.message); }
  }

  async function remove(entry) {
    const target = dir === '.' ? entry.name : `${dir}/${entry.name}`;
    if (!confirm(`Delete ${target}?`)) return;
    try {
      await api(`/api/sites/${siteId}/files?path=${encodeURIComponent(target)}`, { method: 'DELETE' });
      load();
    } catch (e) { setErr(e.message); }
  }

  async function handleUpload(file) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('path', dir);
    try {
      await upload(`/api/sites/${siteId}/files/upload`, fd);
      load();
    } catch (e) { setErr(e.message); }
  }

  if (editing) {
    return (
      <div className="card">
        <h2>Edit: {editing.path}</h2>
        <textarea
          rows={20}
          value={editing.content}
          onChange={(e) => setEditing({ ...editing, content: e.target.value })}
        />
        <div className="row" style={{ marginTop: 12 }}>
          <button onClick={save}>Save</button>
          <button className="secondary" onClick={() => setEditing(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <div>
          <strong>/</strong>{dir === '.' ? '' : dir}
          {dir !== '.' && (
            <button
              className="secondary"
              style={{ marginLeft: 12 }}
              onClick={() => {
                const parts = dir.split('/').filter(Boolean);
                parts.pop();
                setDir(parts.length ? parts.join('/') : '.');
              }}
            >
              ↑ Up
            </button>
          )}
        </div>
        <div style={{ flex: 0 }}>
          <input type="file" onChange={(e) => e.target.files[0] && handleUpload(e.target.files[0])} />
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {data && data.type === 'dir' && (
        <table>
          <thead><tr><th>Name</th><th>Size</th><th /></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.name}>
                <td><a href="#" onClick={(ev) => { ev.preventDefault(); open(e); }}>{e.directory ? '📁' : '📄'} {e.name}</a></td>
                <td>{e.directory ? '—' : e.size}</td>
                <td><button className="danger" onClick={() => remove(e)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Databases({ siteId }) {
  const [list, setList] = useState([]);
  const [err, setErr] = useState(null);
  const [created, setCreated] = useState(null);

  async function load() {
    try { setList((await api(`/api/sites/${siteId}/databases`)).databases); }
    catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, [siteId]);

  async function create() {
    try { setCreated(await api(`/api/sites/${siteId}/databases`, { method: 'POST' })); await load(); }
    catch (e) { setErr(e.message); }
  }

  async function remove(id) {
    if (!confirm('Drop this database?')) return;
    try { await api(`/api/sites/${siteId}/databases/${id}`, { method: 'DELETE' }); await load(); }
    catch (e) { setErr(e.message); }
  }

  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <h2 style={{ flex: 1, margin: 0 }}>Databases</h2>
        <button style={{ flex: 0 }} onClick={create}>+ Create MySQL database</button>
      </div>
      {err && <div className="error">{err}</div>}
      {created && (
        <div className="card" style={{ background: '#1e2e1e' }}>
          <strong>Credentials (shown once):</strong>
          <pre>{JSON.stringify(created, null, 2)}</pre>
        </div>
      )}
      <table>
        <thead><tr><th>DB name</th><th>DB user</th><th /></tr></thead>
        <tbody>
          {list.map((d) => (
            <tr key={d.id}>
              <td>{d.db_name}</td>
              <td>{d.db_user}</td>
              <td><button className="danger" onClick={() => remove(d.id)}>Drop</button></td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan="3" className="muted">No databases.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Tunnel({ siteId, site, onChange }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState(null);
  const [hostname, setHostname] = useState(site.tunnel_hostname || '');

  async function load() {
    try { setInfo(await api(`/api/sites/${siteId}/tunnel`)); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, [siteId]);

  async function bind() {
    try {
      await api(`/api/sites/${siteId}/tunnel/bind`, { method: 'POST', body: JSON.stringify({ hostname }) });
      await load();
      onChange && onChange();
    } catch (e) { setErr(e.message); }
  }

  async function unbind() {
    try {
      await api(`/api/sites/${siteId}/tunnel/unbind`, { method: 'POST' });
      await load();
      onChange && onChange();
    } catch (e) { setErr(e.message); }
  }

  return (
    <div className="card">
      <h2>Cloudflare Tunnel</h2>
      {err && <div className="error">{err}</div>}
      {info && !info.configured && (
        <p className="muted">
          Panel is not configured with Cloudflare credentials. Set <code>CLOUDFLARE_API_TOKEN</code>,
          {' '}<code>CLOUDFLARE_ACCOUNT_ID</code> and <code>CLOUDFLARE_TUNNEL_ID</code> in backend <code>.env</code>.
        </p>
      )}
      {info && info.configured && (
        <>
          <label>Public hostname (must be on a domain added to your CF account)</label>
          <input value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="my-site.example.com" />
          <div className="row" style={{ marginTop: 12 }}>
            <button onClick={bind} disabled={!hostname}>Bind to tunnel</button>
            {site.tunnel_hostname && <button className="secondary" onClick={unbind}>Unbind</button>}
          </div>
          <h3 style={{ marginTop: 20 }}>Current ingress rules</h3>
          <pre>{JSON.stringify(info.ingress, null, 2)}</pre>
        </>
      )}
    </div>
  );
}

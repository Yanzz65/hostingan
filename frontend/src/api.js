const TOKEN_KEY = 'hostingan.token';

export function getToken() { return localStorage.getItem(TOKEN_KEY); }
export function setToken(t) { localStorage.setItem(TOKEN_KEY, t); }
export function clearToken() { localStorage.removeItem(TOKEN_KEY); }

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const ct = res.headers.get('content-type') || '';
  const body = ct.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const msg = typeof body === 'object' ? body.error || JSON.stringify(body) : body;
    const err = new Error(typeof msg === 'string' ? msg : 'request failed');
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

export async function upload(path, formData) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { method: 'POST', headers, body: formData });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t);
  }
  return res.json();
}

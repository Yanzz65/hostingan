import { config } from '../config.js';

const BASE = 'https://api.cloudflare.com/client/v4';

function headers() {
  return {
    Authorization: `Bearer ${config.cloudflare.apiToken}`,
    'Content-Type': 'application/json',
  };
}

export function isConfigured() {
  return Boolean(
    config.cloudflare.apiToken &&
      config.cloudflare.accountId &&
      config.cloudflare.tunnelId
  );
}

export async function getTunnelConfig() {
  if (!isConfigured()) throw new Error('cloudflare tunnel not configured');
  const url = `${BASE}/accounts/${config.cloudflare.accountId}/cfd_tunnel/${config.cloudflare.tunnelId}/configurations`;
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) throw new Error(`cloudflare api ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.result?.config || { ingress: [] };
}

export async function putTunnelConfig(cfg) {
  const url = `${BASE}/accounts/${config.cloudflare.accountId}/cfd_tunnel/${config.cloudflare.tunnelId}/configurations`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: headers(),
    body: JSON.stringify({ config: cfg }),
  });
  if (!res.ok) throw new Error(`cloudflare api ${res.status}: ${await res.text()}`);
  return res.json();
}

/**
 * Upsert an ingress rule mapping `hostname` -> `http://127.0.0.1:port`.
 * Always keeps a catch-all 404 rule at the end.
 */
export async function upsertIngress(hostname, port) {
  const cfg = await getTunnelConfig();
  const ingress = (cfg.ingress || []).filter(
    (r) => r.hostname !== hostname && r.service !== 'http_status:404'
  );
  ingress.push({ hostname, service: `http://127.0.0.1:${port}` });
  ingress.push({ service: 'http_status:404' });
  return putTunnelConfig({ ...cfg, ingress });
}

export async function removeIngress(hostname) {
  const cfg = await getTunnelConfig();
  const ingress = (cfg.ingress || []).filter(
    (r) => r.hostname !== hostname && r.service !== 'http_status:404'
  );
  ingress.push({ service: 'http_status:404' });
  return putTunnelConfig({ ...cfg, ingress });
}

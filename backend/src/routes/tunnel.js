import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth, asyncHandler } from '../middleware.js';
import { isConfigured, upsertIngress, removeIngress, getTunnelConfig } from '../services/cloudflare.js';

export const tunnelRouter = Router({ mergeParams: true });
tunnelRouter.use(requireAuth);

function loadSite(id, user) {
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
  if (!site) return null;
  if (user.role !== 'admin' && site.owner_id !== user.id) return null;
  return site;
}

tunnelRouter.get('/', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const configured = isConfigured();
  let ingress = [];
  if (configured) {
    try { ingress = (await getTunnelConfig()).ingress || []; } catch (e) { return res.status(502).json({ error: e.message, configured }); }
  }
  res.json({ configured, hostname: site.tunnel_hostname, ingress });
}));

const bindSchema = z.object({ hostname: z.string().min(3).max(253) });

tunnelRouter.post('/bind', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  if (!isConfigured()) return res.status(400).json({ error: 'cloudflare tunnel not configured on panel' });
  const parsed = bindSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  await upsertIngress(parsed.data.hostname, site.port);
  db.prepare('UPDATE sites SET tunnel_hostname = ? WHERE id = ?').run(parsed.data.hostname, site.id);
  res.json({ ok: true });
}));

tunnelRouter.post('/unbind', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  if (!isConfigured()) return res.status(400).json({ error: 'cloudflare tunnel not configured on panel' });
  if (!site.tunnel_hostname) return res.json({ ok: true });
  await removeIngress(site.tunnel_hostname);
  db.prepare('UPDATE sites SET tunnel_hostname = NULL WHERE id = ?').run(site.id);
  res.json({ ok: true });
}));

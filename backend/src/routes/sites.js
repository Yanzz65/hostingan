import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../middleware.js';
import { asyncHandler } from '../middleware.js';
import {
  writeVhost,
  removeVhost,
  reloadNginx,
  ensureSiteDir,
} from '../services/nginx.js';
import {
  startNodeSite,
  stopNodeSite,
  restartNodeSite,
  statusNodeSite,
} from '../services/pm2.js';
import { allocatePort } from '../services/ports.js';
import { isConfigured as cfReady, removeIngress } from '../services/cloudflare.js';

export const sitesRouter = Router();
sitesRouter.use(requireAuth);

function visibleSites(user) {
  if (user.role === 'admin') {
    return db.prepare('SELECT * FROM sites ORDER BY id DESC').all();
  }
  return db.prepare('SELECT * FROM sites WHERE owner_id = ? ORDER BY id DESC').all(user.id);
}

function loadSite(id, user) {
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
  if (!site) return null;
  if (user.role !== 'admin' && site.owner_id !== user.id) return null;
  return site;
}

sitesRouter.get('/', (req, res) => {
  res.json({ sites: visibleSites(req.user) });
});

const createSchema = z.object({
  name: z.string().min(2).max(32).regex(/^[a-z0-9-]+$/),
  domain: z.string().min(3).max(253),
  type: z.enum(['static', 'php', 'node']),
  owner_id: z.number().int().optional(),
  node_entry: z.string().optional(),
  node_env: z.string().optional(),
});

sitesRouter.post('/', asyncHandler(async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const body = parsed.data;
  const ownerId = req.user.role === 'admin' && body.owner_id ? body.owner_id : req.user.id;
  const port = allocatePort();
  try {
    const info = db
      .prepare(
        `INSERT INTO sites (owner_id, name, domain, type, port, node_entry, node_env, enabled)
         VALUES (?,?,?,?,?,?,?,1)`
      )
      .run(
        ownerId,
        body.name,
        body.domain,
        body.type,
        port,
        body.node_entry || null,
        body.node_env || null
      );
    const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(info.lastInsertRowid);
    ensureSiteDir(site);
    writeVhost(site);
    const reload = reloadNginx();
    if (body.type === 'node') {
      await startNodeSite(site);
    }
    res.status(201).json({ site, nginx: reload });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'name or domain already exists' });
    }
    throw err;
  }
}));

sitesRouter.get('/:id', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.id, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  let runtime = null;
  if (site.type === 'node') {
    try { runtime = await statusNodeSite(site); } catch (e) { runtime = { error: e.message }; }
  }
  res.json({ site, runtime });
}));

sitesRouter.delete('/:id', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.id, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  if (site.type === 'node') {
    try { await stopNodeSite(site); } catch { /* ignore */ }
  }
  removeVhost(site);
  reloadNginx();
  if (site.tunnel_hostname && cfReady()) {
    try { await removeIngress(site.tunnel_hostname); } catch { /* ignore */ }
  }
  db.prepare('DELETE FROM sites WHERE id = ?').run(site.id);
  res.json({ ok: true });
}));

sitesRouter.post('/:id/enable', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.id, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  db.prepare('UPDATE sites SET enabled = 1 WHERE id = ?').run(site.id);
  const updated = { ...site, enabled: 1 };
  writeVhost(updated);
  reloadNginx();
  if (updated.type === 'node') {
    try { await startNodeSite(updated); } catch { /* running already */ }
  }
  res.json({ ok: true });
}));

sitesRouter.post('/:id/disable', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.id, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  db.prepare('UPDATE sites SET enabled = 0 WHERE id = ?').run(site.id);
  const updated = { ...site, enabled: 0 };
  writeVhost(updated);
  reloadNginx();
  if (updated.type === 'node') {
    try { await stopNodeSite(updated); } catch { /* ignore */ }
  }
  res.json({ ok: true });
}));

sitesRouter.post('/:id/restart', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.id, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  if (site.type !== 'node') return res.status(400).json({ error: 'only node sites can be restarted' });
  await restartNodeSite(site);
  res.json({ ok: true });
}));

import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, asyncHandler } from '../middleware.js';
import { createDatabaseForSite, dropDatabase, ping } from '../services/mysql.js';

export const databasesRouter = Router({ mergeParams: true });
databasesRouter.use(requireAuth);

function loadSite(id, user) {
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
  if (!site) return null;
  if (user.role !== 'admin' && site.owner_id !== user.id) return null;
  return site;
}

databasesRouter.get('/', (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const dbs = db.prepare('SELECT id, db_name, db_user, created_at FROM databases WHERE site_id = ?').all(site.id);
  res.json({ databases: dbs });
});

databasesRouter.post('/', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const health = await ping();
  if (!health.ok) return res.status(503).json({ error: `mysql unavailable: ${health.error}` });
  const { dbName, dbUser, dbPassword } = await createDatabaseForSite(site.name);
  db.prepare(
    'INSERT INTO databases (site_id, db_name, db_user, db_password) VALUES (?,?,?,?)'
  ).run(site.id, dbName, dbUser, dbPassword);
  res.status(201).json({ db_name: dbName, db_user: dbUser, db_password: dbPassword });
}));

databasesRouter.delete('/:dbId', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const row = db.prepare('SELECT * FROM databases WHERE id = ? AND site_id = ?')
    .get(parseInt(req.params.dbId, 10), site.id);
  if (!row) return res.status(404).json({ error: 'not found' });
  try {
    await dropDatabase({ dbName: row.db_name, dbUser: row.db_user });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
  db.prepare('DELETE FROM databases WHERE id = ?').run(row.id);
  res.json({ ok: true });
}));

import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db } from '../db.js';
import { requireAuth, asyncHandler } from '../middleware.js';
import { siteDir } from '../services/nginx.js';

export const filesRouter = Router({ mergeParams: true });
filesRouter.use(requireAuth);

function loadSite(id, user) {
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
  if (!site) return null;
  if (user.role !== 'admin' && site.owner_id !== user.id) return null;
  return site;
}

function resolveSafe(site, rel) {
  const base = siteDir(site);
  const resolved = path.resolve(base, rel || '.');
  if (!resolved.startsWith(base + path.sep) && resolved !== base) {
    throw new Error('path escape detected');
  }
  return resolved;
}

filesRouter.get('/', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const rel = req.query.path || '.';
  const target = resolveSafe(site, rel);
  if (!fs.existsSync(target)) return res.status(404).json({ error: 'no such path' });
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (stat.size > 2 * 1024 * 1024) {
      return res.status(413).json({ error: 'file too large for inline view' });
    }
    const content = fs.readFileSync(target, 'utf8');
    return res.json({ type: 'file', path: rel, size: stat.size, content });
  }
  const entries = fs.readdirSync(target, { withFileTypes: true }).map((d) => {
    const full = path.join(target, d.name);
    const s = fs.statSync(full);
    return {
      name: d.name,
      directory: d.isDirectory(),
      size: s.size,
      mtime: s.mtimeMs,
    };
  });
  res.json({ type: 'dir', path: rel, entries });
}));

const writeSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
});

filesRouter.put('/', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const parsed = writeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const target = resolveSafe(site, parsed.data.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, parsed.data.content);
  res.json({ ok: true });
}));

const mkdirSchema = z.object({ path: z.string().min(1) });

filesRouter.post('/mkdir', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const parsed = mkdirSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const target = resolveSafe(site, parsed.data.path);
  fs.mkdirSync(target, { recursive: true });
  res.json({ ok: true });
}));

filesRouter.delete('/', asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  const rel = req.query.path;
  if (!rel) return res.status(400).json({ error: 'path required' });
  const target = resolveSafe(site, rel);
  fs.rmSync(target, { recursive: true, force: true });
  res.json({ ok: true });
}));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

filesRouter.post('/upload', upload.single('file'), asyncHandler(async (req, res) => {
  const site = loadSite(parseInt(req.params.siteId, 10), req.user);
  if (!site) return res.status(404).json({ error: 'not found' });
  if (!req.file) return res.status(400).json({ error: 'no file' });
  const destDir = resolveSafe(site, req.body.path || '.');
  fs.mkdirSync(destDir, { recursive: true });
  const target = path.join(destDir, req.file.originalname);
  if (!path.resolve(target).startsWith(siteDir(site))) {
    return res.status(400).json({ error: 'invalid destination' });
  }
  fs.writeFileSync(target, req.file.buffer);
  res.json({ ok: true, name: req.file.originalname, size: req.file.size });
}));

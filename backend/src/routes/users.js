import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { hashPassword } from '../auth.js';
import { requireAuth, requireAdmin } from '../middleware.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requireAdmin);

usersRouter.get('/', (req, res) => {
  const users = db
    .prepare('SELECT id, email, username, role, created_at FROM users ORDER BY id')
    .all();
  res.json({ users });
});

const createSchema = z.object({
  email: z.string().email(),
  username: z.string().min(2).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(6),
  role: z.enum(['admin', 'user']).default('user'),
});

usersRouter.post('/', (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { email, username, password, role } = parsed.data;
  const hash = hashPassword(password);
  try {
    const info = db
      .prepare('INSERT INTO users (email, username, password_hash, role) VALUES (?,?,?,?)')
      .run(email, username, hash, role);
    res.status(201).json({ id: info.lastInsertRowid, email, username, role });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'email or username already exists' });
    }
    throw err;
  }
});

usersRouter.delete('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id) return res.status(400).json({ error: 'cannot delete yourself' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

const passwordSchema = z.object({ password: z.string().min(6) });

usersRouter.post('/:id/password', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const hash = hashPassword(parsed.data.password);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
  res.json({ ok: true });
});

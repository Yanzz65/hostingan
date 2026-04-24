import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import './db.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { sitesRouter } from './routes/sites.js';
import { filesRouter } from './routes/files.js';
import { databasesRouter } from './routes/databases.js';
import { tunnelRouter } from './routes/tunnel.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const limiter = rateLimit({ windowMs: 60_000, max: 300 });
app.use('/api/', limiter);

app.get('/api/health', (req, res) => res.json({ ok: true, version: '0.1.0' }));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/sites', sitesRouter);
app.use('/api/sites/:siteId/files', filesRouter);
app.use('/api/sites/:siteId/databases', databasesRouter);
app.use('/api/sites/:siteId/tunnel', tunnelRouter);

// Serve built frontend if present
const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(here, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'internal error' });
});

app.listen(config.port, config.host, () => {
  console.log(`hostingan panel listening on http://${config.host}:${config.port}`);
});

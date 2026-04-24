import pm2 from 'pm2';
import path from 'node:path';
import fs from 'node:fs';
import { config } from '../config.js';

function connect() {
  return new Promise((resolve, reject) => {
    pm2.connect((err) => (err ? reject(err) : resolve()));
  });
}

function disconnect() {
  pm2.disconnect();
}

export async function startNodeSite(site) {
  const cwd = path.join(config.sitesRoot, site.name, 'public');
  fs.mkdirSync(cwd, { recursive: true });
  const entry = site.node_entry || 'index.js';
  const entryPath = path.join(cwd, entry);
  if (!fs.existsSync(entryPath)) {
    // Create a default entry so pm2 doesn't fail immediately.
    fs.writeFileSync(
      entryPath,
      `const http = require('http');
const port = process.env.PORT || ${site.port};
http.createServer((req,res)=>{res.end('Hello from ${site.domain}');}).listen(port,()=>console.log('listening '+port));
`
    );
  }
  await connect();
  try {
    await new Promise((resolve, reject) => {
      pm2.start(
        {
          name: `hostingan-${site.name}`,
          script: entryPath,
          cwd,
          env: {
            PORT: String(site.port),
            NODE_ENV: 'production',
            ...parseEnv(site.node_env),
          },
          autorestart: true,
          max_restarts: 10,
        },
        (err) => (err ? reject(err) : resolve())
      );
    });
  } finally {
    disconnect();
  }
}

export async function stopNodeSite(site) {
  await connect();
  try {
    await new Promise((resolve) => {
      pm2.delete(`hostingan-${site.name}`, () => resolve());
    });
  } finally {
    disconnect();
  }
}

export async function restartNodeSite(site) {
  await connect();
  try {
    await new Promise((resolve, reject) => {
      pm2.restart(`hostingan-${site.name}`, (err) => (err ? reject(err) : resolve()));
    });
  } finally {
    disconnect();
  }
}

export async function statusNodeSite(site) {
  await connect();
  try {
    return await new Promise((resolve) => {
      pm2.describe(`hostingan-${site.name}`, (err, list) => {
        if (err || !list || list.length === 0) return resolve({ running: false });
        const p = list[0];
        resolve({
          running: p.pm2_env.status === 'online',
          status: p.pm2_env.status,
          uptime: p.pm2_env.pm_uptime,
          restarts: p.pm2_env.restart_time,
          memory: p.monit?.memory,
          cpu: p.monit?.cpu,
        });
      });
    });
  } finally {
    disconnect();
  }
}

function parseEnv(raw) {
  if (!raw) return {};
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const idx = t.indexOf('=');
    if (idx === -1) continue;
    out[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
  }
  return out;
}

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { config } from '../config.js';

function siteDir(site) {
  return path.join(config.sitesRoot, site.name, 'public');
}

export function buildVhost(site) {
  const root = siteDir(site);
  const serverName = site.domain;
  if (site.type === 'static') {
    return `# managed by hostingan — do not edit by hand
server {
    listen 127.0.0.1:${site.port || 0};
    server_name ${serverName};
    root ${root};
    index index.html index.htm;
    location / { try_files $uri $uri/ =404; }
    access_log /var/log/nginx/${site.name}.access.log;
    error_log  /var/log/nginx/${site.name}.error.log;
}
`;
  }
  if (site.type === 'php') {
    return `# managed by hostingan — do not edit by hand
server {
    listen 127.0.0.1:${site.port || 0};
    server_name ${serverName};
    root ${root};
    index index.php index.html;
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \\.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:${config.php.fpmSock};
    }
    access_log /var/log/nginx/${site.name}.access.log;
    error_log  /var/log/nginx/${site.name}.error.log;
}
`;
  }
  if (site.type === 'node') {
    return `# managed by hostingan — do not edit by hand
server {
    listen 127.0.0.1:${site.port || 0};
    server_name ${serverName};
    location / {
        proxy_pass http://127.0.0.1:${site.port};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    access_log /var/log/nginx/${site.name}.access.log;
    error_log  /var/log/nginx/${site.name}.error.log;
}
`;
  }
  throw new Error(`unknown site type: ${site.type}`);
}

export function writeVhost(site) {
  const conf = buildVhost(site);
  const available = path.join(config.nginx.sitesAvailable, `hostingan-${site.name}.conf`);
  const enabled = path.join(config.nginx.sitesEnabled, `hostingan-${site.name}.conf`);
  fs.mkdirSync(path.dirname(available), { recursive: true });
  fs.writeFileSync(available, conf);
  if (site.enabled) {
    try { fs.unlinkSync(enabled); } catch { /* ignore */ }
    fs.symlinkSync(available, enabled);
  } else {
    try { fs.unlinkSync(enabled); } catch { /* ignore */ }
  }
  return { available, enabled };
}

export function removeVhost(site) {
  const available = path.join(config.nginx.sitesAvailable, `hostingan-${site.name}.conf`);
  const enabled = path.join(config.nginx.sitesEnabled, `hostingan-${site.name}.conf`);
  try { fs.unlinkSync(enabled); } catch { /* ignore */ }
  try { fs.unlinkSync(available); } catch { /* ignore */ }
}

export function reloadNginx() {
  try {
    execSync(config.nginx.reloadCmd, { stdio: 'pipe' });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.stderr?.toString() || err.message };
  }
}

export function ensureSiteDir(site) {
  const dir = siteDir(site);
  fs.mkdirSync(dir, { recursive: true });
  // drop a placeholder index if empty
  const entries = fs.readdirSync(dir);
  if (entries.length === 0) {
    const ext = site.type === 'php' ? 'php' : 'html';
    const body =
      site.type === 'php'
        ? `<?php echo "Hello from ${site.domain}!"; ?>\n`
        : `<!doctype html><meta charset="utf-8"><title>${site.domain}</title><h1>Hello from ${site.domain}</h1><p>Your site is live.</p>\n`;
    fs.writeFileSync(path.join(dir, `index.${ext}`), body);
  }
  return dir;
}

export { siteDir };

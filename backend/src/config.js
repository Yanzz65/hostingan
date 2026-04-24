import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(process.cwd());

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret',
  dataDir: path.resolve(root, process.env.DATA_DIR || './data'),
  sitesRoot: process.env.SITES_ROOT || '/var/www/hostingan',
  nginx: {
    sitesAvailable: process.env.NGINX_SITES_AVAILABLE || '/etc/nginx/sites-available',
    sitesEnabled: process.env.NGINX_SITES_ENABLED || '/etc/nginx/sites-enabled',
    reloadCmd: process.env.NGINX_RELOAD_CMD || 'sudo systemctl reload nginx',
  },
  php: {
    fpmSock: process.env.PHP_FPM_SOCK || '/run/php/php8.3-fpm.sock',
  },
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    rootUser: process.env.MYSQL_ROOT_USER || 'root',
    rootPassword: process.env.MYSQL_ROOT_PASSWORD || '',
  },
  cloudflare: {
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    tunnelId: process.env.CLOUDFLARE_TUNNEL_ID || '',
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    password: process.env.ADMIN_PASSWORD || 'changeme',
  },
};

fs.mkdirSync(config.dataDir, { recursive: true });

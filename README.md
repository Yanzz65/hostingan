# Hostingan

A lightweight web hosting control panel that runs on a **single VPS** (including
NAT VPS without a public IP). Think of it as a tiny cPanel/Pterodactyl-for-websites:

- Admin creates hosting accounts
- Each account can host multiple sites (**static**, **PHP**, or **Node.js**)
- Auto-generated Nginx vhosts (bound to `127.0.0.1:<port>`)
- Built-in file manager + MySQL database provisioning
- Optional **Cloudflare Tunnel** integration to expose sites to the public
  internet without opening ports 80/443 on your VPS

## Architecture

```
+-------------------+            +-----------------+
|   Browser / UI    | <—HTTPS—>  |  Cloudflare     |
+-------------------+            |  (tunnel edge)  |
                                 +--------+--------+
                                          |  outbound tunnel
                                          v
                                 +-------------------+
                                 |   Your NAT VPS    |
                                 |  cloudflared      |
                                 |     |             |
                                 |     v             |
                                 |  127.0.0.1:<port> |
                                 |  nginx vhost      |
                                 |     |             |
                                 |     v             |
                                 |  static | php-fpm | node (pm2)
                                 +-------------------+
```

The panel itself is just another site (Express + React SPA) that listens on
`127.0.0.1:3000` by default.

## Tech

- Backend: Node.js + Express, SQLite (via `better-sqlite3`), JWT auth, PM2
- Frontend: React + Vite SPA (served statically by the backend in production)
- Runtime: Nginx (vhost generation), PHP-FPM (PHP sites), PM2 (Node sites), MySQL (user DBs)
- Tunnel: `cloudflared` + Cloudflare API (optional)

## Quick start (production on a fresh Ubuntu VPS)

```bash
# 1. Run the installer (installs Node, Nginx, PHP-FPM, MySQL, cloudflared, creates users)
curl -fsSL https://raw.githubusercontent.com/Yanzz65/hostingan/main/scripts/install.sh | sudo bash

# 2. Deploy the panel
sudo git clone https://github.com/Yanzz65/hostingan /opt/hostingan
cd /opt/hostingan
sudo chown -R hostingan:hostingan /opt/hostingan
sudo -u hostingan npm install
sudo -u hostingan npm run build

# 3. Configure
sudo -u hostingan cp backend/.env.example backend/.env
sudo -u hostingan nano backend/.env   # set JWT_SECRET, MYSQL_ROOT_PASSWORD, ADMIN_*, CLOUDFLARE_*

# 4. Seed the admin user
sudo -u hostingan node backend/src/seed.js

# 5. Install systemd unit and start
sudo cp scripts/systemd/hostingan.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now hostingan
sudo systemctl status hostingan
```

The panel is now listening on `127.0.0.1:3000`.

### Exposing the panel itself

Because this is a NAT VPS, you have two options:

- **Cloudflare Tunnel (recommended)**: point the tunnel at `http://127.0.0.1:3000`
  under a hostname like `panel.yourdomain.com`.
- **Port forwarding**: if your NAT provider gave you a specific port, set
  `PORT=<that_port>` in `backend/.env` and access `http://vps-ip:<port>`.

### Cloudflare Tunnel setup (one-time)

1. Install `cloudflared` (the installer script already does this).
2. Log in: `sudo cloudflared tunnel login`
3. Create a tunnel: `sudo cloudflared tunnel create hostingan`
4. Copy the credentials to `/etc/cloudflared/` and enable the service:
   ```bash
   sudo cloudflared service install <tunnel-token>
   ```
5. Create a Cloudflare API token with **Account → Cloudflare Tunnel: Edit** permission.
6. Put the token and the tunnel ID into `backend/.env`:
   ```
   CLOUDFLARE_API_TOKEN=...
   CLOUDFLARE_ACCOUNT_ID=...
   CLOUDFLARE_TUNNEL_ID=...
   ```
7. Restart the panel: `sudo systemctl restart hostingan`.

After this, the **Tunnel** tab on each site lets you bind it to a public hostname
in one click — the panel updates the tunnel config via the CF API.

## Local development

```bash
git clone https://github.com/Yanzz65/hostingan
cd hostingan
npm install
cp backend/.env.example backend/.env
node backend/src/seed.js          # create the admin user
npm run dev:backend   # :3000
npm run dev:frontend  # :5173
```

Open <http://localhost:5173> and log in with the seeded admin credentials.

## Feature overview

- **Sites** — create a site (name, domain, type), get a dedicated nginx vhost
  listening on `127.0.0.1:<auto-allocated port>` in `20000–29999`.
- **Enable / Disable / Restart** — toggles the nginx symlink + reloads; for Node
  sites also stops/starts the PM2 process.
- **File manager** — browse, edit, upload and delete files inside the site's
  `public/` directory. Path traversal is rejected at the server.
- **MySQL databases** — per site; creates a dedicated database + user with a
  random password. Credentials are returned once on creation (make sure to save
  them).
- **Cloudflare Tunnel** — bind any site to any hostname on a Cloudflare-managed
  domain. The panel rewrites the tunnel's ingress rules via the CF API.
- **Users** — admin can create/remove panel users. Non-admins only see the
  sites they own.

## Security notes

- Change `JWT_SECRET` and `ADMIN_PASSWORD` immediately after the first login.
- `backend/.env` holds the MySQL root password — keep it `chmod 600`.
- The panel runs as the `hostingan` system user. Only that user has passwordless
  `systemctl reload nginx` via `/etc/sudoers.d/hostingan`.
- All user-facing nginx vhosts bind to `127.0.0.1` only — public traffic must go
  through Cloudflare Tunnel (or your chosen reverse proxy).
- MySQL identifiers are validated against `^[a-zA-Z0-9_]+$` before any query to
  avoid injection in DDL statements.

## Roadmap (future work)

- Per-user disk quota enforcement
- Let's Encrypt support (for non-tunneled setups)
- Backups (tar + mysqldump) to S3-compatible storage
- Log viewer
- Scheduled tasks / cron per site
- Egg-style app templates (WordPress, Laravel, Next.js starters)

## License

MIT

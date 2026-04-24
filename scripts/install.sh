#!/usr/bin/env bash
# Hostingan installer for Ubuntu 22.04/24.04 (NAT VPS friendly)
# Installs: Node 20, Nginx, PHP-FPM, MySQL, Cloudflared
# Usage:  curl -fsSL <raw-url>/scripts/install.sh | sudo bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Please run as root (sudo)." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> Updating apt"
apt-get update -y

echo "==> Installing base packages"
apt-get install -y curl ca-certificates gnupg lsb-release git build-essential \
  nginx mysql-server ufw

echo "==> Installing Node.js 20.x"
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "==> Installing PHP + PHP-FPM"
apt-get install -y php-fpm php-cli php-mysql php-curl php-mbstring php-xml php-zip

echo "==> Installing cloudflared (optional; for Cloudflare Tunnel)"
if ! command -v cloudflared >/dev/null 2>&1; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
  echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared $(lsb_release -cs) main" | tee /etc/apt/sources.list.d/cloudflared.list
  apt-get update -y
  apt-get install -y cloudflared || echo "cloudflared install failed (non-fatal)"
fi

echo "==> Creating hostingan user & directories"
id -u hostingan >/dev/null 2>&1 || useradd --system --home /opt/hostingan --shell /usr/sbin/nologin hostingan
mkdir -p /var/www/hostingan /etc/hostingan
chown -R hostingan:hostingan /var/www/hostingan
chmod 755 /var/www/hostingan

echo "==> Granting hostingan passwordless reload for nginx"
cat >/etc/sudoers.d/hostingan <<'SUDO'
hostingan ALL=(root) NOPASSWD: /usr/bin/systemctl reload nginx, /bin/systemctl reload nginx, /usr/sbin/service nginx reload
SUDO
chmod 440 /etc/sudoers.d/hostingan

echo
echo "==> Base system ready. Next steps:"
echo "  1) git clone this repo into /opt/hostingan"
echo "  2) cd /opt/hostingan && npm install && npm run build"
echo "  3) cp backend/.env.example backend/.env and edit values"
echo "  4) (first run) node backend/src/seed.js"
echo "  5) Install the systemd unit: cp scripts/systemd/hostingan.service /etc/systemd/system/"
echo "     systemctl daemon-reload && systemctl enable --now hostingan"
echo "  6) Point Cloudflare Tunnel / NAT port at http://127.0.0.1:3000 (panel)"

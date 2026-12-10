#!/usr/bin/env bash
# One-time setup of a fresh Vultr Cloud Compute server (Ubuntu 24.04 LTS x64) for Kindred. Run as root ON THE SERVER:
#   scp deploy/vultr/{server-setup.sh,docker-compose.yml,Caddyfile,.env.example} root@SERVER_IP:/root/
#   ssh root@SERVER_IP 'bash /root/server-setup.sh'
# Installs Docker Engine + compose plugin, opens only SSH/HTTP/HTTPS, adds 2 GB swap, and lays out /opt/kindred.
set -euo pipefail

echo "== updates"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a   # no "restart which services?" prompt on 24.04
apt-get update -y && apt-get upgrade -y
apt-get install -y ca-certificates curl ufw unattended-upgrades

echo "== Docker Engine (official apt repo)"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

echo "== firewall: 22, 80, 443 only"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "== 2 GB swap (small plans run out of memory on spikes)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== /opt/kindred"
mkdir -p /opt/kindred
for f in docker-compose.yml Caddyfile; do [[ -f /root/$f ]] && cp /root/$f /opt/kindred/; done
if [[ ! -f /opt/kindred/.env && -f /root/.env.example ]]; then
  cp /root/.env.example /opt/kindred/.env
fi
chmod 600 /opt/kindred/.env 2>/dev/null || true

echo "== done. Next: fill /opt/kindred/.env (nano /opt/kindred/.env), then ship the image from your Mac:"
echo "   deploy/vultr/build-and-ship.sh ssh root@<this server's IP>"

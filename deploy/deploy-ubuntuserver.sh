#!/usr/bin/env bash
set -euo pipefail

# Deploy script untuk Ubuntu Server (9router & Hermes: 100.96.90.104)
# Target domain publik: https://capstone.oxiox.my.id -> http://127.0.0.1:3090 via Cloudflare Tunnel
REMOTE_HOST="${1:-denian@100.96.90.104}"
REMOTE_DIR="${2:-/home/denian/truefresh-capstone}"

echo "1. Memeriksa koneksi SSH ke $REMOTE_HOST..."
ssh -o ConnectTimeout=5 "$REMOTE_HOST" "echo 'Server online!'"

echo "2. Sinkronisasi berkas proyek ke $REMOTE_HOST:$REMOTE_DIR..."
rsync -avz --delete \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude 'data' \
  --exclude 'uploads' \
  --exclude 'qa-screenshots' \
  --exclude 'denian-wa-bridge' \
  --exclude 'arsip_diskusi_chat_wa' \
  --exclude 'audio_scratch' \
  /home/denian/Project-Capstone/ "$REMOTE_HOST:$REMOTE_DIR/"

echo "3. Membangun & menjalankan kontainer non-root di port 3090..."
ssh "$REMOTE_HOST" "cd $REMOTE_DIR && cp -n .env.example .env || true && docker compose up -d --build"

echo "4. Verifikasi health probe..."
ssh "$REMOTE_HOST" "curl -fsS http://127.0.0.1:3090/healthz"
echo ""
echo "Deploy selesai! Pastikan Cloudflare Tunnel oxiox.my.id mengarahkan capstone.oxiox.my.id -> http://127.0.0.1:3090"

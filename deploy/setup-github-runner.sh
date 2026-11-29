#!/usr/bin/env bash
set -euo pipefail

# Installer otomatis GitHub Actions Self-Hosted Runner di Ubuntu Server (100.96.90.104)
# Pemakaian:
#   ./deploy/setup-github-runner.sh <RUNNER_REGISTRATION_TOKEN>
# Ambil token sementara di GitHub:
#   Repo Settings -> Actions -> Runners -> New self-hosted runner -> Linux x64

RUNNER_TOKEN="${1:-}"
REMOTE_HOST="${2:-denian@100.96.90.104}"
REPO_URL="https://github.com/seyan88/truefresh-catering-capstone"
RUNNER_DIR="/home/denian/actions-runner"

if [[ -z "$RUNNER_TOKEN" ]]; then
  echo "ERROR: Token pendaftaran runner wajib diisi."
  echo "Pemakaian: ./deploy/setup-github-runner.sh <TOKEN_DARI_GITHUB>"
  exit 1
fi

echo "1. Memeriksa koneksi SSH ke $REMOTE_HOST..."
ssh -o ConnectTimeout=5 "$REMOTE_HOST" "echo 'Ubuntu Server terhubung!'"

echo "2. Mengunduh & memasang GitHub Actions Runner (Linux x64) di $RUNNER_DIR..."
ssh "$REMOTE_HOST" "bash -s" -- "$REPO_URL" "$RUNNER_TOKEN" "$RUNNER_DIR" <<'EOF'
set -euo pipefail
REPO_URL="$1"
RUNNER_TOKEN="$2"
RUNNER_DIR="$3"

mkdir -p "$RUNNER_DIR"
cd "$RUNNER_DIR"

LATEST_TAG="$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest \
  | grep -oE '"tag_name":\s*"v[^"]+"' \
  | head -n 1 \
  | sed -E 's/.*"v([^"]+)".*/\1/' || true)"
RUNNER_VERSION="${LATEST_TAG:-2.321.0}"
TAR_FILE="actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz"
DOWNLOAD_URL="https://github.com/actions/runner/releases/download/v${RUNNER_VERSION}/${TAR_FILE}"

echo "Memakai actions-runner v${RUNNER_VERSION}..."
if [[ ! -f "./config.sh" ]]; then
  curl -fsSL -o "$TAR_FILE" "$DOWNLOAD_URL"
  tar xzf "$TAR_FILE"
  rm -f "$TAR_FILE"
fi

if [[ -f "./svc.sh" ]] && systemctl list-unit-files | grep -q "actions.runner"; then
  sudo -n ./svc.sh stop || true
  sudo -n ./svc.sh uninstall || true
fi

./config.sh \
  --unattended \
  --replace \
  --url "$REPO_URL" \
  --token "$RUNNER_TOKEN" \
  --name "ubuntuserver-truefresh" \
  --labels "truefresh-prod" \
  --work "_work"

echo "3. Memasang service systemd agar runner otomatis menyala saat server reboot..."
if sudo -n true 2>/dev/null; then
  sudo ./svc.sh install
  sudo ./svc.sh start
  sudo ./svc.sh status
else
  echo "PERHATIAN: sudo butuh password interaktif. Jalankan perintah berikut sekali langsung di ubuntuserver:"
  echo "  cd $RUNNER_DIR && sudo ./svc.sh install && sudo ./svc.sh start"
fi
EOF

echo "Selesai! Cek GitHub Repo -> Settings -> Actions -> Runners untuk memastikan status ubuntuserver-truefresh = Idle (hijau)."

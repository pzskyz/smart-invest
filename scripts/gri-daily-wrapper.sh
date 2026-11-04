#!/bin/bash
# B3-N15 — wrapper GRI hằng ngày: gọi gri-daily.ts, log theo ngày, idempotent.
#
# KHÔNG tự kích hoạt — file cấu hình launchd/crontab chỉ là MẪU trong repo;
# kích hoạt do SẾP quyết (xem research/data/README.md mục "GRI hằng ngày").
#
# Cách chạy tay:
#   bash scripts/gri-daily-wrapper.sh
#
# Đầu ra: /tmp/gri-daily-YYYYMMDD.log (ghi đè theo ngày — không phình log).

set -u

# PATH cho launchd (môi trường cron/launchd không có PATH shell login).
# Node cài qua nvm — dò version default của nvm thay vì hardcode. Alias có thể
# là major ("22") hoặc full ("v22.14.0") — khớp thư mục thực tế tồn tại:
NVM_BIN_DIR="$HOME/.nvm/versions/node"
if [ -s "$HOME/.nvm/alias/default" ] && [ -d "$NVM_BIN_DIR" ]; then
  DEF="$(tr -d 'v ' < "$HOME/.nvm/alias/default")"
  for d in "$NVM_BIN_DIR"/v"$DEF"*; do
    if [ -d "$d" ]; then
      export PATH="$d/bin:$PATH"
      break
    fi
  done
fi
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

# Repo root = thư mục chứa thư mục scripts/ này
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$REPO_ROOT" || exit 1

# Build packages nội bộ nếu thiếu dist (lần đầu sau npm install) — cron hằng
# ngày sau đó skip nhanh vì dist đã có.
if [ ! -d "packages/backtest/dist" ]; then
  echo "build @smart-invest/shared + @smart-invest/backtest (lần đầu)..."
  npm run build -w @smart-invest/shared -w @smart-invest/backtest || exit 1
fi

# Log ghi đè theo ngày (idempotent về log — mỗi ngày 1 file)
LOG_FILE="/tmp/gri-daily-$(date +%Y%m%d).log"

{
  echo "=== GRI daily run $(date '+%Y-%m-%d %H:%M:%S %Z') ==="
  echo "repo: $REPO_ROOT"
  npx tsx scripts/gri-daily.ts
  EXIT_CODE=$?
  echo "=== exit: $EXIT_CODE ==="
} > "$LOG_FILE" 2>&1

exit $EXIT_CODE

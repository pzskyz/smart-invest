#!/bin/bash
# B3-N15/B3-N17 — wrapper GRI hằng ngày:
#   1. (B3-N17) Refresh dataset giá: 3 fetch độc lập (CafeF/sentiment →
#      CoinGecko → Yahoo-extra) TRƯỚC bước chấm — 1 nguồn FAIL không chặn
#      2 nguồn còn lại (log WARN + tiếp tục); timeout 120s mỗi fetch tránh
#      treo cron.
#   2. Chấm GRI (gri-daily.ts — idempotent, không đổi).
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

# B3-N17: chạy 1 lệnh với timeout giây (GNU timeout nếu có; macOS fallback
# perl alarm — perl có sẵn trên macOS, exec thay tiến trình).
run_with_timeout() {
  local secs="$1"; shift
  if command -v timeout >/dev/null 2>&1; then
    timeout "$secs" "$@"
  elif command -v gtimeout >/dev/null 2>&1; then
    gtimeout "$secs" "$@"
  else
    perl -e "alarm $secs; exec @ARGV or die \"exec failed\"" "$@"
  fi
}

FETCH_OK=0
FETCH_FAIL=0

# Bước fetch độc lập: fail 1 nguồn không chặn nguồn khác (B3-N17 P0 GRI stale).
run_fetch() {
  local name="$1"; shift
  echo "--- fetch: $name (timeout ${FETCH_TIMEOUT}s) ---"
  if run_with_timeout "$FETCH_TIMEOUT" "$@"; then
    echo "    OK: $name"
    FETCH_OK=$((FETCH_OK + 1))
  else
    local code=$?
    echo "    WARN: $name FAIL (exit $code — timeout hoặc nguồn lỗi) — tiếp tục với data có sẵn"
    FETCH_FAIL=$((FETCH_FAIL + 1))
  fi
}

FETCH_TIMEOUT=120

{
  echo "=== GRI daily run $(date '+%Y-%m-%d %H:%M:%S %Z') ==="
  echo "repo: $REPO_ROOT"

  echo "=== B3-N17: refresh dataset giá (3 nguồn, độc lập) ==="
  # 1. CafeF (bangGia snapshot + khối ngoại + RSS headlines — B2-N12/R17a)
  run_fetch "cafef (fetch-sentiment.ts)" npx tsx scripts/fetch-sentiment.ts
  # 2. CoinGecko (crypto history — B2-N11; rate limit nên 1 lượt ngắt giữa
  #    chừng là bình thường — file per-coin đã ghi giữ nguyên, lần sau tiếp)
  run_fetch "coingecko (fetch-coingecko-history.ts)" npx tsx scripts/fetch-coingecko-history.ts
  # 3. Yahoo (VND/X, GC=F, ^VIX 5 năm — B2-N12 mục D)
  run_fetch "yahoo (fetch-yahoo-extra.ts)" npx tsx scripts/fetch-yahoo-extra.ts
  # 4. FireAnt (VN-Index/VN30 — nguồn giá VN duy nhất; cần FIREANT_TOKEN trong
  #    env — launchd plist sếp bổ sung khi kích hoạt; không token → WARN skip,
  #    GRI chấm với dataset VN hiện có)
  # FIREANT_TOKEN lấy từ env hoặc file ngoài repo (~/.config/smart-invest/fireant-token —
  # sếp echo 1 lần, KHÔNG commit credential; đọc file giữ token khỏi plist/launchd env)
  if [ -z "${FIREANT_TOKEN:-}" ] && [ -f "$HOME/.config/smart-invest/fireant-token" ]; then
    FIREANT_TOKEN="$(tr -d '[:space:]' < "$HOME/.config/smart-invest/fireant-token")"
    # PHẢI export: npx tsx là tiến trình con — biến shell thường không truyền xuống
    # (launchd đặt env sẵn nên trước đây không lộ; systemd đọc từ file thì lộ — 03/12)
    export FIREANT_TOKEN
  fi
  if [ -n "${FIREANT_TOKEN:-}" ]; then
    run_fetch "fireant (fetch-fireant.ts — VN-Index/VN30)" npx tsx scripts/fetch-fireant.ts
    # K3: danh sách VN30 + giá từng mã cho bộ lọc theo hồ sơ (#/stock-screen); lỗi → giữ file cũ
    run_fetch "fireant (fetch-vn30-universe.ts — 30 mã VN30)" npx tsx scripts/fetch-vn30-universe.ts
  else
    echo "    WARN: FIREANT_TOKEN không set — bỏ qua refresh VN-Index/VN30 (GRI chấm với dataset VN hiện có)"
    FETCH_FAIL=$((FETCH_FAIL + 1))
  fi
  echo "=== fetch tổng kết: OK=$FETCH_OK FAIL=$FETCH_FAIL ==="

  # B3-N23: chấm sentiment headlines (R17a) thành sentiment_scored.csv — TRƯỚC
  # bước chấm GRI để runGriDaily gắn sentiment_component phiên mới nhất.
  # Fail (không headlines file) → log + GRI vẫn chấm (component ffill graceful).
  echo "=== B3-N23: score sentiment (lexicon free) ==="
  run_fetch "sentiment-score (lexicon B3-N20)" npx tsx scripts/sentiment-score.ts

  echo "=== chấm GRI (gri-daily.ts — idempotent) ==="
  npx tsx scripts/gri-daily.ts
  EXIT_CODE=$?
  echo "=== exit: $EXIT_CODE ==="

  # B3-N19: GRI Alert Telegram — check ngưỡng (51/76/Δ≥10) SAU khi ghi CSV.
  # Thiếu TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID → skip im lặng (không fail).
  if [ "$EXIT_CODE" = "0" ]; then
    echo "=== B3-N19: GRI alert Telegram (check ngưỡng) ==="
    if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
      run_fetch "gri-alert-telegram" npx tsx scripts/gri-alert-telegram.ts
    else
      echo "    skip: TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID chưa set (opt-in — sếp thêm env khi kích hoạt)"
    fi
  fi
} > "$LOG_FILE" 2>&1

exit $EXIT_CODE

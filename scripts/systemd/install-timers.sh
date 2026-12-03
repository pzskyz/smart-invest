#!/bin/bash
# si-P0-cron — cài/gỡ systemd user timer cho GRI hằng ngày + backup DB (Linux).
# Thay thế scripts/gri-daily.launchd.plist (macOS) trên máy Linux.
#
#   bash scripts/systemd/install-timers.sh            # cài + bật cả 2 timer
#   bash scripts/systemd/install-timers.sh --only gri # chỉ GRI (hoặc: backup)
#   bash scripts/systemd/install-timers.sh --status   # xem lịch + lần chạy cuối
#   bash scripts/systemd/install-timers.sh --uninstall
#
# Env bí mật (KHÔNG commit) đặt ở ~/.config/smart-invest/env, quyền 600:
#   TELEGRAM_BOT_TOKEN=...   TELEGRAM_CHAT_ID=...   FIREANT_TOKEN=...
# (FIREANT_TOKEN cũng đọc được từ ~/.config/smart-invest/fireant-token.)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
ALL=(si-gri-daily si-backup-db)

mode=install
only=""
while [ $# -gt 0 ]; do
  case "$1" in
    --uninstall) mode=uninstall ;;
    --status) mode=status ;;
    --only) shift; case "${1:-}" in gri) only=si-gri-daily ;; backup) only=si-backup-db ;; *) echo "--only gri|backup" >&2; exit 2 ;; esac ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "tham số lạ: $1" >&2; exit 2 ;;
  esac
  shift
done
names=("${ALL[@]}"); [ -n "$only" ] && names=("$only")

case "$mode" in
  status)
    systemctl --user list-timers --all "${names[@]/%/.timer}" || true
    for n in "${names[@]}"; do
      echo "--- $n (lần chạy cuối) ---"
      journalctl --user -u "$n.service" -n 5 --no-pager 2>/dev/null || true
    done
    exit 0 ;;
  uninstall)
    for n in "${names[@]}"; do
      systemctl --user disable --now "$n.timer" 2>/dev/null || true
      rm -f "$UNIT_DIR/$n.service" "$UNIT_DIR/$n.timer"
      echo "đã gỡ $n"
    done
    systemctl --user daemon-reload
    exit 0 ;;
esac

mkdir -p "$UNIT_DIR"
for n in "${names[@]}"; do
  for ext in service timer; do
    sed "s#@REPO@#$REPO#g" "$HERE/$n.$ext" > "$UNIT_DIR/$n.$ext"
  done
  echo "đã ghi $UNIT_DIR/$n.{service,timer} (repo: $REPO)"
done
systemctl --user daemon-reload
for n in "${names[@]}"; do
  systemctl --user enable --now "$n.timer"
done

if [ -f "$HOME/.config/smart-invest/env" ]; then
  perm="$(stat -c %a "$HOME/.config/smart-invest/env")"
  [ "$perm" = "600" ] || echo "CẢNH BÁO: ~/.config/smart-invest/env quyền $perm — nên chmod 600"
else
  echo "LƯU Ý: chưa có ~/.config/smart-invest/env — Telegram/FireAnt sẽ bị skip (wrapper WARN, không fail)"
fi
if [ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null || echo no)" != "yes" ]; then
  echo "LƯU Ý: Linger=no — timer chỉ chạy khi user đang đăng nhập. Muốn chạy cả khi logout: sudo loginctl enable-linger $USER"
fi
systemctl --user list-timers "${names[@]/%/.timer}"

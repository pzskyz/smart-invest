#!/bin/bash
# B3-N33 — Restore DB dev (si_dev) từ file dump của backup-db.sh.
#
# CẢNH BÁO: script này ĐÈ toàn bộ data trong si_dev bằng nội dung file dump
# (--clean --if-exists: drop object cũ trước khi restore). Mọi thay đổi chưa
# backup trong DB hiện tại SẼ MẤT. Có bước xác nhận gõ "restore" trước khi chạy.
#
# KHÔNG chứa password — cùng cơ chế container trust nội bộ như backup-db.sh.
#
# Cách chạy tay:
#   bash scripts/restore-db.sh backups/si-dev-YYYYMMDD.dump
#
# Exit codes:
#   0 = restore OK
#   1 = pg_restore thất bại
#   2 = tham số/file không hợp lệ
#   3 = container không chạy
#   4 = người dùng không xác nhận

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

CONTAINER="${SI_PG_CONTAINER:-si-postgres}"
DB_USER="${SI_PG_USER:-si}"
DB_NAME="${SI_PG_DB:-si_dev}"

DUMP="${1:-}"
if [ -z "$DUMP" ]; then
  echo "Dùng: bash scripts/restore-db.sh <file.dump>  (vd: backups/si-dev-$(date +%Y%m%d).dump)" >&2
  exit 2
fi

# Đường dẫn tương đối tính từ repo root
case "$DUMP" in
  /*) ;;
 *) DUMP="$REPO_ROOT/$DUMP" ;;
esac

if [ ! -s "$DUMP" ]; then
  echo "LỖI: file dump '$DUMP' không tồn tại hoặc rỗng" >&2
  exit 2
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "LỖI: không tìm thấy lệnh docker trong PATH" >&2
  exit 3
fi

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "LỖI: container '$CONTAINER' không chạy" >&2
  exit 3
fi

# Kiểm tra file dump đọc được TRƯỚC khi đè data (pg_restore --list = mục lục)
echo "Kiểm tra file dump (pg_restore --list)..."
if ! docker exec -i "$CONTAINER" pg_restore --list < "$DUMP" >/dev/null 2>&1; then
  echo "LỖI: file dump không đọc được (sai format custom hoặc hỏng)" >&2
  exit 2
fi
echo "File dump hợp lệ: $(du -h "$DUMP" | cut -f1)"

echo ""
echo "============================================================"
echo "CẢNH BÁO: thao tác này ĐÈ TOÀN BỘ data trong DB '$DB_NAME'"
echo "bằng nội dung của: $DUMP"
echo "Data hiện tại KHÔNG có trong dump sẽ MẤT VĨNH VIỄN."
echo "============================================================"
if [ "${SI_RESTORE_FORCE:-0}" != "1" ]; then
  printf "Gõ 'restore' để tiếp tục, phím khác để hủy: "
  read -r answer
  if [ "$answer" != "restore" ]; then
    echo "Đã hủy — không đụng DB."
    exit 4
  fi
fi

echo "Đang restore vào $DB_NAME..."
if ! docker exec -i "$CONTAINER" pg_restore -U "$DB_USER" -d "$DB_NAME" --clean --if-exists < "$DUMP"; then
  echo "LỖI: pg_restore thất bại — DB có thể ở trạng thái dở dang, xem log phía trên" >&2
  exit 1
fi

echo "OK: đã restore $DB_NAME từ $(basename "$DUMP")"
exit 0

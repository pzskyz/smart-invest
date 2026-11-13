#!/bin/bash
# B3-N33 — Backup DB dev (si_dev) qua docker exec si-postgres.
#
# - pg_dump format custom (-Fc) → backups/si-dev-YYYYMMDD.dump
#   (custom format nén sẵn + pg_restore --list đọc được để kiểm tra).
# - Retention: xoá dump cũ hơn SI_BACKUP_RETENTION ngày (mặc định 7).
# - KHÔNG chứa password: script chạy pg_dump BÊN TRONG container si-postgres,
#   dùng trust nội bộ của container (local socket — cấu hình dev mặc định).
#   KHÔNG truyền PGPASSWORD qua script; nếu cần chạy từ host (không qua docker),
#   tự set PGPASSWORD trong môi trường shell của bạn — xem research/data/README.md.
#
# KHÔNG tự kích hoạt cron/launchd — kích hoạt do SẾP quyết
# (pattern B3-N15; xem research/data/README.md mục "Backup DB").
#
# Cách chạy tay:
#   bash scripts/backup-db.sh
#
# Exit codes:
#   0 = backup OK
#   1 = docker/container lỗi hoặc pg_dump thất bại
#   2 = dump rỗng (0 bytes) — coi như thất bại, không để file rỗng lọt retention
#   3 = không ghi được vào backups/

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

CONTAINER="${SI_PG_CONTAINER:-si-postgres}"
DB_USER="${SI_PG_USER:-si}"
DB_NAME="${SI_PG_DB:-si_dev}"
RETENTION_DAYS="${SI_BACKUP_RETENTION:-7}"
BACKUP_DIR="${SI_BACKUP_DIR:-$REPO_ROOT/backups}"

# docker có sẵn không
if ! command -v docker >/dev/null 2>&1; then
  echo "LỖI: không tìm thấy lệnh docker trong PATH" >&2
  exit 1
fi

# container đang chạy không (docker exec tự báo lỗi nếu không — kiểm trước cho
# thông báo rõ ràng)
if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "LỖI: container '$CONTAINER' không chạy (docker ps để xem danh sách)" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR" || { echo "LỖI: không tạo được $BACKUP_DIR" >&2; exit 3; }

STAMP="$(date +%Y%m%d)"
OUT="$BACKUP_DIR/si-dev-$STAMP.dump"
TMP="$OUT.tmp"

echo "Backup $DB_NAME từ container $CONTAINER → $OUT"
# pg_dump stdout (binary custom format) — pipe ra file tạm rồi mới đổi tên,
# tránh để lại file dump hỏng/không giữa chừng nếu pipe đứt.
if ! docker exec "$CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" -Fc > "$TMP"; then
  echo "LỖI: pg_dump thất bại (exit $?) — giữ nguyên backup cũ nếu có" >&2
  rm -f "$TMP"
  exit 1
fi

# dump rỗng = thất bại (AC1: file phải >0 bytes)
if [ ! -s "$TMP" ]; then
  echo "LỖI: dump 0 bytes — pg_dump không xuất được data" >&2
  rm -f "$TMP"
  exit 2
fi

mv "$TMP" "$OUT"
SIZE="$(du -h "$OUT" | cut -f1)"
echo "OK: $OUT ($SIZE)"

# Retention: xoá dump cũ hơn RETENTION_DAYS ngày (test bằng file giả: touch -t).
DELETED=0
if [ "$RETENTION_DAYS" -gt 0 ] 2>/dev/null; then
  while IFS= read -r -d '' old; do
    rm -f "$old" && echo "Retention: xoá $(basename "$old") (>$RETENTION_DAYS ngày)" && DELETED=$((DELETED + 1))
  done < <(find "$BACKUP_DIR" -name 'si-dev-*.dump' -type f -mtime +"$RETENTION_DAYS" -print0 2>/dev/null)
fi
echo "Xong — giữ tối đa $RETENTION_DAYS ngày (xoá $DELETED file cũ)"
exit 0

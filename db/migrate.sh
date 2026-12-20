#!/usr/bin/env bash
# Chạy các file sql/NN_*.sql CHƯA có trong bảng public.schema_migrations, theo thứ tự số. Mặc định chỉ LIỆT KÊ (không ghi gì).
#   db/migrate.sh                 → liệt kê file sẽ chạy
#   db/migrate.sh --ap-dung       → chạy thật từng file rồi ghi phiên bản
# Cần PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE (hoặc DATABASE_URL). Bỏ qua 05 (pg_cron, tùy chọn).
# AN TOÀN DỮ LIỆU: script chỉ chạy các file SQL của dự án (đều chạy lại được, không có lệnh xóa bảng dữ liệu); với CSDL đang chạy hãy sao lưu trước (xem docs/VAN_HANH.md).
set -euo pipefail
cd "$(dirname "$0")/.."
AP_DUNG=0; [ "${1:-}" = "--ap-dung" ] && AP_DUNG=1
PSQL="psql -X -q -At -v ON_ERROR_STOP=1 ${DATABASE_URL:+-d $DATABASE_URL}"
$PSQL -c "create table if not exists public.schema_migrations (version text primary key, ten text not null, applied_at timestamptz not null default now(), ghi_chu text)"
da=$($PSQL -c "select version from public.schema_migrations")
cho=0
for f in $(ls sql/*.sql | sort -V); do
  b=$(basename "$f"); v=${b%%_*}; ten=${b#*_}; ten=${ten%.sql}
  [[ "$v" =~ ^[0-9]+$ ]] || continue
  [ "$v" = "05" ] && continue
  echo "$da" | grep -qx "$v" && continue
  cho=$((cho+1))
  if [ $AP_DUNG -eq 1 ]; then
    echo "ÁP DỤNG $b"; $PSQL -f "$f" >/dev/null
    $PSQL -c "insert into public.schema_migrations(version,ten) values ('$v','$ten') on conflict do nothing"
  else echo "SẼ CHẠY $b"; fi
done
if [ $AP_DUNG -eq 1 ]; then echo "$cho file đã áp dụng"; else echo "$cho file sẽ chạy (chỉ liệt kê; thêm --ap-dung để chạy thật)"; fi

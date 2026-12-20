#!/usr/bin/env bash
# Dựng CSDL TRỐNG trên PostgreSQL thuần, giả lập phần tối thiểu của Supabase, rồi chạy lần lượt MỌI file trong sql/ (01 … mới nhất).
# Chứng minh cấu trúc + quyền (RLS) + hàm không bị khóa vào Supabase. CHỈ ĐỌC / GHI TRÊN CSDL THỬ do script tự tạo; từ chối chạy nếu máy chủ là Supabase.
# Dùng: PGHOST=... PGPORT=... PGUSER=... db/tests/chay_tren_postgres_thuan.sh [tên_csdl_thử]
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="${1:-lg_thu}"
case "${PGHOST:-}" in *supabase.co*|*supabase.com*|*pooler*) echo "TỪ CHỐI: máy chủ trông như Supabase thật (${PGHOST})." >&2; exit 2;; esac
PSQL="psql -X -q -v ON_ERROR_STOP=1 -d $DB"
dropdb --if-exists "$DB" && createdb "$DB"
$PSQL -f db/providers/postgres_thuan.sql
# Tài khoản mẫu để 04_cap_quyen.sql chạy được (đúng email trong file đó)
$PSQL -c "insert into auth.users(email) values ('dieudocanghpdq@gmail.com') on conflict do nothing"
loi=0
for f in $(ls sql/*.sql | sort -V); do
  b=$(basename "$f")
  case "$b" in 05_*) echo "BỎ QUA  $b (cần pg_cron của nhà cung cấp, tùy chọn)"; continue;; esac
  if out=$($PSQL -f "$f" 2>&1); then echo "OK       $b"; else echo "LỖI     $b"; echo "$out" | head -5 | sed 's/^/           /'; loi=$((loi+1)); fi
done
echo "Tổng lỗi: $loi"
[ "$loi" -eq 0 ]

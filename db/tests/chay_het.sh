#!/usr/bin/env bash
# Chạy TOÀN BỘ kiểm thử CSDL trên PostgreSQL thuần: dựng từ sql/ → ma trận quyền → phiên bản migration → vòng sao lưu/khôi phục.
# Cần PGHOST/PGPORT/PGUSER (và PGPASSWORD nếu có). Từ chối chạy nếu máy chủ trông như Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
echo "=== 1. Dựng CSDL từ sql/ trên PostgreSQL thuần ==="; db/tests/chay_tren_postgres_thuan.sh | grep -vE "^OK "
echo "=== 2. Chạy LẠI các file SQL lần 2 (phải chạy được nhiều lần) ==="
for f in $(ls sql/*.sql | sort -V); do b=$(basename "$f"); case "$b" in 01_*|02_*|03_*|04_*|05_*|08_*) continue;; esac
  psql -X -q -v ON_ERROR_STOP=1 -d lg_thu -f "$f" >/dev/null 2>"${TMPDIR:-/tmp}/e.txt" || { echo "LỖI lần 2: $b"; head -3 "${TMPDIR:-/tmp}/e.txt"; exit 1; }
done; echo "đạt"
echo "=== 3. Ma trận quyền (RLS) ==="; db/tests/10_ma_tran_quyen.sh | grep -E "SAI|Tổng"
echo "=== 4. Phiên bản migration: dựng CSDL mới chỉ bằng db/migrate.sh ==="
dropdb --if-exists lg_moi && createdb lg_moi; psql -X -q -d lg_moi -f db/providers/postgres_thuan.sql; psql -X -q -d lg_moi -c "insert into auth.users(email) values ('dieudocanghpdq@gmail.com')"
PGDATABASE=lg_moi db/migrate.sh --ap-dung | tail -1; PGDATABASE=lg_moi db/migrate.sh | tail -1
db/tests/10_ma_tran_quyen.sh lg_moi | grep -E "SAI|Tổng"
echo "=== 5. Sao lưu → khôi phục → đối chiếu ==="; db/tests/20_sao_luu_khoi_phuc.sh
echo "TẤT CẢ ĐẠT"

#!/usr/bin/env bash
# In "bảng kê đối chiếu" của một CSDL: mỗi bảng public một dòng  tên|số dòng|mã băm nội dung  (và số tài khoản).
# Dùng để so SAU KHI sao lưu / khôi phục / chuyển nhà cung cấp: hai bảng kê giống hệt nhau = dữ liệu giống hệt nhau. CHỈ ĐỌC.
# Dùng: bang_ke.sh [chuỗi_kết_nối]   (hoặc biến PG*/DATABASE_URL). Kết quả ra màn hình, dòng đầu "#".
set -euo pipefail
ARGS=(); [ -n "${1:-${SAO_LUU_DB_URL:-}}" ] && ARGS=(--dbname="${1:-$SAO_LUU_DB_URL}")
export PGOPTIONS="-c default_transaction_read_only=on -c timezone=UTC"
q() { psql -X -q -At "${ARGS[@]}" "$@"; }
echo "# bang|so_dong|ma_bam_noi_dung"
for t in $(q -c "select tablename from pg_tables where schemaname='public' order by 1"); do
  # Mã băm = md5 của mọi dòng (dạng chữ) đã sắp xếp theo COLLATE "C" (thứ tự byte cố định): không phụ thuộc thứ tự lưu và không phụ thuộc quy tắc xếp chữ của từng máy chủ
  q -F'|' -c "select '$t', count(*), coalesce(md5(string_agg(x::text, E'\n' order by x::text collate \"C\")), 'rong') from public.\"$t\" x"
done
if [ -n "$(q -c "select 1 from pg_tables where schemaname='auth' and tablename='users'")" ]; then
  q -F'|' -c "select 'auth.users(id)', count(*), coalesce(md5(string_agg(id::text, ',' order by id::text collate \"C\")), 'rong') from auth.users"
fi

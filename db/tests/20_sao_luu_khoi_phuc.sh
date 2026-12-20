#!/usr/bin/env bash
# Vòng thử sao lưu → khôi phục: sao lưu CSDL thử đã dựng, khôi phục vào CSDL trống mới, bảng kê phải giống HỆT, rồi chạy lại ma trận quyền trên bản khôi phục.
# Kiểm tra luôn các chốt chặn an toàn của khôi phục (không ghi đè CSDL có dữ liệu, không chạy vào Supabase). Chỉ chạy trên CSDL thử.
set -euo pipefail
cd "$(dirname "$0")/../.."
NGUON="${1:-lg_thu}"; DICH="${2:-lg_khoiphuc}"; OUT="$(mktemp -d)"; trap 'rm -rf "$OUT"' EXIT
export SAO_LUU_MAT_KHAU="mat-khau-chi-de-thu-$$"
KN() { echo "dbname=$1 host=${PGHOST:-localhost} port=${PGPORT:-5432} user=${PGUSER:-postgres} ${PGPASSWORD:+password=$PGPASSWORD}"; }
PGDATABASE="$NGUON" jobs/sao-luu/sao_luu.sh "$OUT" | tail -1
F=$(ls "$OUT"/*.tar.gpg)
dropdb --if-exists "$DICH" && createdb "$DICH"
jobs/sao-luu/khoi_phuc.sh "$F" "$(KN "$DICH")" --tao-stub | tail -1
echo "-- chốt chặn: không ghi đè CSDL đã có dữ liệu"
if jobs/sao-luu/khoi_phuc.sh "$F" "$(KN "$NGUON")" >/dev/null 2>&1; then echo "SAI: khôi phục vào CSDL có dữ liệu mà không bị từ chối" >&2; exit 1; else echo "đạt: bị từ chối"; fi
echo "-- chốt chặn: không chạy vào Supabase"
if jobs/sao-luu/khoi_phuc.sh "$F" "postgresql://postgres:x@db.abcd.supabase.co:5432/postgres" >/dev/null 2>&1; then echo "SAI: không từ chối đích Supabase" >&2; exit 1; else echo "đạt: bị từ chối"; fi
echo "-- sai mật khẩu mã hóa thì không nạp gì"
dropdb --if-exists "${DICH}_sai" && createdb "${DICH}_sai"
if SAO_LUU_MAT_KHAU=sai jobs/sao-luu/khoi_phuc.sh "$F" "$(KN "${DICH}_sai")" --tao-stub >/dev/null 2>&1; then echo "SAI: giải mã được bằng mật khẩu sai" >&2; exit 1; else echo "đạt: giải mã thất bại, không nạp"; fi
[ "$(psql -X -At -d "${DICH}_sai" -c "select count(*) from pg_tables where schemaname='public'")" = "0" ] || { echo "SAI: có bảng sau khi giải mã thất bại" >&2; exit 1; }
dropdb "${DICH}_sai"
echo "-- ma trận quyền trên bản khôi phục"
db/tests/10_ma_tran_quyen.sh "$DICH" | tail -1

#!/usr/bin/env bash
# KHÔI PHỤC một bản sao lưu vào CSDL ĐÍCH TRỐNG (dùng để thử khôi phục, hoặc dựng CSDL mới sau sự cố / khi chuyển nhà cung cấp).
# CÓ CHỐT CHẶN: (1) từ chối nếu đích trông như Supabase đang chạy (trừ khi đặt CHO_PHEP_KHOI_PHUC_VAO_SUPABASE=co);
#               (2) từ chối nếu đích ĐÃ có bảng trong schema public (không bao giờ ghi đè / xóa dữ liệu có sẵn; không dùng --clean).
# Dùng: SAO_LUU_MAT_KHAU=... khoi_phuc.sh <file.tar.gpg> <chuỗi_kết_nối_đích> [--tao-stub]
#   --tao-stub: đích là PostgreSQL thuần → dựng phần giả lập tối thiểu của Supabase (role, auth.users, auth.uid()) trước khi nạp.
set -euo pipefail
: "${SAO_LUU_MAT_KHAU:?Thiếu SAO_LUU_MAT_KHAU}"
FILE="${1:?Thiếu file .tar.gpg}"; DICH="${2:?Thiếu chuỗi kết nối đích}"; STUB="${3:-}"
AQ="$(cd "$(dirname "$0")" && pwd)"; GOC="$(cd "$AQ/../.." && pwd)"
if echo "$DICH" | grep -qiE "supabase\.(co|com)|pooler" && [ "${CHO_PHEP_KHOI_PHUC_VAO_SUPABASE:-}" != "co" ]; then
  echo "TỪ CHỐI: đích trông như Supabase. Chỉ khi chắc chắn đó là project MỚI TRỐNG mới đặt CHO_PHEP_KHOI_PHUC_VAO_SUPABASE=co." >&2; exit 2; fi
q() { psql -X -q -At --dbname="$DICH" "$@"; }
CO=$(q -c "select count(*) from pg_tables where schemaname='public'")
[ "$CO" = "0" ] || { echo "TỪ CHỐI: đích đã có $CO bảng trong schema public. Chỉ khôi phục vào CSDL TRỐNG." >&2; exit 2; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
echo "1/5 giải mã"; printf '%s' "$SAO_LUU_MAT_KHAU" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 -d -o "$TMP/goi.tar" "$FILE"
tar -C "$TMP" -xf "$TMP/goi.tar"
[ "$STUB" = "--tao-stub" ] && { echo "2/5 dựng phần giả lập Supabase"; q -v ON_ERROR_STOP=1 -f "$GOC/db/providers/postgres_thuan.sql" >/dev/null; } || echo "2/5 (bỏ qua giả lập)"
echo "3/5 nạp tài khoản TRƯỚC (bảng public có khóa ngoại tới auth.users)"
if [ -s "$TMP/auth_users.csv" ] && [ -n "$(q -c "select 1 from pg_tables where schemaname='auth' and tablename='users'")" ]; then
  psql -X -q --dbname="$DICH" -c "\copy auth.users (id,email,encrypted_password,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at) from '$TMP/auth_users.csv' csv header" \
    || echo "CẢNH BÁO: không nạp được tài khoản (cột auth.users khác?). Public đã nạp xong." >&2
else echo "   (không có dữ liệu tài khoản hoặc đích không có auth.users: bỏ qua)"; fi
echo "4/5 nạp schema public"
# Schema public đã có sẵn trong CSDL mới: bỏ dòng "CREATE SCHEMA public" khỏi danh sách nạp
pg_restore --list "$TMP/public.dump" | grep -vE '^[0-9]+; [0-9]+ [0-9]+ (SCHEMA|COMMENT) - public( |$)' > "$TMP/ds.list"
pg_restore --dbname="$DICH" --no-owner --no-privileges --exit-on-error --use-list="$TMP/ds.list" "$TMP/public.dump"
echo "5/5 đối chiếu với bảng kê lúc sao lưu"
"$AQ/bang_ke.sh" "$DICH" > "$TMP/bang-ke-dich.txt"
if diff <(grep -v '^#' "$TMP/bang-ke.txt" | sort) <(grep -v '^#' "$TMP/bang-ke-dich.txt" | sort) > "$TMP/khac.txt"; then
  echo "ĐẠT: $(grep -vc '^#' "$TMP/bang-ke-dich.txt") dòng bảng kê giống HỆT lúc sao lưu."
else echo "KHÁC BIỆT so với lúc sao lưu:"; head -20 "$TMP/khac.txt"; exit 1; fi

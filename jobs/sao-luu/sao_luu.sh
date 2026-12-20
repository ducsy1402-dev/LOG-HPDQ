#!/usr/bin/env bash
# SAO LƯU CSDL (CHỈ ĐỌC): public (cấu trúc + dữ liệu + hàm + quyền RLS) + tài khoản (auth.users, auth.identities), nén, MÃ HÓA, kèm bảng kê đối chiếu.
# KHÔNG ghi / xóa gì trong CSDL nguồn (phiên đặt default_transaction_read_only=on). Không xóa file sao lưu cũ.
# Cần: SAO_LUU_DB_URL (chuỗi kết nối) hoặc biến PG*; SAO_LUU_MAT_KHAU (cụm mật khẩu mã hóa). Tham số 1: thư mục ra (mặc định ./sao-luu-ra).
set -euo pipefail
: "${SAO_LUU_MAT_KHAU:?Thiếu SAO_LUU_MAT_KHAU (cụm mật khẩu mã hóa file sao lưu)}"
AQ="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-./sao-luu-ra}"; mkdir -p "$OUT"; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
TS="$(TZ=Asia/Ho_Chi_Minh date +%Y%m%d-%H%M%S)"; TEN="logistics-$TS"
ARGS=(); [ -n "${SAO_LUU_DB_URL:-}" ] && ARGS=(--dbname="$SAO_LUU_DB_URL")
# Kiểm tra dạng chuỗi kết nối Supabase (không in mật khẩu): Session pooler cần tên người dùng "postgres.<mã project>", cổng 5432
if [ -n "${SAO_LUU_DB_URL:-}" ] && [[ "$SAO_LUU_DB_URL" == *pooler.supabase.com* ]]; then
  NGUOI="${SAO_LUU_DB_URL#*://}"; NGUOI="${NGUOI%%:*}"
  [[ "$NGUOI" == postgres.* ]] || { echo "LỖI CẤU HÌNH: chuỗi kết nối Session pooler phải có tên người dùng dạng postgres.<mã project> (hiện là '$NGUOI'). Lấy lại chuỗi ở Supabase › Connect › Direct › Session pooler." >&2; exit 1; }
  [[ "$SAO_LUU_DB_URL" == *:5432/* ]] || { echo "LỖI CẤU HÌNH: Session pooler dùng cổng 5432 (cổng 6543 là loại khác)." >&2; exit 1; }
fi
# Chẩn đoán chuỗi kết nối (KHÔNG in mật khẩu): giúp thấy chuỗi trên GitHub đang sai ở đâu
if [ -n "${SAO_LUU_DB_URL:-}" ]; then
  _R="${SAO_LUU_DB_URL#*://}"; _U="${_R%%:*}"; _R2="${_R#*:}"; _P="${_R2%@*}"; _H="${_R2##*@}"
  _OK=co; [[ "$_P" =~ ^[A-Za-z0-9]+$ ]] || _OK=KHONG
  echo "Chẩn đoán kết nối: người dùng=$_U | mật khẩu: ${#_P} ký tự, chỉ chữ và số=$_OK | máy chủ/cổng/csdl=${_H}" | sed -E 's/[[:space:]]+$//'
  [ "$_OK" = co ] || echo "GỢI Ý: mật khẩu có ký tự đặc biệt / khoảng trắng / dấu ngoặc: đặt lại chỉ gồm chữ và số." >&2
fi
export PGOPTIONS="-c default_transaction_read_only=on -c timezone=UTC"

echo "1/5 sao lưu schema public (cấu trúc + dữ liệu + hàm + RLS)"
pg_dump "${ARGS[@]}" --format=custom --compress=6 --no-owner --no-privileges --schema=public --file="$TMP/public.dump"
echo "2/5 sao lưu tài khoản (giữ nguyên user_id để quyền không mất)"
psql -X -q "${ARGS[@]}" -c "\copy (select id,email,encrypted_password,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at from auth.users order by created_at) to '$TMP/auth_users.csv' csv header" \
  || { echo "CẢNH BÁO: không đọc được auth.users (quyền?). File sao lưu SẼ THIẾU tài khoản." >&2; : > "$TMP/auth_users.csv"; }
echo "3/5 lập bảng kê đối chiếu"
"$AQ/bang_ke.sh" > "$TMP/bang-ke.txt"
echo "4/5 kiểm tra file sao lưu"
SO_BANG=$(pg_restore --list "$TMP/public.dump" | grep -c " TABLE DATA ")
[ "$SO_BANG" -ge 30 ] || { echo "LỖI: bản sao lưu chỉ có $SO_BANG bảng dữ liệu (< 30), nghi ngờ hỏng. Dừng." >&2; exit 1; }
[ "$(stat -c %s "$TMP/public.dump")" -gt 20000 ] || { echo "LỖI: file sao lưu quá nhỏ. Dừng." >&2; exit 1; }
echo "5/5 đóng gói + mã hóa (AES-256)"
tar -C "$TMP" -cf "$TMP/goi.tar" public.dump auth_users.csv bang-ke.txt
printf '%s' "$SAO_LUU_MAT_KHAU" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 --symmetric --cipher-algo AES256 -o "$OUT/$TEN.tar.gpg" "$TMP/goi.tar"
cp "$TMP/bang-ke.txt" "$OUT/$TEN.bang-ke.txt"
( cd "$OUT" && sha256sum "$TEN.tar.gpg" > "$TEN.sha256" )
echo "XONG: $OUT/$TEN.tar.gpg ($(stat -c %s "$OUT/$TEN.tar.gpg") byte), $SO_BANG bảng, $(grep -vc '^#' "$OUT/$TEN.bang-ke.txt") dòng bảng kê"

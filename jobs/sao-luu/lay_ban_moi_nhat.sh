#!/usr/bin/env bash
# Tải bản sao lưu MỚI NHẤT từ Google Drive về thư mục local (để thử khôi phục). Chỉ đọc trên Drive.
# Dùng: lay_ban_moi_nhat.sh <thư_mục_đích> [nguồn]   → in ra đường dẫn file .tar.gpg
set -euo pipefail
OUT="${1:?Thiếu thư mục đích}"; NGUON="${2:-${SAO_LUU_DICH:-gdrive:LOG-HPDQ-sao-luu}}"; mkdir -p "$OUT"
MOI=$(rclone lsf --files-only "$NGUON" | grep -E '^logistics-.*\.tar\.gpg$' | sort | tail -1)
[ -n "$MOI" ] || { echo "LỖI: chưa có bản sao lưu nào trên $NGUON" >&2; exit 1; }
rclone copy "$NGUON/$MOI" "$OUT" --retries 5 >&2
rclone copy "$NGUON/${MOI%.tar.gpg}.sha256" "$OUT" >&2 || true
( cd "$OUT" && [ ! -f "${MOI%.tar.gpg}.sha256" ] || sha256sum -c "${MOI%.tar.gpg}.sha256" >&2 )
echo "$OUT/$MOI"

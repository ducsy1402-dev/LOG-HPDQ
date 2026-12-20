#!/usr/bin/env bash
# Đưa file sao lưu lên Google Drive bằng rclone. CHỈ THÊM (rclone copy): KHÔNG xóa, KHÔNG ghi đè, KHÔNG đồng bộ-xóa file nào trên Drive.
# Sau khi tải lên, kiểm tra MỌI file trong thư mục local đều có mặt trên Drive với cùng kích thước; thiếu thì báo LỖI (CI đỏ).
# Điểm đến mặc định  gdrive:LOG-HPDQ-sao-luu  (kết nối `gdrive` cấu hình bằng biến RCLONE_CONFIG_GDRIVE_* ở workflow, xem docs/VAN_HANH.md).
# Dùng: len_drive.sh <thư_mục_sao_lưu> [điểm_đến]
set -euo pipefail
THU_MUC="${1:?Thiếu thư mục sao lưu}"; DEN="${2:-${SAO_LUU_DICH:-gdrive:LOG-HPDQ-sao-luu}}"
ls "$THU_MUC"/*.tar.gpg >/dev/null 2>&1 || { echo "LỖI: không có file .tar.gpg trong $THU_MUC" >&2; exit 1; }
echo "Tải lên $DEN (chỉ thêm, không xóa)"
rclone copy "$THU_MUC" "$DEN" --immutable --transfers 2 --retries 5 --low-level-retries 10 -v 2>&1 | grep -E "Copied|ERROR|Failed" || true
echo "Kiểm tra lại trên Drive…"
rclone check "$THU_MUC" "$DEN" --one-way --size-only 2>&1 | tail -3
rclone check "$THU_MUC" "$DEN" --one-way --size-only >/dev/null 2>&1 || { echo "LỖI: có file chưa lên Drive hoặc khác kích thước." >&2; exit 1; }
echo "XONG: $(ls "$THU_MUC" | wc -l) file đã có trên Drive."

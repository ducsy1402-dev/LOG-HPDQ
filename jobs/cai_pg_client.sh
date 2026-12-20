#!/usr/bin/env bash
# Cài công cụ khách PostgreSQL (pg_dump, psql…) đúng phiên bản từ kho chính thức PGDG, kèm rclone + gnupg. Dùng trong GitHub Actions (Ubuntu).
# Phiên bản pg_dump phải >= phiên bản máy chủ cần sao lưu (Supabase hiện dùng 17). Dùng: cai_pg_client.sh 17 [rclone]
set -euo pipefail
VER="${1:?Thiếu phiên bản (VD 17)}"; THEM=""; [ "${2:-}" = "rclone" ] && THEM="rclone"
sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -fsS -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" | sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null
sudo apt-get update -q
sudo apt-get install -y -q "postgresql-client-$VER" gnupg $THEM
echo "/usr/lib/postgresql/$VER/bin" >> "${GITHUB_PATH:-/dev/null}"
"/usr/lib/postgresql/$VER/bin/pg_dump" --version

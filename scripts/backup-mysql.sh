#!/usr/bin/env bash
# 每日备份：mysqldump --single-transaction，保留 7 天。
# 用法：DB_HOST=127.0.0.1 DB_USER=root DB_PASSWORD=... DB_NAME=xiushenji ./scripts/backup-mysql.sh [输出目录]
set -euo pipefail

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD:?请通过环境变量提供 DB_PASSWORD}"
DB_NAME="${DB_NAME:-xiushenji}"
OUT_DIR="${1:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"

mkdir -p "$OUT_DIR"
stamp="$(date +%Y%m%d-%H%M%S)"
file="$OUT_DIR/${DB_NAME}-${stamp}.sql.gz"
tmp="${file}.tmp"

# 先写临时文件，校验 gzip 完整后再原子改名；失败不会留下半截 .sql.gz。
cleanup() { rm -f "$tmp"; }
trap cleanup EXIT

MYSQL_PWD="$DB_PASSWORD" mysqldump \
  --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" \
  --single-transaction --quick --routines --triggers --no-tablespaces \
  "$DB_NAME" | gzip -9 > "$tmp"

gzip -t "$tmp"
mv "$tmp" "$file"
trap - EXIT

# 保留最近 7 天；更早的自动清理
find "$OUT_DIR" -name "${DB_NAME}-*.sql.gz" -type f -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $file"
echo "恢复演练：gunzip -c $file | mysql -h <host> -u <user> -p <db>"
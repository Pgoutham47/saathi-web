#!/usr/bin/env bash
# Restores one Saathi backup (made by backup.sh) into an EMPTY database and an empty documents folder, then checks it:
# row counts per table against the manifest, and the number of document files.
#
#   deploy/backup/restore.sh <backup folder> <target DATABASE_URL> <target documents folder>
#
# The backup private key must be in the GPG keyring (GNUPGHOME). It is kept offline: import it on the machine doing
# the restore, and remove it afterwards. Practise this every month on a scratch database (docs/PRODUCTION.md).
#
# Safety: refuses a target database that already has tables, and refuses a database whose name doesn't contain
# "restore", "scratch" or "test" unless ALLOW_ANY_TARGET=yes (for a real recovery into a new production database).
set -euo pipefail
umask 077

[ $# -eq 3 ] || { echo "Usage: $0 <backup folder> <target DATABASE_URL> <target documents folder>" >&2; exit 2; }
src=$1 target=$2 docs=$3
for f in db.dump.gpg documents.tar.gpg manifest.txt; do [ -s "$src/$f" ] || { echo "Missing $src/$f" >&2; exit 1; }; done

sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi; }
manifest() { awk -v k="$1" '$1 == k { print $2; exit }' "$src/manifest.txt"; }
q() { psql "$target" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
log() { echo "[restore] $*"; }

# 1. The files are the ones the backup wrote.
[ "$(sha256 "$src/db.dump.gpg")" = "$(manifest sha256_db)" ] || { echo "db.dump.gpg checksum does not match the manifest" >&2; exit 1; }
[ "$(sha256 "$src/documents.tar.gpg")" = "$(manifest sha256_documents)" ] || { echo "documents.tar.gpg checksum does not match the manifest" >&2; exit 1; }

# 2. The target is safe to write to.
dbname=$(q "select current_database()")
case "$dbname" in
  *restore*|*scratch*|*test*) ;;
  *) [ "${ALLOW_ANY_TARGET:-}" = yes ] || { echo "Refusing to restore into \"$dbname\": use a database named *restore*/*scratch*/*test*, or set ALLOW_ANY_TARGET=yes for a real recovery." >&2; exit 1; } ;;
esac
tables=$(q "select count(*) from information_schema.tables where table_schema = 'public'")
[ "$tables" = 0 ] || { echo "Refusing: \"$dbname\" already has $tables tables. Restore into a new, empty database." >&2; exit 1; }
mkdir -p "$docs"
[ -z "$(ls -A "$docs")" ] || { echo "Refusing: $docs is not empty." >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# 3. Decrypt and restore.
log "decrypting (created $(manifest created_utc))"
gpg --batch --quiet --output "$work/db.dump" --decrypt "$src/db.dump.gpg"
gpg --batch --quiet --output "$work/documents.tar" --decrypt "$src/documents.tar.gpg"
log "restoring the database into $dbname"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$target" "$work/db.dump"
log "restoring document files into $docs"
tar -C "$docs" -xf "$work/documents.tar"

# 4. Check it against the manifest.
bad=0
while read -r _ table want; do
  got=$(q "select count(*) from public.\"$table\"")
  if [ "$got" != "$want" ]; then echo "  MISMATCH $table: backup had $want rows, restored $got" >&2; bad=1; fi
done < <(grep '^rows ' "$src/manifest.txt")
want_docs=$(manifest document_files)
got_docs=$(find "$docs" -type f -name '*.bin' | wc -l | tr -d ' ')
[ "$got_docs" = "$want_docs" ] || { echo "  MISMATCH document files: backup had $want_docs, restored $got_docs" >&2; bad=1; }
# Every document row points at a file that is there.
missing=0
while read -r key; do [ -z "$key" ] || [ -f "$docs/$key.bin" ] || missing=$((missing + 1)); done < <(q "select storage_key from documents where storage_key is not null" 2>/dev/null || true)
[ "$missing" = 0 ] || { echo "  $missing document rows point at files that are not in the backup" >&2; bad=1; }

if [ "$bad" = 0 ]; then
  log "OK: $(grep -c '^rows ' "$src/manifest.txt") tables match the manifest, $got_docs document files restored."
else
  log "FAILED: see the mismatches above."; exit 1
fi

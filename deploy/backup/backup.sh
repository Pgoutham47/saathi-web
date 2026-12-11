#!/usr/bin/env bash
# Daily backup of Saathi: the PostgreSQL database and the (already encrypted) document files, each encrypted again to
# the backup public key, with a manifest of checksums and row counts. The server holds only the public key, so it can
# write backups but can't read them; the private key is kept offline by two people (docs/PRODUCTION.md).
#
#   DATABASE_URL=... BACKUP_PUBLIC_KEY=/etc/saathi/backup-public.asc deploy/backup/backup.sh
#
# Settings (environment):
#   DATABASE_URL        the database to back up (required)
#   BACKUP_PUBLIC_KEY   GPG public key file to encrypt to (required)
#   DOCUMENTS_DIR       document files folder (default /srv/saathi/documents)
#   BACKUP_DIR          where backups are written (default /srv/saathi/backups)
#   BACKUP_S3_URI       optional, e.g. s3://saathi-backups-mumbai/daily: each backup is also copied there
#   KEEP_DAYS           local backups older than this are removed (default 14; S3 keeps its own, by lifecycle rule)
#   BACKUP_PING_URL     optional: called after a good backup (a dead-man's switch alerts when it stops)
set -euo pipefail
umask 077

: "${DATABASE_URL:?Set DATABASE_URL}"
: "${BACKUP_PUBLIC_KEY:?Set BACKUP_PUBLIC_KEY to the backup public key file}"
DOCUMENTS_DIR=${DOCUMENTS_DIR:-/srv/saathi/documents}
BACKUP_DIR=${BACKUP_DIR:-/srv/saathi/backups}
KEEP_DAYS=${KEEP_DAYS:-14}
[ -r "$BACKUP_PUBLIC_KEY" ] || { echo "Can't read $BACKUP_PUBLIC_KEY" >&2; exit 1; }
[ -d "$DOCUMENTS_DIR" ] || { echo "No documents folder at $DOCUMENTS_DIR" >&2; exit 1; }

stamp=$(date -u +%Y%m%dT%H%M%SZ)
out="$BACKUP_DIR/$stamp"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out" "$work/gnupg"
chmod 700 "$work/gnupg"

log() { echo "[backup $stamp] $*"; }
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi; }

# 1. Row counts, then the dump (custom format: compressed, restorable table by table).
log "counting rows"
psql "$DATABASE_URL" -X -At -v ON_ERROR_STOP=1 -c "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1" > "$work/tables"
: > "$work/counts"
while read -r table; do
  [ -n "$table" ] || continue
  printf '%s %s\n' "$table" "$(psql "$DATABASE_URL" -X -At -v ON_ERROR_STOP=1 -c "select count(*) from public.\"$table\"")" >> "$work/counts"
done < "$work/tables"
log "dumping the database"
pg_dump --format=custom --compress=6 --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$work/db.dump"

# 2. The document files (each file is already AES-256-GCM encrypted with DOCUMENT_KEY).
log "packing document files"
tar -C "$DOCUMENTS_DIR" -cf "$work/documents.tar" .
doc_files=$(find "$DOCUMENTS_DIR" -type f -name '*.bin' | wc -l | tr -d ' ')

# 3. Encrypt both to the backup public key.
encrypt() { gpg --batch --yes --quiet --homedir "$work/gnupg" --trust-model always --recipient-file "$BACKUP_PUBLIC_KEY" --output "$2" --encrypt "$1"; }
log "encrypting"
encrypt "$work/db.dump" "$out/db.dump.gpg"
encrypt "$work/documents.tar" "$out/documents.tar.gpg"

# 4. Manifest: what is inside, so a restore can be checked against it.
{
  echo "created_utc $stamp"
  echo "pg_dump_version $(pg_dump --version | grep -oE '[0-9]+(\.[0-9]+)+' | head -1)"
  echo "document_files $doc_files"
  echo "sha256_db $(sha256 "$out/db.dump.gpg")"
  echo "sha256_documents $(sha256 "$out/documents.tar.gpg")"
  sed 's/^/rows /' "$work/counts"
} > "$out/manifest.txt"

# 5. Off the server: to S3 in the same India region (encrypted at rest there too).
if [ -n "${BACKUP_S3_URI:-}" ]; then
  log "copying to $BACKUP_S3_URI/$stamp/"
  aws s3 cp --recursive --only-show-errors --sse aws:kms "$out" "$BACKUP_S3_URI/$stamp/"
fi

# 6. Remove old local copies.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*Z' -mtime +"$KEEP_DAYS" -exec rm -rf {} +

if [ -n "${BACKUP_PING_URL:-}" ]; then curl -fsS -m 10 --retry 3 "$BACKUP_PING_URL" > /dev/null || log "ping failed"; fi
log "done: $out ($(du -sh "$out" | awk '{print $1}'), $doc_files document files)"
echo "$out"

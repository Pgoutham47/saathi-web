# Saathi in production (India region)

How to run Saathi for the pilot: what runs where, the settings, how to deploy, backups and monitoring.
Nothing here has been deployed yet. Every step that creates an account, spends money or touches a real service is
marked **(you)**.

Files:

| File | What it is |
| --- | --- |
| `apps/api/Dockerfile` | The API image (NestJS, Node 22, runs as a non-root user). |
| `apps/web/Dockerfile` | The web app image (Next.js). |
| `deploy/docker-compose.prod.yml` | One server: Caddy (HTTPS), web, API, plus `migrate` and an optional local database. |
| `deploy/Caddyfile` | HTTPS, security headers, `/api/*` to the API, the rest to the web app. |
| `deploy/env/api.env.example` | Every API setting, with no secrets. Copy it to `deploy/env/api.env` on the server. |
| `deploy/backup/backup.sh` | Daily encrypted backup of the database and the document files. |
| `deploy/backup/restore.sh` | Restore into an empty database and check it against the backup. |
| `apps/api/src/config/production.ts` | The start-up check: the API refuses to start with unsafe settings. |

## 1. What runs

```
browser ──https──▶ Caddy ─┬─ /api/* ─▶ API (NestJS, :4000) ─▶ PostgreSQL 17 (managed, same region)
                          │                    └──────────────▶ /data/documents (encrypted files, a disk)
                          └─ everything else ─▶ web (Next.js, :3100)
```

- **One copy of the API.** The scheduled jobs (agent every 15 minutes, monthly fairness report) run inside the API.
  They are safe to run twice, but keep one copy for the pilot.
- **Document files are on a disk** (`/data/documents`). Each file is already encrypted with `DOCUMENT_KEY`
  (AES-256-GCM), and statement and passbook files stored in the database are encrypted the same way. Use an
  encrypted disk anyway.
- **All data stays in India** (Mumbai `ap-south-1`, or `asia-south1` on Google). Three settings can send data to
  Anthropic (USA): `AGENT_MODE=claude` (the chat), `DOCUMENT_READER=claude` (document photos) and `TEAM_MODE=claude`
  (the four agents: statements, record photos, loans, the file, the bank's decision). Keep all three off for the pilot:
  `AGENT_MODE=scripted`, `DOCUMENT_READER=none`, `TEAM_MODE=off`, `TEAM_PHOTOS=none`. Turn one on only after Anthropic
  has signed zero data retention and a data processing agreement, and then set `ANTHROPIC_ZDR=yes`.
- **Even with Claude on, each person decides.** Claude is used for a person only after their own separate yes to AI
  (off by default, on the notice and in Me). Helpers can't give or change it. Voice typing happens in the person's
  browser (Chrome sends audio to Google). See `docs/DATA_PROTECTION.md`.

## 2. Settings

All settings are in `deploy/env/api.env.example`. The API **refuses to start** in production when:

| Setting | Must be |
| --- | --- |
| `OTP_DELIVERY` | `sms` (`log` would show sign-in codes to anyone) |
| `SMS_DELIVERY` | `provider` (`log` sends nothing) |
| `OTP_SECRET` | 32+ random characters (`openssl rand -base64 33`) |
| `DOCUMENT_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`), different from `OTP_SECRET` |
| `DATABASE_URL` | set (add `?sslmode=require` for a managed database) |
| `WEB_ORIGIN` | the public `https://` address |
| `GRIEVANCE_EMAIL` | set (the privacy notice shows it) |
| `AGENT_MODE`, `DOCUMENT_READER`, `TEAM_MODE` | set on purpose (`scripted` / `none` / `off` keep data in India) |
| `TEAM_PHOTOS` | not set, `none` or `claude` |
| `ANTHROPIC_API_KEY` | set, if any of the three above is `claude` |
| `ANTHROPIC_ZDR` | `yes`, if any of the three is `claude`: set it only once zero data retention and a DPA with Anthropic are signed |
| `SEED_FAKE_DATABASES` | not set |
| `TRUST_PROXY_HOPS` | a small number (1 with Caddy in front) |

It warns (but starts) when `OBSERVE_APP_KEY` or `INCOME_TRUSTED_CERTS` is missing, when `STAFF_PASSWORD` is set, or
when the database link has no `sslmode`.

**Keep `DOCUMENT_KEY` safe and copied offline (two people).** Without it, no document in any backup can be read.
Changing it makes every existing document unreadable; there is no key rotation yet.

> **The SMS provider is not built.** With `OTP_DELIVERY=sms` and `SMS_DELIVERY=provider`, the API starts, but sign-in
> codes and reminders fail until `ProviderSmsSender` (`apps/api/src/sms/sms-sender.ts`) and the sms branch of
> `PhoneCodeService` are filled in for the chosen provider, with DLT-registered templates. This blocks the pilot.

## 3. Where to host: three options

All three are in India. Prices are rough monthly figures in USD for the pilot size (a few hundred people, one
branch), before tax. Check the provider's price page before buying.

| | A. One server + managed DB (recommended) | B. Containers, no servers to look after | C. Indian cloud provider |
| --- | --- | --- | --- |
| Where | AWS Mumbai `ap-south-1` | AWS Mumbai `ap-south-1` | E2E Networks (or similar), Delhi/Mumbai |
| App | EC2 `t4g.small` (2 GB) running `docker-compose.prod.yml` | ECS Fargate (web + API tasks) behind a load balancer | one VM running `docker-compose.prod.yml` |
| Database | RDS PostgreSQL 17, `db.t4g.micro`, 20 GB, 7-day backups | RDS, same | their managed PostgreSQL, or PostgreSQL on a second VM |
| Documents | encrypted EBS disk + daily backup to S3 | EFS (shared disk) | VM disk + their object storage |
| Rough cost | **≈ $40 / month (≈ ₹3,500)**: EC2 ~$13, RDS ~$18, disk ~$4, S3 + transfer ~$3 | ≈ $90–110 / month: load balancer ~$20, NAT ~$35, Fargate ~$20, RDS ~$18, EFS ~$3 | ≈ ₹3,000–6,000 / month |
| Good | cheap, simple, one place to look | no server to patch, easy to grow | Indian company and billing, data clearly in India |
| Less good | you patch one server; a server failure means minutes of downtime | 2–3× the cost, more moving parts | fewer managed services; backups and monitoring are more on you |

**Recommendation: A** for the pilot. It costs the least, keeps the data in Mumbai with managed database backups,
and the same compose file moves to B later. Turn on RDS Multi-AZ (about double the database cost) once real money
decisions depend on it.

## 4. Runbook: option A on AWS Mumbai

Each **(you)** step needs your account and your yes.

1. **(you)** Create or choose an AWS account. Turn on MFA for the root user and create an admin user. Set a billing
   alarm (for example at $60).
2. **(you)** Region **Asia Pacific (Mumbai) `ap-south-1`** for everything below.
3. **Network.** Use the default VPC. Create two security groups:
   - `saathi-web`: allow 80 and 443 from anywhere, and 22 only from your office IP (or use SSM Session Manager and
     no SSH at all).
   - `saathi-db`: allow 5432 only from `saathi-web`.
4. **(you) Database.** RDS → PostgreSQL 17 → `db.t4g.micro`, 20 GB gp3, storage encryption on, automated backups
   7 days, *not* publicly accessible, security group `saathi-db`. Create the database `saathi` and a user `saathi`.
5. **(you) Server.** EC2 `t4g.small` (ARM), Ubuntu 24.04, 30 GB encrypted gp3 root disk, plus a second encrypted
   gp3 disk (20 GB) mounted at `/srv/saathi` for documents and local backups. Security group `saathi-web`. Attach an
   Elastic IP.
6. **On the server:** install Docker and the compose plugin, `postgresql-client-17`, `gnupg` and the AWS CLI.
   Create `/srv/saathi/documents` and `/srv/saathi/backups`, owned by uid 1000 (the `node` user in the images).
7. **(you) DNS.** Point the site name (for example `saathi.<your-domain>.in`) at the Elastic IP. Caddy gets the
   HTTPS certificate on first start.
8. **Code and settings.** Copy the repository to `/opt/saathi`. Then
   `cp deploy/env/api.env.example deploy/env/api.env && chmod 600 deploy/env/api.env` and fill it in:
   `DATABASE_URL` (the RDS address with `?sslmode=require`), new `OTP_SECRET` and `DOCUMENT_KEY`, `WEB_ORIGIN`,
   `GRIEVANCE_EMAIL`. **(you)** Store `DOCUMENT_KEY` offline as well.
9. **Build and migrate.**
   ```bash
   cd /opt/saathi/deploy
   export SITE_ADDRESS=saathi.example.in
   docker compose -f docker-compose.prod.yml build
   docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
   ```
10. **Start.** `docker compose -f docker-compose.prod.yml up -d`, then check `https://<site>/api/health` returns
    `{"ok":true,"database":"up"}`.
11. **First admin.** Create the first admin account (see `docs/PILOT_RUNBOOK.md`, "Launch checklist"). Do **not**
    set `STAFF_PASSWORD` in production.
12. **Backups.** Set them up as in section 6.
13. **(you) Monitoring.** Link NestJS Observe and set up the alerts in section 7.

### Every deploy

```bash
cd /opt/saathi && git pull           # or copy the new release
cd deploy
docker compose -f docker-compose.prod.yml build
deploy/backup/backup.sh              # a fresh backup before migrations
docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
docker compose -f docker-compose.prod.yml up -d
curl -fsS https://$SITE_ADDRESS/api/health
```

- **Migrations** run before the new API starts. The `migrate` command (`node dist/scripts/migrate.js`) uses
  drizzle's migrator with the SQL in `apps/api/drizzle`. Each migration runs in a transaction, and a database
  lock stops two copies from running at once. It was tested locally: a fresh database got all 32 tables, and a
  second run did nothing.
- **Health check:** `GET /health` checks the database. Docker restarts a container whose health check fails.
- **Rolling back:** start the previous images. Migrations only go forward, so a release that changed the database
  needs a restore (section 6) or a fix forward. Write migrations that the old code can live with.

## 5. Security in front

`deploy/Caddyfile` sets HTTPS (with automatic certificates), HSTS, `nosniff`, `X-Frame-Options: DENY`, a
Referrer-Policy and a Permissions-Policy (camera and microphone for this site only). It also sets a
Content-Security-Policy for the web pages, which needs `'unsafe-inline'` for scripts because Next.js uses inline
scripts. The API sets its own stricter headers, and Caddy doesn't override them. Uploads are capped at 15 MB.

Caddy is the only proxy, so `TRUST_PROXY_HOPS=1`. The API then sees the real client address, and the rate
limits work per person and not per proxy.

## 6. Backups

| What | How | Kept |
| --- | --- | --- |
| Database (point in time) | RDS automated backups | 7 days |
| Database (daily copy) | `backup.sh`: `pg_dump`, encrypted with GPG to the backup public key | 14 days on the server, 90 days in S3 (lifecycle rule) |
| Document files | `backup.sh`: a tar of `/srv/saathi/documents` (files already encrypted with `DOCUMENT_KEY`), encrypted again with GPG | same |

The server holds only the **public** backup key, so it can write backups but can't read them.

**Set up (you):**

1. On a laptop that isn't the server, create the backup key:
   `gpg --quick-gen-key "Saathi backups" future-default default 2y`. Export the public key
   (`gpg --armor --export "Saathi backups" > backup-public.asc`) and copy it to the server at
   `/etc/saathi/backup-public.asc`. Keep the private key offline, with two people (for example, two encrypted USB
   drives).
2. **(you)** Create an S3 bucket in `ap-south-1` (for example `saathi-backups-<name>`). Block public access, turn on
   default encryption (SSE-KMS), turn on versioning, and add a 90-day expiry rule. Give the server an IAM role that
   can only `s3:PutObject` to that bucket.
3. Add the daily job (cron, 02:30 IST):
   ```
   30 21 * * * root DATABASE_URL='postgres://…?sslmode=require' BACKUP_PUBLIC_KEY=/etc/saathi/backup-public.asc DOCUMENTS_DIR=/srv/saathi/documents BACKUP_DIR=/srv/saathi/backups BACKUP_S3_URI=s3://saathi-backups-<name>/daily BACKUP_PING_URL=<dead-man switch URL> /opt/saathi/deploy/backup/backup.sh >> /var/log/saathi-backup.log 2>&1
   ```
   Use a dead-man's-switch check (any uptime service with a "ping me daily" check) so a backup that stops running
   raises an alert.

**Restore** (tested locally on 2026-12-07: all 32 tables and 36 document files matched; it refused a database that
already had tables, a production-like database name, a changed backup file and the wrong key):

```bash
gpg --import backup-private.asc            # on the machine doing the restore; remove it afterwards
createdb saathi_restore_check
deploy/backup/restore.sh /path/to/20261207T211500Z "postgres://…/saathi_restore_check" /tmp/restore-documents
```

`restore.sh` checks the checksums, decrypts and restores. It then compares every table's row count with the
backup's manifest, and checks that every document row has its file. It only writes to an **empty** database
named `*restore*`, `*scratch*` or `*test*`, unless you set `ALLOW_ANY_TARGET=yes` for a real recovery.

**Practise once a month**: restore the latest backup into a scratch database, check that it says OK, then drop it.

For a real recovery, either restore RDS to a point in time (from the console) and keep the documents disk, or
restore both from the daily backup with `ALLOW_ANY_TARGET=yes`. Then point `DATABASE_URL` at the new database and
`DOCUMENTS_DIR` at the restored folder. You need the same `DOCUMENT_KEY`.

## 7. Monitoring (NestJS Observe)

The API already reports traces, errors, logs and metrics to NestJS Observe (`ObserveModule` in
`apps/api/src/app.module.ts`). It sends nothing until it is linked:

- **(you)** In the project, run `npx @nestjs/observe link` and approve the code in the browser. Copy
  `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` from `apps/api/.env` into `deploy/env/api.env` on the server. `.env` is
  not deployed, and nobody else should write these keys.
- **(you)** Check which region Observe keeps data in (see `docs/DATA_PROTECTION.md`). Logs and errors are redacted
  and request bodies are not captured, but user ids and URLs are sent.

**Dashboards to set up in Observe:**

1. **Errors:** error rate and new error types, by endpoint and by release.
2. **Slow endpoints:** p95 latency per route. Watch `POST /applications/:id/documents`, `POST
   /applications/:id/income/*`, `GET /desk/files`, `GET /reports/*` and `POST /applications/:id/file/send`.
3. **Jobs:** the `agent-tasks` run (every 15 minutes) and `monthly-fairness` (the 1st, 06:00): how long they take
   and how often they fail.
4. **SMS and sign-in:** counts of `SMS not sent` warnings and failed `POST /auth/*` code requests.

**Alerts** (send them to the on-call phone and email):

| Alert | When | Why |
| --- | --- | --- |
| API errors | more than 5 server errors (5xx) in 10 minutes, or any new error type | something is broken |
| Slow | p95 above 2 seconds for 15 minutes on any route | people on slow phones give up |
| Job failed | any `Agent run failed` log, or no `agent-tasks` run for 45 minutes | reminders and follow-ups stop |
| SMS/OTP failing | any `SMS not sent` log, or more than 20% of sign-in code requests failing over 30 minutes | nobody can sign in |
| Fairness | any `Proxy check FAILED` or `Fairness report … gap(s)` error log | stop using the score; see the fairness note |
| Site down | the outside uptime check on `https://<site>/api/health` fails twice in a row | everything is down |
| Backup | the daily backup ping is missing | no recent backup |

Outside Observe: an uptime check on `/api/health` every minute, and the backup ping. Any free or cheap uptime
service works. Choose one that is not on the same server.

Logs: Caddy writes access logs (JSON) to the container output. The compose file caps each container's log at
5 × 20 MB, which is a few days at pilot traffic, because the access logs contain client IP addresses. See
`docs/DATA_PROTECTION.md`.

## 8. Checked locally (2026-12-07)

- The Dockerfiles' steps were run without Docker, because the Docker daemon was off. In a copy of the repo:
  `pnpm install --filter …`, `build`, then `pnpm deploy --prod`.
  - The API package (175 MB) started in production mode against a scratch database.
  - `/health` answered 200 with the database up.
  - The web package ran with `next start`, and `/` and the `/api/health` rewrite both answered 200.
- With unsafe settings, the API refused to start and listed every problem.
- **Not checked:** `docker build` itself, Caddy and the HTTPS certificate, and anything in AWS. Run `docker compose
  -f deploy/docker-compose.prod.yml build` once Docker is running.

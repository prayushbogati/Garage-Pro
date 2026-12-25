# Garage Pro API

Smart vehicle service and workshop management backend (Nepal market). NestJS + PostgreSQL + Prisma, REST at `/api/v1`, OpenAPI at `/api/docs`.

## Requirements

- Node.js 22 (pinned in `.nvmrc`)
- npm 10+
- Docker with Docker Compose (PostgreSQL, Redis, MinIO, MailHog)

## Setup (development)

```bash
npm ci
cp .env.example .env
# Edit .env with your secrets (JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, etc.)
docker compose up -d
npm run prisma:migrate:reset   # applies migrations and seeds demo data
npm run start:dev
```

Swagger is available at `/api/docs` and health at `/health`.

## Checks

```bash
npm run lint
npm run typecheck        # tsc --noEmit
npm run test             # unit tests
npm run test:e2e         # e2e tests against docker-compose services
npm run prisma:validate
npm run prisma:migrate:status
npm ci --no-audit --no-fund
```

## OpenAPI client generation

Export the OpenAPI contract (used by the Next.js web client and future Flutter client):

```bash
npm run openapi:export   # writes openapi.json
```

The document includes the shared `ErrorCode` schema so clients can branch on stable machine-readable error codes (`error.code`), not messages.

## Production (Docker)

Build and run the multi-stage image:

```bash
docker build -t garage-pro-api .
docker run -p 3000:3000 --env-file .env garage-pro-api
```

### Production environment variables

Copy `.env.example` to `.env` and set these for production:

| Variable                                                                                   | Purpose                                | Example                       |
| ------------------------------------------------------------------------------------------ | -------------------------------------- | ----------------------------- |
| `NODE_ENV`                                                                                 | Runtime mode                           | `production`                  |
| `PORT`                                                                                     | HTTP port                              | `3000`                        |
| `CORS_ORIGINS`                                                                             | Allowed CORS origins (comma-separated) | `https://app.garagepro.local` |
| `DATABASE_URL`                                                                             | PostgreSQL connection string           | `postgresql://...`            |
| `REDIS_URL`                                                                                | Redis connection string                | `redis://...`                 |
| `MINIO_ENDPOINT` / `MINIO_PORT` / `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` / `MINIO_BUCKET` | S3-compatible object storage           | —                             |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_FROM`                                                    | Outgoing mail                          | —                             |
| `BOOTSTRAP_ADMIN_*`                                                                        | First admin seed credentials           | —                             |
| `JWT_ACCESS_SECRET`                                                                        | Access token signing secret            | **change in production**      |
| `JWT_REFRESH_SECRET`                                                                       | Refresh token signing secret           | **change in production**      |
| `JWT_ACCESS_TTL_SECONDS`                                                                   | Access token TTL                       | `900` (15 min)                |
| `JWT_REFRESH_TTL_SECONDS`                                                                  | Refresh token TTL                      | `604800` (7 days)             |
| `JWT_REMEMBER_TTL_SECONDS`                                                                 | Refresh token TTL with rememberMe      | `2592000` (30 days)           |
| `PASSWORD_RESET_TTL_SECONDS`                                                               | Password-reset token TTL               | `900`                         |
| `GOOGLE_AUTH_ENABLED` / `FACEBOOK_AUTH_ENABLED`                                            | Social login (behind env flags)        | `false`                       |
| `STORAGE_PROVIDER`                                                                         | `minio` or `s3`                        | `s3`                          |

Never commit real secrets. Rotate `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` before production deployment.

### Migrations and seed

```bash
# Apply pending migrations
npx prisma migrate deploy

# Seed demo data (idempotent / rerunnable)
npm run prisma:seed

# Bootstrap the first admin (if not seeded)
npm run bootstrap:admin
```

### Backups

- Back up the PostgreSQL volume (`postgres_data`) regularly with `pg_dump`.
- Back up MinIO object storage (`minio_data`) for vehicle/catalog photos.
- Redis is a cache/job broker; data can be rebuilt but in-flight BullMQ jobs may be lost on unscheduled restart.

## Security notes

- `npm audit --production` reports transitive vulnerabilities that require breaking dependency upgrades (bullmq, prisma, nodemailer, multer, minio). These are tracked as a known, accepted risk in `docs/DECISIONS.md` and should be remediated in a dedicated dependency-upgrade phase with full e2e validation.
- All endpoints require authentication unless explicitly `@Public()`; role guards and ownership checks are enforced in services.
- Error responses use stable `error.code` values; clients must not branch on `error.message`.

## Project structure

```
src/
├─ common/          # decorators, guards, filters, interceptors, DTOs, errors, utils
├─ config/          # env schema + validation
├─ infra/           # prisma, redis, queue, storage, mail, socket, audit, health
└─ modules/         # auth, approvals, profile, customers, vendors, mechanics,
                    # vehicles, catalog, service-requests, billing, dashboard,
                    # notifications, settings
test/               # e2e specs (against docker-compose)
prisma/             # schema, migrations, seed
```

## Phases

Implemented per `AGENTS.md` Section 11: Phases 0–10 (bootstrap, schema, auth, approvals/profile/settings, customers/vendors/mechanics, vehicles/uploads, catalog/inventory, service-requests, billing/payments, dashboards/notifications/realtime, hardening & release readiness).

See `docs/PROGRESS.md` for per-phase status and quality-gate results.

# Decisions

## Package management

- npm is the only package manager.
- `package-lock.json` is committed and reproducible installs use `npm ci`.

## Runtime

- Node 22 is pinned in `.nvmrc`.
- Dependency versions are exact pins in `package.json`.
- No pnpm or Corepack configuration is used.
- Foundation dependencies are pinned in `package.json` and committed in `package-lock.json`.

## Phase 0 scope

- Prisma contains only the generator and PostgreSQL datasource; domain models are deferred to Phase 1.
- The gateway, domain routes, authentication, seed data, and later queues are deferred to their respective phases.
- Incremental TypeScript build metadata is disabled in `tsconfig.json` so Nest watch mode cannot reuse stale output and launch without `dist/main.js`.

## Phase 1 schema

- Human-readable codes use the `CodeSequence` table with one atomic PostgreSQL UPSERT per allocation.
- Soft-delete-aware uniqueness is enforced for active User email/phone and active Vehicle plate values.
- Stock balances remain cache fields; seed opening quantities are recorded through append-only `StockMovement` entries.
- `StockMovement` update and delete operations are forbidden by a PostgreSQL trigger.
- `InvoiceItem` update and delete operations are forbidden once the parent invoice leaves `DRAFT`.
- `OutboxEvent` delivery uses `jobId = outboxEvent.id`, SKIP LOCKED claims, and retry/backoff configuration with a 10-attempt default.

## Dependencies

- `argon2@0.44.0` provides password hashing primitives for seed/bootstrap and future authentication work.
- `bullmq@5.61.0` provides the relay worker's Redis queue transport.
- `@nestjs/jwt@11.0.1`, `@nestjs/passport@11.0.5`, `passport@0.7.0`, and Passport JWT/local/Google/Facebook packages provide Phase 2 authentication primitives.
- `@nestjs/throttler@6.4.0` provides Nest-level route throttling; login attempts also use a Redis 15-minute email-key lockout window.
- `nodemailer@7.0.11` provides SMTP delivery for invite and approval mail jobs; MailHog remains the development sink.
- `minio@8.0.6` provides the S3-compatible storage client behind `StorageService`; `multer@2.0.2` provides multipart memory uploads for the vehicle photo endpoint.

## Phase 4 customer, vendor, and mechanic records

- Customer phone values are normalized with the shared Nepali phone utility before duplicate and persistence checks.
- Customer and vendor list endpoints use the standard pagination envelope with whitelisted sort fields.
- Mechanics created by admins start `ACTIVE` and receive an invite/set-password token without creating a password hash immediately.
- Mechanic availability derives `OFF_DUTY` from `isOnDuty`, `BUSY` at or above `maxConcurrentJobs`, otherwise `AVAILABLE`.

## Phase 6 catalog and inventory

- Catalog `stockQty` is cache data only and cannot be updated through catalog DTOs or PATCH.
- Every stock mutation uses `InventoryService.applyMovement()` and the append-only `StockMovement` ledger.
- The seed interactive transaction uses a 30-second timeout because it creates the demo catalog, movements, and service data in one rerunnable transaction.

## Phase 8 billing and exports

- `pdfkit@0.17.2` generates receipt and statement PDFs.
- `fast-check@4.3.0` provides property-based billing-money tests.
- `nepali-date-converter@3.4.2` provides BS/AD conversion and fiscal-year date helpers.

## Phase 2 authentication

- Access tokens expire in 15 minutes and refresh tokens rotate within families with a 10-second grace period.
- Refresh token rows store SHA-256 hashes only; the signed refresh payload includes a unique `jti`.
- Public signup accepts only CUSTOMER and MECHANIC roles.
- OAuth users are always customers; a missing phone leaves `profileComplete=false` until complete-profile completion.

## Phase 8 billing

- Billing uses `Decimal` and half-up rounding to 2 decimals; tax is configurable in garage settings and defaults to 0%.
- Manual payments are the only payment flow in v1. Gateway providers remain stored for future gateway work but no Pay Now endpoint is exposed.
- Disputes are customer-opened and admin-resolved; resolution requires a required note.
- Statement and ledger exports use the existing transactional outbox and BullMQ documents queue. Export status and signed download URLs are held in Redis for 24 hours.

## Phase 10 security audit (npm audit)

- `npm audit --production` reports 13 vulnerabilities (4 moderate, 9 high) as of Phase 10.
- All high-severity findings are transitive dependencies requiring **breaking dependency upgrades**:
  - `bullmq` 5.61 → 6.9.1 (cron-parser DoS)
  - `prisma` 6.19 → 8.0.1 (deepmerge-ts / effect ReDoS)
  - `nodemailer` 7.0.11 → 11.1.0 (SMTP injection family)
  - `multer` 2.0.2 → 2.5.0 (multipart DoS family)
  - `minio` 8.0.6 → 8.0.7 (decode-uri-component / fast-xml-parser / stream-json)
- **Decision:** do **not** run `npm audit fix --force` in Phase 10. Forcing breaking upgrades without a full Docker-backed e2e regression run risks destabilizing the app. Record as a known, accepted risk; remediate in a dedicated dependency-upgrade phase with complete e2e validation.
- Mitigations already in place: helmet, strict CORS allowlist, body size limits, global throttler, input validation, and no stack traces leaked to clients.

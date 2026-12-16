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

## Phase 2 authentication

- Access tokens expire in 15 minutes and refresh tokens rotate within families with a 10-second grace period.
- Refresh token rows store SHA-256 hashes only; the signed refresh payload includes a unique `jti`.
- Public signup accepts only CUSTOMER and MECHANIC roles.
- OAuth users are always customers; a missing phone leaves `profileComplete=false` until complete-profile completion.

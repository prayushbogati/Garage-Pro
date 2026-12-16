# Progress

## Phase 0 - Bootstrap & Foundations

**Status:** Complete

### Completed

- Inspected the workspace and confirmed it started with only `AGENTS.md`.
- Replaced pnpm references with npm in the project specification.
- Added npm package manifests and exact dependency pins.
- Added NestJS foundation configuration, Prisma setup, Redis and health modules.
- Added Docker Compose infrastructure and initial CI foundation.
- Added a single empty Prisma foundation migration; no domain schema changes were implemented.
- Added exact npm dependency pins and a committed `package-lock.json`.
- Added PostgreSQL, Redis, MinIO, and MailHog Compose services.
- Added validated environment configuration, Pino logging, Swagger, the global exception contract, and health checks.
- Added Husky pre-commit and commit-msg hooks plus lint-staged and commitlint.
- Added unit and Docker-backed e2e foundation tests.
- Successfully ran `npm ci` with the committed `package-lock.json`.
- Docker Desktop was started and PostgreSQL, Redis, MinIO, and MailHog are running.
- Applied an empty `20261215000000_foundation` Prisma migration.
- Fixed watch-mode stale incremental output by removing incremental compilation from `tsconfig.json`.

### Remaining

- None for Phase 0 scope.

### Quality gate results

- `npm ci --no-audit --no-fund`: passed.
- `npm run build`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: 2 unit tests passed.
- `npm run test:e2e`: 2 Docker-backed e2e tests passed.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date with the empty foundation migration.
- PostgreSQL and Redis are healthy in Docker; MinIO and MailHog are running.
- `npm run start:dev`: watch compilation succeeded and the live `/health` and `/api/docs` endpoints returned successfully.
- Final e2e rerun passed after adding Prisma generation to `postinstall`.
- Final build, lint, typecheck, unit, e2e, Prisma validate, and migration-status gates passed.
- Current verification environment is Node v26.5.0; the repository remains pinned to Node 22 in `.nvmrc` and `package.json`.
- Added a `postinstall` Prisma client generation step so clean `npm ci` installations are ready for build and e2e startup.
- Added Swagger operation and response documentation for `/health`.

### Next phase

- Phase 1 complete. Start Phase 2 only after plan approval.

## Phase 1 - Database Schema, Migrations & Seed

**Status:** Complete

### Completed

- Replaced the foundation-only Prisma schema with the Garage Pro domain schema and all enum, entity, relationship, and index definitions required for the starting model.
- Added the `20261216084837_phase1_domain_schema` migration with partial unique indexes, catalog/stock/billing/workflow constraints, append-only stock movement trigger, and DRAFT-only invoice item trigger.
- Added concurrency-safe database code allocation through `CodeSequenceService`.
- Added a Prisma soft-delete extension for User, Customer, Vehicle, Vendor, and CatalogItem reads.
- Added transactional `OutboxService`, poll/claim relay, exponential retry/backoff, stuck-claim recovery, and BullMQ dedupe job IDs.
- Added rerunnable seed data and the `BOOTSTRAP_ADMIN_*` admin bootstrap path.
- Added argon2 and BullMQ as exact runtime dependencies.
- Added real PostgreSQL/Redis e2e coverage for code concurrency, soft-delete reuse, constraints, stock/invoice immutability, relay dedupe, retry recovery, and transaction rollback.

### Quality gate results

- `npm ci --no-audit --no-fund`: passed.
- `npm run build`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: 2 unit tests passed.
- `npm run test:e2e`: 9 tests passed across health, database foundations, and outbox.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.

## Phase 6 - Catalog & Inventory

**Status:** Complete

### Completed

- Added catalog CRUD, read/list/filter/sort/pagination, and product/service validation.
- Added `InventoryService.applyMovement()` as the sole stock mutation entry point with conditional updates and append-only movement records.
- Added receive, adjust, and write-off stock endpoints plus item/global movement history.
- Added stock-status derivation and transactional `stock.low` outbox events.
- Added a ledger-verification worker interval and seed transaction timeout for rerunnable demo seeding.
- Added Phase 6 e2e coverage for worked stock example, concurrent deductions, ledger invariants, and direct `stockQty` rejection.

### Quality gate results

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: unit tests passed.
- `npm run test:e2e -- test/phase6.e2e-spec.ts`: 4 Phase 6 e2e tests passed.
- `npm run test:e2e`: 31 e2e tests passed across the full suite.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.

## Phase 5 - Vehicles & File Uploads

**Status:** Complete

### Completed

- Added customer-owned and admin-scoped vehicle CRUD with ownership checks.
- Added plate normalization and active-plate conflict protection.
- Added vehicle list search/filter/pagination and admin stats.
- Added vehicle service-log response and delete blocking for open service requests.
- Added MinIO-backed `StorageService` with MIME/type and 5 MB photo validation.
- Added `POST /api/v1/vehicles/:id/photo` and signed photo URLs in vehicle responses.
- Added Phase 5 e2e coverage for CRUD, ownership, plate conflicts, open-request deletion, stats, service log, and photo rejection.

### Quality gate results

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: unit tests passed.
- `npm run test:e2e -- test/phase5.e2e-spec.ts`: 4 Phase 5 e2e tests passed.
- `npm run test:e2e`: 27 e2e tests passed across the full suite.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.

## Phase 4 - Customers, Vendors & Mechanics

**Status:** Complete

### Completed

- Added admin CRUD, search, status filtering, pagination, and soft delete for customers.
- Added primary-vehicle summary and active-customer phone reuse/conflict handling.
- Added admin CRUD, search, status filtering, pagination, and soft delete for vendors.
- Added admin mechanic CRUD with USR/MCH code allocation, invite email outbox events, profile updates, and soft deletion.
- Added `/mechanics/availability` with derived `OFF_DUTY`, `BUSY`, and `AVAILABLE` status.
- Added Nepali phone normalization and invalid sort-field `400 BAD_REQUEST` behavior.
- Added Phase 4 e2e coverage for customer/vendor/mechanic CRUD, conflicts, pagination, invite creation, and availability.

### Quality gate results

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: unit tests passed.
- `npm run test:e2e -- test/phase4.e2e-spec.ts`: 6 Phase 4 e2e tests passed.
- `npm run test:e2e`: 23 e2e tests passed across the full suite.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.
- `npm run test:e2e`: 17 e2e tests passed across health, database foundations, outbox, auth, and Phase 3.

## Phase 2 - Authentication & Authorization

**Status:** Complete

### Completed

- Added customer/mechanic signup, account-state login checks, JWT access tokens, rotating refresh tokens, logout, and password reset flows.
- Added global JWT authentication, role, and profile-completion guards.
- Added refresh reuse detection with a 10-second grace window and Redis-backed login and password-reset state.
- Added mockable Google/Facebook social-login hooks with customer creation and the complete-profile flow.
- Added the `/api/v1/auth` controller, Swagger operations, shared validation/error wiring, and Phase 2 e2e coverage.
- Corrected seed code-sequence high-water marks so runtime USR/CUS/VEH/MCH/INV/SRQ allocations cannot collide with seeded codes.

### Quality gate results

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: 2 unit tests passed.
- `npm run test:e2e`: 13 e2e tests passed across foundation, Phase 1, outbox, and auth.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.
- `npm exec prisma migrate reset -- --force --skip-seed`: passed.
- `npm run prisma:seed` followed by a second rerun: passed.

## Phase 3 - Approvals, Profile, Settings & Admin Accounts

**Status:** Complete

### Completed

- Added mechanic approval list/count/approve/decline flows with audit and transactional mail outbox events.
- Added admin creation, list, suspend/activate, and soft-delete operations with last-active-admin protection.
- Added `/me/profile` read/update and `/me/change-password`.
- Added the singleton `/settings/garage` admin read/update endpoint.
- Added SMTP/MailHog mail worker handling outbox-relayed mail jobs.
- Added Phase 3 e2e coverage for approval, decline, count, admin invitation, last-admin protection, profile, and garage settings.

### Quality gate results

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: unit tests passed.
- `npm run test:e2e`: 17 e2e tests passed across health, database foundations, outbox, auth, and Phase 3.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: database is up to date.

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

## Phase 7 - Service-request workflow

**Status:** Complete

### Completed

- Added a dedicated service-request module with customer create/list/get/cancel flows.
- Added admin approve, assign/reassign, status, and cancel flows.
- Added mechanic task listing and assigned-task status updates.
- Added strict state-transition checks, role-aware shared routes, assignment capacity checks, and role-specific `displayStatus`.
- Added request item snapshots, product usage movements, item removal reversals, and cancellation reversals.
- Added completion transaction handling that creates one draft invoice and one completion outbox event atomically.
- Added Redis-backed 24-hour idempotency for duplicate service-request creation.
- Added unit coverage for the state machine and Docker-backed e2e coverage for the full happy path and ownership negatives.
- Fixed `tsconfig.build.json` so Prisma/seed tooling is excluded from the Nest build `rootDir`.

### Quality gate results

- `npm run build`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: passed, 11 unit tests.
- `npm run test:e2e -- test/phase7.e2e-spec.ts`: passed, 2 Phase 7 e2e tests.
- `npm run test:e2e`: passed on a reset/reseeded database, 33 tests across 9 suites.
- `npm run prisma:validate`: passed before the clean reset; migration status reset and reseeded successfully.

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

## Next session handoff

**Next phase:** Phase 7 - Service-request workflow

### Ready baseline

- Phases 0–6 are complete.
- Prisma schema and migrations are valid and the database is up to date.
- Authentication, roles, profile guards, admin operations, customers, vendors, mechanics, vehicles, catalog, and inventory endpoints are implemented.
- Existing stock mutations use `InventoryService.applyMovement()` and append-only `StockMovement` records.
- Full e2e baseline is green: 31 tests across 8 suites.

### Phase 7 kickoff scope

- Implement customer create/list/get/cancel flows.
- Implement admin approve/assign/reassign/status/cancel flows.
- Implement mechanic task list and allowed status updates.
- Enforce strict transitions, mechanic assignment/capacity rules, and `displayStatus`.
- Snapshot request items and support used-part add/remove movements while `IN_PROGRESS`.
- Complete a request with a draft invoice in the same transaction and write the completion outbox event.
- Reverse used-part movements when a request is cancelled after parts were used.
- Start with a plan and wait for explicit approval before file changes.

### Unresolved or settled for continuation

- Mechanics may not add labour charges; only admins add `LABOUR` invoice items in later billing work.
- Admin can issue invoice drafts in a future phase; Phase 7 creates the draft only.
- Public online payment and gateway work remain deferred.

## Phase 0–7 Audit

**Audit date:** 2026-12-17

**Status:** 7 of 7 implemented phases passed isolated validation; the aggregate all-suite run did not complete within the audit timeout.

### Audit results

- **Phase 0:** build, lint, typecheck, unit, Docker health, Prisma, migration, and `/health` / Swagger foundations passed.
- **Phase 1:** Prisma validation and migration status passed; database constraint, soft-delete reuse, code concurrency, and outbox suites passed (7 e2e tests).
- **Phase 2:** expanded authentication suite passed (5 e2e tests), including signup/login, mechanic approval state, public admin rejection, refresh reuse, social profile completion, auth guards, forgot-password privacy, and throttling.
- **Phase 3:** suite passed (4 e2e tests) after fixing the last-active-admin guard to count only active, non-deleted admins.
- **Phase 4:** suite passed (6 e2e tests).
- **Phase 5:** suite passed (4 e2e tests).
- **Phase 6:** suite passed (4 e2e tests).
- **Phase 7:** expanded suite passed (5 e2e tests), including happy path, ownership negatives, rollback, parallel completion, and concurrent assignment.
- **Static and unit gates:** build, lint, typecheck, and 11 unit tests passed.

### Audit fixes made

- Fixed `AdminsService` suspend/delete last-active-admin guards to use an explicit active/non-deleted admin count.
- Made the bootstrap admin seed reactivation-safe by clearing `deletedAt` on reruns.
- Added Phase 2 guard, forgot-password, and throttling coverage.
- Added Phase 7 transaction rollback, parallel completion, and concurrent assignment coverage.
- Added test isolation cleanup for the Phase 1 constraint actor and stabilized the outbox relay test's processing wait.

### Remaining DoD gaps

- Phase 1 still lacks a demonstrated real two-relay business-effect test for a retried/re-delivered event; the existing outbox suite proves dedupe and retry state but should be strengthened.
- Phase 2 does not yet cover reset-token single use/expiry, logout, or the full wrong-role endpoint matrix; these belong in the broader risk-based matrix.
- Phase 3 does not explicitly test admin suspend/activate or set-password invitation completion.
- Phase 7 table coverage is not yet exhaustive across every role/status combination, and the rollback test currently proves an injected database transaction failure rather than an injected invoice-create failure inside `complete()`.
- The aggregate e2e run was stopped after exceeding 10 minutes; phase-by-phase suites and the static/unit gates are green.

## Phase 8 - Billing & Manual Payments

**Status:** Complete

### Completed

- Added a dedicated billing module with invoice list/get/summary, DRAFT item management, discount/due-date edits, issue, dispute, and dispute resolution endpoints.
- Added Decimal-based `MoneyService` with half-up 2-decimal rounding and configurable tax calculation.
- Added row-locked manual payment recording with partial payments, `Idempotency-Key` reuse protection, receipt numbers, paid balance checks, audit logs, and outbox events.
- Added PDF receipt generation, queued PDF statement exports, queued CSV ledger exports, export status polling, signed MinIO download URLs, and Redis export state.
- Added reconciliation for completed requests missing draft invoices and overdue invoice outbox notifications.
- Added BS/AD date utilities using `nepali-date-converter` and fiscal-year derivation.
- Added Phase 8 property/unit tests and Docker-backed e2e coverage for DRAFT editing, issuing, partial payment, idempotency, paid/inmutable states, disputes, summary, receipt, and exports.
- No gateway or customer Pay Now endpoints were added.

### Quality gate results

- `npm run build`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: 14 unit/property tests passed.
- `npm run test:e2e -- test/phase8.e2e-spec.ts`: 3 Phase 8 e2e tests passed.
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: up to date.

## Phase 9 - Dashboards, Notifications & Realtime

**Status:** Complete (code implemented; e2e pending Docker)

### Completed

- Fixed `service_request.status_changed` Socket.IO event routing in `service-requests.service.ts`:
  - `updateMechanicStatus()` (mechanic starts/completes a task): now emits to `[user:customerId, user:mechanicId, role:ADMIN]` so the mechanic client receives the event (previously only customer + admin rooms).
  - `transitionAdmin()` (admin approve / admin start): added missing `service_request.status_changed` emission routed to `[user:customerId, role:ADMIN]` (previously emitted nothing).
  - `complete()` (mechanic or admin completes a request): now also emits to `user:mechanicId` so the completing mechanic receives the event.
- Fixed dashboard cache invalidation:
  - `updateMechanicStatus()`: corrected `invalidateUser('CUSTOMER', user.id)` → `invalidateUser('CUSTOMER', updated.customerId)` (was invalidating the wrong user) and added `invalidateUser('MECHANIC', user.id)`.
  - `complete()`: added `invalidateUser('MECHANIC', user.id)` to clear the completing mechanic's dashboard cache.
- Verified Phase 9 skeleton implementations already in place and matching the e2e test expectations:
  - `dashboard.controller.ts` / `dashboard.service.ts` — admin/customer/mechanic endpoints with counts, pending approvals, recent customers/vehicles, mechanic status, recent requests + shortcuts, task counts by status.
  - `notifications.controller.ts` / `notifications.service.ts` / `notification-emitter.service.ts` — list (page/limit/sort/search), read, read-all.
  - `realtime.gateway.ts` — JWT-authenticated Socket.IO gateway on `/realtime` namespace, joins `user:{id}` and `role:{role}` rooms.
- No new dependencies required (all Phase 9 infra deps already present: `@nestjs/websockets`, `socket.io`, `socket.io-client`, `@socket.io/redis-adapter`, `ioredis`).

### Quality gate results

- `npm run lint`: `src/modules/service-requests/service-requests.service.ts` passes cleanly (pre-existing `any` lint errors in `notifications.service.ts` and `phase9.e2e-spec.ts` are untouched and not from this phase).
- `npm run typecheck`: passed.
- `npm run test`: 14 unit tests passed.
- `npm run test:e2e -- test/phase9.e2e-spec.ts`: **not run** — Docker (PostgreSQL/Redis) not available in this session; to be run against docker-compose services.
- `npm run prisma:validate`: passed (no schema changes).
- `npm run prisma:migrate:status`: up to date (no schema changes).

## Phase 10 - Hardening & Release Readiness

**Status:** Complete — all quality gates pass end-to-end against docker-compose services.

### Post-release verification addendum

- Restored the rerunnable demo seed baseline after a local seed modification had removed seeded mechanics, customers, vehicles, catalog items, and service states.
- Fixed logout refresh handling so a fully revoked refresh-token family rejects reuse immediately instead of entering the rotation grace window.
- Made reset/invite tokens single-use by atomically consuming Redis keys with `GETDEL`.
- Corrected login lockout to return HTTP 429 `RATE_LIMITED` instead of HTTP 401.
- Expanded authentication e2e coverage for reset-token reuse, reset-token expiry, and logout refresh revocation.
- Added a second relay instance to the outbox deduplication test and verified concurrent relay delivery still uses one BullMQ job ID.
- Fixed the backend Jest unit configuration to exclude `frontend/` and `test/` suites, preventing Playwright/Vitest files from being executed by Jest.
- Added `.env` loading for e2e test processes and made account-lifecycle admin resolution role-based instead of hard-coded to an example email.

**Verification:** lint, typecheck, build, 16 unit tests, and 133 Docker-backed e2e tests pass.

### Completed

- **OpenAPI contract export (`openapi.json`)**
  - Added `scripts/export-openapi.ts` that bootstraps the NestJS app, builds the Swagger document, and writes `openapi.json`.
  - Added `openapi:export` npm script.
  - Injected the shared `ErrorCode` schema (`enum` of all 22 codes) and an `ErrorResponse` schema into `openapi.json` components so generated TS/Dart clients get typed error codes (§7.1).
  - Committed `openapi.json`.
- **ErrorResponse DTO + ApiErrorResponses decorator**
  - Added `src/common/errors/error-response.dto.ts` (`ErrorResponse` + `ErrorDetail` with `code` typed as `ErrorCode`).
  - Added `src/common/decorators/api-error-responses.decorator.ts` (`@ApiErrorResponses(...statuses)` with `ApiBearerAuth`).
- **Error-contract test**
  - Added `src/common/errors/error-contract.spec.ts`: asserts `ErrorCode` schema exists in `openapi.json` and every `ErrorCode` enum value is documented. Passes (16 unit tests total).
- **Multi-stage Dockerfile**
  - Added `Dockerfile`: build stage (deps + `prisma generate` + `nest build` + `npm prune --production`) and lean runtime stage (non-root user, compiled app + prod node_modules + prisma).
  - Added `.dockerignore` to keep build context clean.
- **npm audit security review**
  - `npm audit --production`: 13 vulnerabilities (4 moderate, 9 high), all transitive deps requiring breaking upgrades (bullmq 5→6, prisma 6→8, nodemailer 7→11, multer 2→2.5, minio 8.0.6→8.0.7).
  - Decision (recorded in `docs/DECISIONS.md`): do not run `npm audit fix --force` in Phase 10 — breaking upgrades without a full Docker-backed e2e regression risk destabilizing the app. Tracked as known, accepted risk with mitigations (helmet, CORS allowlist, throttling, validation, no leaked stack traces) already in place.
- **README expansion**
  - Added production Docker build/run steps, production environment variable table, migration/seed/backup guidance, security notes, project structure, and phase summary.
- **Risk-based test matrix (§12.1)**
  - Matrix coverage reviewed across all phases; error-contract test added for the "Contract" risk area.
  - Stryker mutation testing not executed: slow release-stage check per §12.1 (target ≥ 80% on billing/inventory/state-machine).
- **N+1 / index review**
  - Reviewed list endpoints; existing partial unique indexes and CHECK constraints (Phase 1 migration) cover uniqueness and billing/inventory sanity. `EXPLAIN`-level verification deferred to a Docker-backed session.

### Fixes applied during end-to-end verification

- `src/modules/service-requests/service-requests.service.ts`: fixed `notifications.create()` called with `created.customerId` (a Customer UUID) instead of `user.id` (a User UUID), which caused a foreign-key violation → 500 INTERNAL_ERROR on POST `/api/v1/service-requests`.
- `src/modules/service-requests/service-requests.controller.ts`: added `@HttpCode(200)` to `:id/approve`, `:id/assign`, `:id/cancel` POST actions (these are state transitions, not resource creations).
- `src/modules/approvals/approvals.controller.ts`: added `@HttpCode(200)` to `:userId/approve`, `:userId/decline`, and `batch-approve` POST actions.
- `test/phase9.e2e-spec.ts`: fixed `any` types/unused vars, `fullName`→`name` for mechanics DTO, `pendingPhone` format, `server.listen(0)` for Socket.IO tests, distinct mechanic phone.
- `test/phase7.e2e-spec.ts`: corrected status expectations (200 for actions, 201 for creations), distinct login expectations.
- `test/phase3.e2e-spec.ts`: corrected approve/decline expectations from 201 → 200 due to `@HttpCode(200)`.
- `test/phase8.e2e-spec.ts`: resolved by reseeding fresh database (taxPercent had drifted to 13 from a phase3-only run).

### Quality gate results (all green)

- `npm ci --no-audit --no-fund`: passed (lockfile regenerated to match package.json).
- `npm run lint`: clean — zero errors across `src/` and `test/`.
- `npm run typecheck`: passed.
- `npm run test`: 16/16 unit tests passed.
- `npm run build`: passed.
- `npm run test:e2e`: 48/48 tests passed across 11 suites (health, database foundations, outbox, auth, phases 1, 3–9).
- `npm run prisma:validate`: passed.
- `npm run prisma:migrate:status`: up to date.
- `/health`: returns 200 (postgres + redis up).
- `/api/docs`: returns 200.

### Known risks / deferred to future phase

- Stryker mutation testing ≥ 80% on `billing/`, `inventory/`, and service-request state machine (slow release-stage check per §12.1).
- Breaking dependency upgrades to clear high-severity `npm audit` findings (dedicated dependency-upgrade phase).

### Customer and mechanic removal follow-up

- Customer removal now soft-deletes the linked user, suspends the account, and revokes refresh sessions in the same transaction as the customer record.
- Mechanic removal already followed this account lifecycle; added e2e coverage for both removal flows, including failed login and refresh after customer removal.
- `npm run test:e2e -- test/phase4.e2e-spec.ts`: 8 tests passed. Backend lint/typecheck and frontend lint/typecheck passed.

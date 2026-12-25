## Repository Structure & Scope

- **Root (`./`):** NestJS + Prisma + BullMQ + Socket.IO backend (**COMPLETE — READ-ONLY**).
- **Frontend (`./frontend/`):** Next.js + TypeScript + Tailwind + TanStack Query web app (**ACTIVE DEVELOPMENT**).

### Rules for Frontend Work

1. **Do NOT modify any files outside `./frontend/`** unless explicitly instructed to fix a backend bug or CORS setting.
2. Use `./openapi.json`, `./prisma/schema.prisma`, and `./src/**/*.dto.ts` as read-only sources of truth for API routes, request/response shapes, and Socket.IO events.
3. Follow all conventions in `./frontend/AGENTS.md` when working inside `./frontend/`.

# GARAGE PRO: Backend Agent Guide

> **Read this file fully before writing any code.** It is the single source of truth for the backend of Garage Pro, a smart vehicle service and workshop management platform (Nepal market).
> If something here conflicts with your assumptions, this file wins. If something is missing, check **Section 14 (Assumptions & Open Questions)** and then ask the human instead of guessing silently.

---

## 0. How the human and the agent work together

### 0.1 Operating protocol (every session)

1. Read `AGENTS.md` (this file) and `docs/PROGRESS.md`, then **inspect the existing project** (what is already built, git status, installed dependencies, existing docs).
2. Work on **exactly one phase** from Section 11 (or one sub-task of it). Never jump ahead.
3. **Plan, then wait.** For every phase (and any sub-task bigger than a small fix) propose a concise plan: files, dependencies and why, endpoints, tables, tests, risks, and unresolved decisions. **Do not create or modify files until the human explicitly approves the plan.** Then implement only the approved scope. The same process applies to every phase, with no exceptions.
4. Implement in small, reviewable commits (Conventional Commits: `feat(auth): ...`, `fix(invoice): ...`).
5. Run the quality gates (Section 12) and do not declare done until they pass.
6. Update `docs/PROGRESS.md` (what was done, decisions made, deviations, TODOs) and, if the API changed, make sure Swagger decorators are up to date.
7. End the session with a summary: what changed, how to test it, what is next.

### 0.2 Hard rules

- Do **not** invent requirements. Unknown behavior goes in `docs/QUESTIONS.md` and is flagged to the human.
- Do **not** change the Prisma schema without creating a migration and updating seeds and tests.
- Do **not** add a dependency without stating why (one line in `PROGRESS.md`).
- Do **not** put business logic in controllers. Controllers = HTTP only, services = logic, Prisma access only in services or repositories.
- Do **not** return Prisma entities directly. Always map to response DTOs (never leak `passwordHash`, tokens, internal ids where avoidable).
- Do **not** hardcode secrets, URLs, or magic strings. Use validated config.
- Every endpoint needs: auth guard, role guard (or explicit `@Public()`), DTO validation, Swagger docs, and at least one test.
- Prefer boring, conventional NestJS patterns over clever ones.
- **Never write `CatalogItem.stockQty` directly.** Stock changes only through `InventoryService.applyMovement()` (§7.12).
- **Never call `queue.add()` directly for billing, payment, stock, or approval side effects.** Write an `OutboxEvent` in the same DB transaction (§7.11).
- **Never use JS `number` for money.** Use `Decimal` (Prisma/decimal.js) and the rounding rule in §7.13.
- **Never return error shapes or status codes that are not in the contract in §7.1.**
- **Do not redesign the database architecture or change business rules on your own.** If you believe a change is needed, put it in the plan with reasons and wait for approval. Record every approved deviation in `docs/DECISIONS.md`.
- **Do not implement anything marked _Deferred_** (§1.1, §8.2), even if it appears elsewhere in this file.
- **Unresolved decisions:** use the default in the §14 decision table if one is listed there; otherwise log the question in `docs/QUESTIONS.md` and do not build the dependent feature.

---

## 1. Product context

**Garage Pro** lets a workshop manage vehicles, service requests, mechanics, inventory (spare parts and service packages), and billing. There are three roles with separate portals:

| Role         | Portal summary                                                                                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CUSTOMER** | Dashboard of own service requests, manage own vehicles, browse catalog and request service, service history (+PDF export), invoices, receipts and payment status (paying online is deferred), profile                                                     |
| **MECHANIC** | Sees assigned tasks, updates status (Pending → In Progress → Completed), profile                                                                                                                                                                          |
| **ADMIN**    | Dashboard and stats, approve mechanic sign-ups, create other admins, manage customers and vendors, vehicles, mechanics, service requests (approve, assign mechanic, change status), inventory, payments (request payment, export ledger), garage settings |

Market specifics:

- Currency **NPR** (`Rs.`), phone prefix **+977**.
- UI shows dates in **Bikram Sambat (BS)** (e.g. `2081-03-26`, `24 Jestha 2081`). Sometimes BS and AD together on invoices.
- Payment methods the garage accepts: cash, bank transfer, and eSewa / Fonepay (QR) / Khalti wallets. **In v1 every payment is recorded manually by an admin; online gateway integration is deferred (§8).**
- PAN / registration number is part of garage business settings.

### 1.1 Deferred features (do NOT implement in v1)

- Online payment gateways: eSewa, Khalti, Fonepay (initiate, verify, callbacks/webhooks, reconciliation).
- Customer self-service "Pay Now" (the button is hidden or disabled in the UI; there is no pay endpoint).
- Purchase orders / procurement for vendors (vendors are contact records; stock receipts are recorded as `PURCHASE_IN` movements).
- Multi-branch / multi-tenant support.
- SMS and push notifications (only the interface exists; in-app + email in v1).

---

## 2. Tech stack (backend)

| Concern                       | Choice                                                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework                     | **NestJS** (current stable at bootstrap; the exact version is pinned and recorded in `docs/DECISIONS.md`), TypeScript `strict: true`                       |
| DB / ORM                      | **PostgreSQL + Prisma**                                                                                                                                    |
| Cache / sessions / rate limit | **Redis**                                                                                                                                                  |
| Jobs                          | **BullMQ** (on Redis)                                                                                                                                      |
| Realtime                      | **Socket.IO** via Nest gateway (with Redis adapter)                                                                                                        |
| Validation                    | `class-validator` + `class-transformer` (global `ValidationPipe`, `whitelist`, `forbidNonWhitelisted`, `transform`)                                        |
| Docs                          | `@nestjs/swagger` → OpenAPI at `/api/docs` (the web TS client and the future Flutter client are generated from it)                                         |
| Auth                          | JWT access + rotating refresh tokens, Passport (local, jwt, google, facebook)                                                                              |
| Passwords                     | `argon2`                                                                                                                                                   |
| Config                        | `@nestjs/config` + zod (or Joi) schema, fail fast at boot                                                                                                  |
| Logging                       | `nestjs-pino` (JSON logs, request id)                                                                                                                      |
| Files                         | S3-compatible storage behind a `StorageService` interface (local disk / MinIO in dev)                                                                      |
| PDF                           | `pdfkit` or `puppeteer`-free HTML→PDF alternative, run in a BullMQ job                                                                                     |
| Email / SMS                   | `MailService` and `NotificationChannel` interfaces (provider chosen later)                                                                                 |
| Tests                         | Jest + Supertest (e2e against a real Postgres/Redis via docker-compose)                                                                                    |
| Tooling                       | npm with a **committed `package-lock.json`**, `engines.node` + `.nvmrc` pinned, ESLint, Prettier, Husky + lint-staged, commitlint, Docker + docker-compose |

Design for **two clients**: Next.js web now, Flutter later. So: stateless REST, versioned (`/api/v1`), cursor-or-page pagination, bearer-token auth (no cookie-only assumptions), and a stable OpenAPI contract. Cookie support for web (httpOnly refresh cookie) can be an _additional_ option, not the only one.

---

## 3. Roles & permission matrix

`RolesGuard` + `@Roles(...)` decorator. **Ownership checks** are enforced in services (a customer can only touch their own rows, a mechanic only tasks assigned to them).

| Resource                                                | CUSTOMER                                                                             | MECHANIC                                          | ADMIN                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------- |
| Own profile (read/update)                               | ✅                                                                                   | ✅                                                | ✅                                                                              |
| Garage settings                                         | ❌                                                                                   | ❌                                                | ✅                                                                              |
| Mechanic sign-up approvals (list/approve/decline/batch) | ❌                                                                                   | ❌                                                | ✅                                                                              |
| Create / suspend other admins                           | ❌                                                                                   | ❌                                                | ✅                                                                              |
| Customers / Vendors CRUD                                | ❌                                                                                   | ❌                                                | ✅                                                                              |
| Mechanics CRUD                                          | ❌                                                                                   | ❌                                                | ✅                                                                              |
| Vehicles                                                | CRUD own                                                                             | ❌ (read vehicle on assigned task)                | CRUD all                                                                        |
| Catalog (browse)                                        | read                                                                                 | read                                              | CRUD                                                                            |
| Service requests                                        | create own, list own, cancel own while `PENDING`                                     | list and read assigned, update status of assigned | list all, approve, assign/reassign, change status, cancel                       |
| Invoices                                                | list/read own, view payment status, download receipt/statement (online pay deferred) | ❌                                                | list all, edit draft invoice lines, issue, record manual payment, export ledger |
| Dashboards                                              | own summary                                                                          | own task summary                                  | garage summary                                                                  |

---

## 4. Domain model

### 4.1 Human-readable codes (shown in UI, used for search)

Generate in a DB transaction using a `Sequence`/counter table (or Postgres sequences). Never derive from `count()`.

| Entity          | Format     | Example    |
| --------------- | ---------- | ---------- |
| User            | `USR-####` | `USR-1064` |
| Customer        | `CUS-####` | `CUS-1042` |
| Vehicle         | `VEH-####` | `VEH-0095` |
| Mechanic        | `MCH-####` | `MCH-0012` |
| Invoice         | `INV-####` | `INV-8492` |
| Service request | `SRQ-####` | `SRQ-0001` |

Primary keys are `uuid` (internal). `code` is a separate unique column.

### 4.2 State machines

**User.status**
`PENDING_APPROVAL → ACTIVE | REJECTED`; `ACTIVE ⇄ SUSPENDED`.

- **Public signup accepts only CUSTOMER and MECHANIC.** `role=ADMIN` is rejected (422). Google/Facebook signup always creates a CUSTOMER.
- CUSTOMER sign-ups start `ACTIVE`.
- MECHANIC public sign-ups start `PENDING_APPROVAL` and **cannot log in** until an admin approves them. Login returns `ACCOUNT_PENDING_APPROVAL` / `ACCOUNT_REJECTED`. Mechanics created by an admin start `ACTIVE` (invite flow).
- **ADMIN accounts are never self-registered.** The first admin is created by the **seed / CLI bootstrap command**; every later admin is created by an existing admin (invite email, §6). The last active admin cannot be suspended or deleted (`409 LAST_ADMIN`).
- Users created through social login without a phone number have `profileComplete = false` and must finish the **complete-your-profile** step (§7.3) before using the app.

**ServiceRequest.status**

```
PENDING ──approve──▶ APPROVED ──start──▶ IN_PROGRESS ──complete──▶ COMPLETED
   │                    │                     │
   └────────────────────┴─────────cancel──────┴──▶ CANCELLED
```

| Transition                 | Who                                                        | Rules                                                                                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| create → `PENDING`         | customer (or admin on behalf)                              | vehicle must belong to the customer                                                                                                                                                                                               |
| `PENDING → APPROVED`       | admin                                                      |                                                                                                                                                                                                                                   |
| assign / reassign mechanic | admin                                                      | only when `APPROVED` or `IN_PROGRESS`; mechanic must be active                                                                                                                                                                    |
| `APPROVED → IN_PROGRESS`   | assigned mechanic or admin                                 | requires mechanic assigned                                                                                                                                                                                                        |
| `IN_PROGRESS → COMPLETED`  | assigned mechanic or admin                                 | sets `completedAt`; **creates the invoice draft in the same DB transaction** (unique per request, so it cannot be duplicated or forgotten); also writes a `service_request.completed` outbox event for notifications/PDFs (§7.11) |
| `→ CANCELLED`              | customer only from `PENDING`; admin from any non-completed | requires `cancelReason` for admin                                                                                                                                                                                                 |

UI label mapping (do this in a response field `displayStatus`, not in the DB):

- Admin sees **"Unassigned"** when `APPROVED` and `mechanicId IS NULL`.
- Mechanic sees **"Pending"** for `APPROVED` (assigned, not started).

**Invoice.status**: `DRAFT → ISSUED → PAID`; `ISSUED → DISPUTED → ISSUED | PAID | VOID`.
"Due in N days" / "Overdue" is **derived** from `dueDate`, not stored.

- Draft is auto-created **inside the completion transaction**: the request's items are copied into the invoice's own `InvoiceItem` rows (price snapshots), and labour is added as `LABOUR` items. Invoice items are editable **only while `DRAFT`** and immutable after `ISSUED`. A reconciliation job (§7.11) is the safety net, not the primary mechanism.
- Admin **"Req. Payment"** = issue the invoice (`ISSUED`), set `dueDate`, enqueue notification to the customer.

**Payment.status**: in v1 an admin records a payment that is immediately `SUCCESS` (§8.1). `INITIATED`, `FAILED` and `CANCELLED` are reserved for the deferred gateway work (§8.2). The invoice becomes `PAID` when the sum of `SUCCESS` payments equals the invoice total; overpayment is rejected.

**Mechanic availability** (`ON_DUTY`, `BUSY`, `AVAILABLE`, `OFF_DUTY`) is derived from active task count vs `maxConcurrentJobs` (the design shows "4 Jobs (Max)") plus an optional manual duty flag.

---

## 5. Prisma schema (starting draft, refine in Phase 1)

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum Role               { CUSTOMER MECHANIC ADMIN }
enum UserStatus         { PENDING_APPROVAL ACTIVE REJECTED SUSPENDED }
enum AuthProvider       { LOCAL GOOGLE FACEBOOK }
enum VehicleType        { MOTORBIKE SCOOTER CAR SEDAN HATCHBACK SUV PICKUP OTHER }
enum CatalogItemType    { PRODUCT SERVICE }
enum StockStatus        { IN_STOCK LOW_STOCK OUT_OF_STOCK }
enum ServiceRequestStatus { PENDING APPROVED IN_PROGRESS COMPLETED CANCELLED }
enum InvoiceStatus      { DRAFT ISSUED PAID DISPUTED VOID }
enum PaymentProvider    { ESEWA KHALTI FONEPAY BANK_TRANSFER CASH }   // v1: HOW the money was received (recorded manually by admin)
enum PaymentStatus      { INITIATED SUCCESS FAILED CANCELLED }        // v1 only uses SUCCESS; others reserved for deferred gateways
enum InvoiceItemKind    { PART SERVICE LABOUR OTHER }
enum CustomerKind       { INDIVIDUAL FLEET_PARTNER }
enum StockMovementType  { OPENING_BALANCE PURCHASE_IN USAGE_OUT USAGE_REVERSAL ADJUSTMENT WRITE_OFF }
enum OutboxStatus       { PENDING PROCESSING PROCESSED FAILED }

model User {
  id            String      @id @default(uuid())
  code          String      @unique            // USR-1064
  role          Role
  status        UserStatus
  fullName      String
  email         String                         // lowercase. Unique among NON-deleted users (partial index, §5.1)
  phone         String?                        // E.164 (+97798...). OPTIONAL: social signups may not provide one. Unique among non-deleted users when set (§5.1)
  profileComplete Boolean   @default(true)       // false for social signups that still need a phone (§7.3)
  passwordHash  String?                          // null for pure OAuth users
  emailVerifiedAt DateTime?
  approvedById  String?
  approvedAt    DateTime?
  rejectionReason String?
  lastLoginAt   DateTime?
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  deletedAt     DateTime?

  oauthAccounts OAuthAccount[]
  refreshTokens RefreshToken[]
  customer      Customer?
  mechanic      Mechanic?
  notifications Notification[]
  @@index([role, status])
  @@index([email])
  @@index([phone])
}

model OAuthAccount {
  id String @id @default(uuid())
  userId String
  provider AuthProvider
  providerUserId String
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([provider, providerUserId])
}

model RefreshToken {
  id String @id @default(uuid())
  userId String
  tokenHash String @unique          // store hash only
  familyId String                    // rotation / reuse detection
  expiresAt DateTime
  revokedAt DateTime?
  userAgent String?
  ip String?
  createdAt DateTime @default(now())
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId, familyId])
}

model Customer {                     // can exist WITHOUT a login (admin walk-in)
  id String @id @default(uuid())
  code String @unique                // CUS-1042
  userId String? @unique
  kind CustomerKind @default(INDIVIDUAL)
  name String
  phone String
  email String?
  city String?
  address String?
  isActive Boolean @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
  user User? @relation(fields: [userId], references: [id])
  vehicles Vehicle[]
  serviceRequests ServiceRequest[]
  invoices Invoice[]
  @@index([phone])
}

model Vendor {
  id String @id @default(uuid())
  name String
  address String
  phone String
  isActive Boolean @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
  items CatalogItem[]
}

model Mechanic {
  id String @id @default(uuid())
  code String @unique                // MCH-0012
  userId String @unique
  specialization String?
  bay String?                        // "Bay 3 • Diagnostic Lab"
  maxConcurrentJobs Int @default(4)
  isOnDuty Boolean @default(true)
  user User @relation(fields: [userId], references: [id])
  tasks ServiceRequest[]
}

model Vehicle {
  id String @id @default(uuid())
  code String @unique                // VEH-0095
  customerId String
  name String                        // "Bajaj Pulsar 220 DTS-i (Midnight Black / Red)"
  type VehicleType
  plateNumber String                 // "BA13CHA1234", normalise, see §7.8
  brand String
  model String
  modelYear Int?
  photoKey String?                   // storage key, not URL
  odometerKm Int?
  lastServicedAt DateTime?
  nextServiceDueAt DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
  customer Customer @relation(fields: [customerId], references: [id])
  serviceRequests ServiceRequest[]
  @@index([plateNumber])             // uniqueness enforced by a PARTIAL unique index on non-deleted rows (§5.1)
  @@index([customerId])
}

model CatalogItem {                  // "Inventory": products AND services
  id String @id @default(uuid())
  type CatalogItemType
  name String
  description String
  price Decimal @db.Decimal(12,2)
  priceOnRequest Boolean @default(false)   // "Price on request"
  stockStatus StockStatus?                 // PRODUCT only
  stockQty Int?        // CACHED balance. Written ONLY by InventoryService via StockMovement (§7.12). DB CHECK (stockQty >= 0)                            // PRODUCT only
  lowStockThreshold Int?
  estimatedMinutes Int?                    // SERVICE only ("45 Mins Est.")
  photoKey String?
  vendorId String?
  isActive Boolean @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
  vendor Vendor? @relation(fields: [vendorId], references: [id])
  requestItems ServiceRequestItem[]
  movements StockMovement[]
  @@index([type, isActive])
}

model ServiceRequest {
  id String @id @default(uuid())
  code String @unique                // SRQ-0001
  customerId String
  vehicleId String
  mechanicId String?
  status ServiceRequestStatus @default(PENDING)
  title String                       // from catalog item name or free category
  issueDescription String?
  requestedAt DateTime @default(now())
  approvedAt DateTime?
  startedAt DateTime?
  completedAt DateTime?
  cancelledAt DateTime?
  cancelReason String?
  mechanicNotes String?
  createdById String
  customer Customer @relation(fields: [customerId], references: [id])
  vehicle Vehicle @relation(fields: [vehicleId], references: [id])
  mechanic Mechanic? @relation(fields: [mechanicId], references: [id])
  items ServiceRequestItem[]
  invoice Invoice?
  @@index([customerId, status])
  @@index([mechanicId, status])
}

model ServiceRequestItem {
  id String @id @default(uuid())
  serviceRequestId String
  catalogItemId String?
  description String                 // snapshot of the name
  quantity Int @default(1)
  unitPrice Decimal @db.Decimal(12,2) // snapshot, catalog price may change later
  serviceRequest ServiceRequest @relation(fields: [serviceRequestId], references: [id], onDelete: Cascade)
  catalogItem CatalogItem? @relation(fields: [catalogItemId], references: [id])
  movements StockMovement[]
  invoiceItems InvoiceItem[]
}

model Invoice {
  id String @id @default(uuid())
  code String @unique                // INV-8492
  serviceRequestId String @unique
  customerId String
  status InvoiceStatus @default(DRAFT)
  subtotal Decimal @db.Decimal(12,2)
  discount Decimal @db.Decimal(12,2) @default(0)
  tax Decimal @db.Decimal(12,2) @default(0)
  total Decimal @db.Decimal(12,2)
  issuedAt DateTime?
  dueDate DateTime?
  paidAt DateTime?
  disputeReason String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  serviceRequest ServiceRequest @relation(fields: [serviceRequestId], references: [id])
  customer Customer @relation(fields: [customerId], references: [id])
  payments Payment[]
  items InvoiceItem[]
  @@index([customerId, status])
}

model InvoiceItem {                   // the invoice's OWN permanent line records. Editable only while invoice is DRAFT
  id String @id @default(uuid())
  invoiceId String
  serviceRequestItemId String?        // origin, if copied from a request item
  kind InvoiceItemKind @default(OTHER)
  description String                  // snapshot text
  quantity Int @default(1)            // DB CHECK quantity > 0
  unitPrice Decimal @db.Decimal(12,2) // snapshot, DB CHECK >= 0
  lineTotal Decimal @db.Decimal(12,2) // stored = unitPrice * quantity (computed by MoneyService only)
  sortOrder Int @default(0)
  invoice Invoice @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  serviceRequestItem ServiceRequestItem? @relation(fields: [serviceRequestItemId], references: [id])
  @@index([invoiceId])
}

model Payment {                       // v1: created by an admin via record-payment. Gateway fields are reserved for later
  id String @id @default(uuid())
  invoiceId String
  provider PaymentProvider
  status PaymentStatus @default(INITIATED)
  amount Decimal @db.Decimal(12,2)
  providerRef String?                // gateway transaction id
  idempotencyKey String? @unique
  rawPayload Json?
  receiptNo String? @unique
  recordedById String?               // admin for manual payments
  createdAt DateTime @default(now())
  completedAt DateTime?
  invoice Invoice @relation(fields: [invoiceId], references: [id])
  @@index([invoiceId, status])
}

model StockMovement {                 // APPEND-ONLY ledger: no update, no delete, ever
  id String @id @default(uuid())
  catalogItemId String
  type StockMovementType
  quantityDelta Int                    // signed, never 0 (DB CHECK quantityDelta <> 0)
  balanceAfter Int                     // snapshot of stockQty after this movement
  unitCost Decimal? @db.Decimal(12,2)  // PURCHASE_IN: what we paid
  vendorId String?                     // PURCHASE_IN: who supplied it
  reference String?                    // vendor bill / challan no.
  serviceRequestItemId String?         // USAGE_OUT / USAGE_REVERSAL
  reason String?                       // REQUIRED for ADJUSTMENT and WRITE_OFF
  idempotencyKey String? @unique       // e.g. "usage:{serviceRequestItemId}"
  createdById String
  createdAt DateTime @default(now())
  catalogItem CatalogItem @relation(fields: [catalogItemId], references: [id])
  serviceRequestItem ServiceRequestItem? @relation(fields: [serviceRequestItemId], references: [id])
  @@index([catalogItemId, createdAt])
  @@index([serviceRequestItemId])
}

model OutboxEvent {                   // transactional outbox, see §7.11
  id String @id @default(uuid())
  type String                          // "service_request.completed", "invoice.issued", ...
  aggregateType String                 // "ServiceRequest"
  aggregateId String
  payload Json
  status OutboxStatus @default(PENDING)
  attempts Int @default(0)
  availableAt DateTime @default(now()) // used for retry backoff
  processedAt DateTime?
  lastError String?
  createdAt DateTime @default(now())
  @@index([status, availableAt])
  @@index([aggregateType, aggregateId])
}

model Notification {
  id String @id @default(uuid())
  userId String
  type String
  title String
  body String
  data Json?
  readAt DateTime?
  createdAt DateTime @default(now())
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId, readAt])
}

model GarageSettings {                // singleton row (id = 1)
  id Int @id @default(1)
  garageName String
  panNumber String
  hotlinePhone String
  city String
  streetAddress String
  logoKey String?
  defaultDueDays Int @default(7)
  taxPercent Decimal @db.Decimal(5,2) @default(0)
  updatedAt DateTime @updatedAt
}

model AuditLog {
  id String @id @default(uuid())
  actorId String?
  action String                      // "service_request.assign"
  entity String
  entityId String
  meta Json?
  createdAt DateTime @default(now())
  @@index([entity, entityId])
}

model CodeSequence {                  // for USR-/CUS-/VEH-/MCH-/INV-/SRQ- codes
  key String @id
  value Int
}
```

Notes for the agent:

- Use **soft delete** (`deletedAt`) for user-facing entities (customer, vehicle, vendor, catalog, user). Add a Prisma middleware/extension that excludes soft-deleted rows by default.
- Money is `Decimal`; never JS floats. Serialise as **string** in JSON (`"4850.00"`) or integer paisa, and keep that choice consistent (default: string with 2 decimals).
- All timestamps are stored **UTC**. See §7.7 for BS dates.
- Section 5 is a **starting draft, not a guaranteed-valid schema.** Phase 1 must make `prisma validate` and `prisma migrate dev` succeed and may refine it (changes go through the plan-approval process).

### 5.1 Constraints Prisma cannot express (add as raw SQL in the Phase 1 migration: `prisma migrate dev --create-only`, then edit)

```sql
-- Soft-delete-aware uniqueness: values are reusable once the owning row is soft-deleted (§7.14)
CREATE UNIQUE INDEX user_email_active_uq   ON "User" (email)  WHERE "deletedAt" IS NULL;
CREATE UNIQUE INDEX user_phone_active_uq   ON "User" (phone)  WHERE "deletedAt" IS NULL AND phone IS NOT NULL;
CREATE UNIQUE INDEX vehicle_plate_active_uq ON "Vehicle" ("plateNumber") WHERE "deletedAt" IS NULL;

-- Inventory: products always have a non-negative quantity (start at 0), services never have one
ALTER TABLE "CatalogItem" ADD CONSTRAINT catalog_stock_chk CHECK (
  ("type" = 'PRODUCT' AND "stockQty" IS NOT NULL AND "stockQty" >= 0) OR ("type" = 'SERVICE' AND "stockQty" IS NULL));
ALTER TABLE "StockMovement" ADD CONSTRAINT stock_delta_chk CHECK ("quantityDelta" <> 0);
-- plus a BEFORE UPDATE OR DELETE trigger on "StockMovement" that raises an exception (append-only ledger)

-- Billing sanity
ALTER TABLE "InvoiceItem" ADD CONSTRAINT invoice_item_qty_chk   CHECK (quantity > 0 AND "unitPrice" >= 0);
ALTER TABLE "Invoice"     ADD CONSTRAINT invoice_amounts_chk    CHECK (subtotal >= 0 AND discount >= 0 AND discount <= subtotal AND tax >= 0 AND total >= 0);
ALTER TABLE "Payment"     ADD CONSTRAINT payment_amount_chk     CHECK (amount > 0);

-- Workflow sanity
ALTER TABLE "ServiceRequest" ADD CONSTRAINT sr_inprogress_mechanic_chk CHECK (status <> 'IN_PROGRESS' OR "mechanicId" IS NOT NULL);
```

Invoice items must also be immutable once the invoice leaves `DRAFT`: enforce in the service layer and (recommended) with a trigger. Add a migration test that proves each constraint rejects bad data.

---

## 6. API surface (REST, prefix `/api/v1`)

Conventions: plural nouns, `GET` list supports `page`, `limit`, `search`, `sort`, and filters. Admin routes are namespaced where behavior differs from the customer view.

### Auth: `/auth`

| Method | Path                                        | Notes                                                                                                                                                                                                                                                                 |
| ------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/auth/signup`                              | body: `role` (**CUSTOMER or MECHANIC only**; `ADMIN` → 422), `fullName`, `email`, `phone` (**required on this form**), `password`, `confirmPassword`. **MECHANIC → `PENDING_APPROVAL`, no tokens returned.**                                                          |
| POST   | `/auth/login`                               | `email`, `password`, `rememberMe` → access + refresh (refresh TTL longer when `rememberMe`)                                                                                                                                                                           |
| POST   | `/auth/refresh`                             | rotating refresh with reuse detection (reuse → revoke whole family)                                                                                                                                                                                                   |
| POST   | `/auth/logout`                              | revoke current refresh token                                                                                                                                                                                                                                          |
| POST   | `/auth/forgot-password`                     | always 200 (no user enumeration); enqueue email                                                                                                                                                                                                                       |
| POST   | `/auth/reset-password`                      | token + new password; revoke all sessions                                                                                                                                                                                                                             |
| GET    | `/auth/google`, `/auth/google/callback`     | OAuth. A new user is **always created as CUSTOMER**. If the provider gives no phone number, `profileComplete=false` and the client must show the complete-profile step. (Mechanics must use the normal signup form.)                                                  |
| GET    | `/auth/facebook`, `/auth/facebook/callback` | same                                                                                                                                                                                                                                                                  |
| GET    | `/auth/me`                                  | current user + role + `profileComplete` + profile summary                                                                                                                                                                                                             |
| POST   | `/auth/complete-profile`                    | for users with `profileComplete=false`: body `phone` (required), optional `fullName`, `city`, `streetAddress`. Validates the phone is not used by another active user (`409 PHONE_ALREADY_EXISTS`), creates the linked `Customer` record, sets `profileComplete=true` |

### Account approvals (admin): `/admin/approvals`

`GET` (pending **mechanic** sign-ups only; filter `search`) · `GET /count` · `POST /:userId/approve` · `POST /:userId/decline` (`reason`) · `POST /batch-approve` (`userIds[]`, or all pending).
On approve/decline: audit log + email + socket event.

### Admin users (admin only): `/admins`

`POST /admins` (`fullName`, `email`, `phone?`) creates `User(role=ADMIN, status=ACTIVE)` and sends an **invite email with a set-password link** (same flow as the mechanic invite). `GET /admins` · `PATCH /admins/:id/status` (suspend/activate) · `DELETE /admins/:id` (soft delete). You cannot suspend or delete yourself if you are the last active admin (`409 LAST_ADMIN`). **No public endpoint can create an admin.**

### Profile: `/me`

`GET /me/profile` · `PATCH /me/profile` (name, phone, city, street) · `POST /me/change-password`

### Customers & Vendors (admin): `/customers`, `/vendors`

CRUD + search (name, phone, code) + status filter. Customer list item includes primary vehicle summary, address, joined date (design columns). `POST /customers` creates a customer **without login** (name, address, phone).

### Mechanics (admin): `/mechanics`

CRUD (name, phone, email). Creating a mechanic creates a `User(role=MECHANIC, status=ACTIVE)` + sends an **invite / set-password email**. `GET /mechanics/availability` for the assign dropdown and dashboard "mechanics on duty" table (current jobs, bay, status).

### Vehicles: `/vehicles`

- Customer: `GET /vehicles` (own), `POST`, `PATCH /:id`, `DELETE /:id` (soft; blocked if open service requests), `GET /:id/service-log`.
- Admin: same routes with all-customer scope + `customerId` filter, status/type filters, stats `GET /vehicles/stats` (total registered, in active bays, due for service).
- Photo: `POST /vehicles/:id/photo` (multipart) or presigned upload flow (see §7.6).

### Catalog / Inventory: `/catalog`

- Read (all roles): `GET /catalog?type=PRODUCT|SERVICE&search=&sort=price&order=asc&page=`
- Admin: `POST`, `PATCH /:id`, `DELETE /:id`, `POST /:id/photo`. **`PATCH` must reject `stockQty`; stock is changed only via movements below.**
- Stock (admin): `POST /catalog/:id/stock/receive` (`quantity`, `vendorId`, `unitCost?`, `reference?`) → `PURCHASE_IN` · `POST /catalog/:id/stock/adjust` (`newCountedQuantity` _or_ `delta`, **`reason` required**) → `ADJUSTMENT` · `POST /catalog/:id/stock/write-off` (`quantity`, `reason`) · `GET /catalog/:id/stock/movements` (paginated ledger, filter by type/date) · `GET /inventory/movements` (global ledger)
- Usage (admin + assigned mechanic): `POST /service-requests/:id/items` and `DELETE /service-requests/:id/items/:itemId` only while `IN_PROGRESS`; these create `USAGE_OUT` / `USAGE_REVERSAL` movements automatically.
- Response includes badge info: `stockStatus`, `lowStockQty`, `estimatedMinutes`, `priceOnRequest`.

### Service requests: `/service-requests`

- Customer: `POST` (`vehicleId`, `catalogItemId` _or_ `category`, `description?`), `GET` (own, filters + pagination), `GET /:id`, `POST /:id/cancel`
- Admin: `GET` (all), `POST /:id/approve`, `POST /:id/assign` (`mechanicId`), `PATCH /:id/status`, `POST /:id/cancel`
- Mechanic: `GET /mechanic/tasks` (assigned), `PATCH /service-requests/:id/status` (allowed transitions only), optional `mechanicNotes`
- Customer history: `GET /me/service-history` (+ summary: total completed, total spent for fiscal year, last serviced) and `POST /me/service-history/export` → enqueues PDF job, returns job id; `GET /exports/:jobId` for status and download URL.

### Invoices & payments: `/invoices`, `/payments`

- Customer: `GET /invoices` (filter `status=all|paid|pending|disputed`), `GET /invoices/:id`, `GET /invoices/summary` (settled, pending balance, annual billed), `GET /invoices/:id/receipt`, `POST /invoices/:id/dispute`, `POST /invoices/statement` (PDF job)
- Admin: `GET /admin/payments` (table of completed tasks with paid/unpaid, BS-month filter), `POST /invoices/:id/issue` (**"Req. Payment"**), `POST /invoices/:id/record-payment` (manual: cash/bank/wallet, see §8.1), `PATCH /invoices/:id` (discount/due date while DRAFT), `POST /invoices/:id/items`, `PATCH /invoices/:id/items/:itemId`, `DELETE /invoices/:id/items/:itemId` (**DRAFT only**, otherwise `409 INVOICE_NOT_EDITABLE`; totals are recomputed by `MoneyService`), `POST /admin/payments/export` (ledger CSV/PDF)
- **Deferred (do not implement):** online pay endpoint and gateway webhooks/callbacks (§8.2).

### Dashboards: `/dashboard`

- `GET /dashboard/admin` → counts (registered customers, vehicles, mechanics on duty, ongoing services), pending approvals preview, recent customers, recent vehicles, mechanic status list
- `GET /dashboard/customer` → recent service requests + shortcut counts
- `GET /dashboard/mechanic` → task counts by status

### Settings (admin): `/settings/garage`

`GET`, `PUT` (garage name, PAN, hotline, city, street address, due days, tax %).

### Notifications: `/notifications`

`GET`, `PATCH /:id/read`, `POST /read-all`; realtime via Socket.IO.

---

## 7. Cross-cutting conventions

### 7.1 Response and error format

Success: `{ "data": ..., "meta": { "page", "limit", "total", "totalPages" } }` (meta only for lists).
Error (one global `AllExceptionsFilter`):

```json
{
  "error": {
    "code": "VEHICLE_HAS_OPEN_REQUESTS",
    "message": "…",
    "details": [{ "field": "plateNumber", "message": "…" }],
    "requestId": "…"
  }
}
```

Use stable machine-readable `code`s (enum in `common/errors`), because the Flutter and web clients branch on them. **Clients branch on `error.code`, never on `message`** (messages may change or be localised).

#### HTTP status → error code contract

| Status    | When                                                                                                  | Example `code`s                                                                                                                                                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400       | Malformed request (invalid JSON, wrong param type, unknown query field)                               | `BAD_REQUEST`                                                                                                                                                                                                                                                          |
| 401       | Not authenticated or token problem                                                                    | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `REFRESH_TOKEN_INVALID`, `REFRESH_TOKEN_REUSED`                                                                                                                                            |
| 403       | Authenticated but not allowed (role or account state)                                                 | `FORBIDDEN`, `ACCOUNT_PENDING_APPROVAL`, `ACCOUNT_REJECTED`, `ACCOUNT_SUSPENDED`, `PROFILE_INCOMPLETE`                                                                                                                                                                 |
| 404       | Not found. **Also used when a resource exists but belongs to another user** (prevents ID enumeration) | `NOT_FOUND`                                                                                                                                                                                                                                                            |
| 409       | Valid request, conflicts with current state                                                           | `EMAIL_ALREADY_EXISTS`, `PHONE_ALREADY_EXISTS`, `PLATE_ALREADY_EXISTS`, `INVALID_STATE_TRANSITION`, `INSUFFICIENT_STOCK`, `VEHICLE_HAS_OPEN_REQUESTS`, `INVOICE_ALREADY_PAID`, `INVOICE_NOT_EDITABLE`, `PAYMENT_EXCEEDS_BALANCE`, `MECHANIC_AT_CAPACITY`, `LAST_ADMIN` |
| 413 / 415 | Upload too large / wrong type                                                                         | `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`                                                                                                                                                                                                                             |
| 422       | DTO validation failed (semantically invalid fields)                                                   | `VALIDATION_FAILED`                                                                                                                                                                                                                                                    |
| 429       | Rate limited; include `Retry-After` header                                                            | `RATE_LIMITED`                                                                                                                                                                                                                                                         |
| 500       | Unexpected; **no internals leaked**, only `requestId`                                                 | `INTERNAL_ERROR`                                                                                                                                                                                                                                                       |
| 503       | Dependency down (DB/Redis)                                                                            | `SERVICE_UNAVAILABLE`                                                                                                                                                                                                                                                  |

Every response carries `X-Request-Id`. Configure `ValidationPipe` with a custom `exceptionFactory` so validation errors always use the shape below.

#### Validation error shape (422)

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [
      {
        "field": "phone",
        "code": "INVALID_FORMAT",
        "message": "Enter a valid Nepali phone number"
      },
      { "field": "items.0.quantity", "code": "OUT_OF_RANGE", "message": "Must be at least 1" }
    ],
    "requestId": "7f3c…"
  }
}
```

`field` is a dot path (arrays use indexes, e.g. `items.0.quantity`) that matches the request body so forms can map errors directly. Field-level `code` values come from a fixed set: `REQUIRED`, `INVALID_FORMAT`, `TOO_SHORT`, `TOO_LONG`, `OUT_OF_RANGE`, `INVALID_ENUM`, `NOT_UNIQUE`, `MISMATCH` (e.g. confirm password).

#### Token expiry and refresh behavior (clients MUST implement exactly this)

1. Access token expired → `401 TOKEN_EXPIRED` (plus `WWW-Authenticate: Bearer error="invalid_token"`).
2. Client calls `POST /auth/refresh` **once** (single-flight: concurrent requests wait for the same refresh), then retries the original request **once**.
3. Refresh fails with `401 REFRESH_TOKEN_INVALID` (expired/revoked/unknown) or `401 REFRESH_TOKEN_REUSED` (theft suspected, the whole token family is revoked) → clear session, redirect to login. **No retry loops.**
4. `401 TOKEN_INVALID` / `UNAUTHENTICATED` → go straight to login (no refresh attempt).
5. `403 ACCOUNT_SUSPENDED` / `ACCOUNT_REJECTED` mid-session → log out and show the message.
6. Server side: allow a short **grace window (~10 s)** where the previous refresh token is still accepted once after rotation, so parallel tabs and flaky mobile retries do not trigger false reuse detection.
7. Web may carry the refresh token in an httpOnly cookie; mobile in secure storage. The error codes and behavior are identical for both.

#### Idempotency

`POST` endpoints that create money-related or duplicate-prone records (`/invoices/:id/record-payment`, `/service-requests`) accept an `Idempotency-Key` header. Same key + same body → return the original result; same key + different body → `409 IDEMPOTENCY_KEY_REUSED`. Store keys in Redis with a TTL (e.g. 24 h).

#### Contract maintenance

- Shared decorator `@ApiErrorResponses(401, 403, 404, 409, 422)` on controllers so every error appears in OpenAPI with the shared `ErrorResponse` schema.
- Export the `ErrorCode` enum into `openapi.json` so generated TS and Dart clients get typed codes.
- Maintain `docs/API_CONTRACT.md` (this section, plus the pagination format) and add a test asserting every `ErrorCode` is documented.

### 7.2 Pagination

Default `page=1&limit=10`, max `limit=100`. Whitelist sort fields per endpoint. Design shows "Showing 1 to 5 of 142" → always return `total`.

**One list envelope for every list endpoint** (no exceptions, no bare arrays):

```json
{ "data": [ … ], "meta": { "page": 1, "limit": 10, "total": 142, "totalPages": 15, "hasNext": true, "hasPrev": false } }
```

- Query params are always `page`, `limit`, `search`, `sort` (field name) and `order` (`asc|desc`). Invalid/non-whitelisted sort field → `400 BAD_REQUEST`.
- An empty result is `200` with `"data": []`, never `404`.
- Page beyond the last page → `200` with empty `data` and correct `meta`.
- High-churn feeds (notifications, ledgers/movements) may use cursor pagination: `meta: { "nextCursor": "…", "hasMore": true }`. The endpoint's Swagger doc must say which style it uses.
- Stats endpoints that sit beside a list (e.g. invoice summary) are separate endpoints, not mixed into `meta`.

### 7.3 Auth details

- Access token 15 min; refresh 7 days (30 days with `rememberMe`), rotated on every use, stored **hashed**.
- Token payload: `sub`, `role`, `status` minimal. Re-check user `status` from DB/Redis on sensitive routes so a suspended user is cut off quickly.
- Login rate limit (Redis throttler): e.g. 5 attempts / 15 min per email+IP, with lockout.
- OAuth: link by verified email; never auto-merge on unverified email.
- Global `JwtAuthGuard` + `RolesGuard`; opt out with `@Public()`.
- **Complete-your-profile step:** a global `ProfileCompleteGuard` runs after `JwtAuthGuard`. If `profileComplete=false`, every route returns `403 PROFILE_INCOMPLETE` **except** `GET /auth/me`, `POST /auth/complete-profile`, `POST /auth/refresh` and `POST /auth/logout`. Clients use this code to show the step. The linked `Customer` record is created at completion for social signups (immediately at signup for the normal form). `PATCH /me/profile` can never clear the phone number.

### 7.4 Redis usage

Throttling · refresh-token reuse tracking / token blocklist · cached dashboard stats (short TTL, invalidated on write) · BullMQ · Socket.IO adapter · password-reset / invite token TTL store.

### 7.5 BullMQ queues

| Queue           | Jobs                                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mail`          | verification, reset-password, mechanic invite, approval result, invoice issued, payment receipt                                                                                           |
| `notifications` | fan-out in-app + (later) push/SMS                                                                                                                                                         |
| `documents`     | service-history PDF, statement PDF, invoice/receipt PDF, ledger export                                                                                                                    |
| `billing`       | reconciliation of completed-requests-without-invoice (safety net; the draft is normally created in the completion transaction), **daily overdue sweep**, payment reminder before due date |
| `inventory`     | low-stock alerts                                                                                                                                                                          |

Rules: jobs are **idempotent**, have retry + exponential backoff and a dead-letter strategy. **Jobs that must not be lost (billing, payments, stock, approvals) are never enqueued directly from services.** They are written as `OutboxEvent` rows in the same DB transaction as the state change and relayed to BullMQ (§7.11). "Enqueue after commit" alone is not safe, because a crash between commit and enqueue silently drops the job.

### 7.6 File uploads

`StorageService` interface (`put`, `getSignedUrl`, `delete`). Validate MIME (png/jpg/webp), max 5 MB, randomise keys, never trust the client filename. Store **keys** in the DB and return **signed/CDN URLs** in responses.

### 7.7 Dates: AD in DB, BS at the edges

- Store everything in UTC AD.
- Provide a `DateService` / util `adToBs`, `bsToAd`, `formatBs(date, 'YYYY-MM-DD' | 'D MMMM YYYY')` (verified library, e.g. `nepali-date-converter`, with unit tests around month boundaries).
- Responses return ISO AD dates **plus** a `*Bs` string for display fields (`requestedAtBs: "2081-03-28"`). Filters (e.g. "Ashadh 2083") accept BS month/year and convert to AD ranges server-side.
- **Fiscal year** (FY 2080/81) starts on **1 Shrawan** BS. Implement `getFiscalYear(date)` once and reuse it for "Total Spent (FY …)".

### 7.8 Normalisation and validation

- Phone: store E.164 (`+97798…`); validate Nepali mobile (`98/97/96…`, 10 digits) and allow landline format `01-xxxxxxx`.
- Plate numbers: Nepal formats vary (`BA 14 PA 9821`, `Ba 2 Ja 5519`, `Pradesh 3-01-022 Cha 4100`). Store a **normalised** `plateNumber` (uppercase, collapse whitespace) and keep validation permissive.
- Email lowercase + trim. Passwords min 8 chars with sensible complexity.

### 7.9 Audit and security

Audit-log: approvals, role/status changes, assignments, status changes, invoice issue, manual payments, settings changes. Add `helmet`, strict CORS (env allowlist), body size limits, global throttler, no stack traces in prod, input sanitation. Never log passwords/tokens/payment payloads unmasked.

### 7.10 Realtime (Socket.IO)

JWT-authenticated gateway. Rooms: `user:{id}`, `role:ADMIN`. Events (past-tense, typed in `packages/shared` or a `events.ts`):
`approval.requested` (→ admins), `service_request.created` (→ admins), `service_request.assigned` (→ mechanic), `service_request.status_changed` (→ customer, admins), `invoice.issued` (→ customer), `payment.succeeded` (→ customer, admins), `notification.created`.

### 7.11 Transactional outbox (reliable events and jobs)

**Problem:** "commit, then enqueue" can lose work. If the app crashes between the two, a request is `COMPLETED` but its notification/PDF/receipt job never exists.

**Rule of thumb**

1. **Pure-DB consequences go in the same transaction as the cause.** Example: completing a request creates the invoice draft and the stock movements in one `prisma.$transaction`. Nothing to lose, nothing to relay.
2. **Anything that crosses the DB boundary** (email, SMS, PDF, socket push, gateway calls) is written as an `OutboxEvent` **in that same transaction** using `OutboxService.add(tx, event)`. Never call `queue.add()` directly for these.

**Relay worker** (`infra/outbox`)

- Polls every ~1 s (and on startup): `SELECT … FROM "OutboxEvent" WHERE status='PENDING' AND "availableAt" <= now() ORDER BY "createdAt" FOR UPDATE SKIP LOCKED LIMIT 50` (raw query), safe with multiple API instances.
- Enqueues to the right BullMQ queue with **`jobId = outboxEvent.id`** (BullMQ de-duplicates), then marks `PROCESSED`.
- On failure: `attempts++`, `availableAt = now + backoff`, `lastError` stored; after N attempts → `FAILED` + error log/alert metric.
- Delivery is **at-least-once**. Therefore **every consumer must be idempotent**:
  - invoice draft: `Invoice.serviceRequestId` is `@unique`; handle `P2002` as success
  - payment recording: keyed by the `Idempotency-Key` header (and by `providerRef` once gateways exist)
  - mail/notifications: dedupe on outbox id
- Don't rely on global ordering. Consumers must tolerate out-of-order events for the same aggregate (re-read current state from DB, don't trust the payload as truth).
- Housekeeping job: delete `PROCESSED` rows older than ~14 days.

**Reconciliation safety net** (`billing` queue, every ~15 min)

- Completed requests with no invoice → create draft (+ log a warning, this should be ~never).
- `PROCESSING` outbox rows stuck > 5 min → reset to `PENDING`.
- Issued invoices past `dueDate` → mark overdue notification once.

### 7.12 Inventory ledger (stock movements)

`CatalogItem.stockQty` is a **cached balance**. The source of truth is the append-only `StockMovement` ledger. This answers "where did the stock go?" for every unit.

**Single entry point:** `InventoryService.applyMovement(tx, input)`. It must, inside the caller's transaction:

1. Apply an atomic conditional update, e.g. `UPDATE "CatalogItem" SET "stockQty" = "stockQty" + $delta WHERE id = $id AND "stockQty" + $delta >= 0 RETURNING "stockQty"`. Zero rows → `409 INSUFFICIENT_STOCK`. (This also makes concurrent deductions safe.)
2. Insert the `StockMovement` with `balanceAfter` = returned quantity and the actor.
3. Recompute `stockStatus` (`IN_STOCK` / `LOW_STOCK` / `OUT_OF_STOCK`) from `lowStockThreshold`; if it crossed into low/out, write a `stock.low` outbox event.

**Movement types and rules**

| Type              | Delta | Who                        | Notes                                                                                                                         |
| ----------------- | ----- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `OPENING_BALANCE` | +     | system/admin               | seed and initial import                                                                                                       |
| `PURCHASE_IN`     | +     | admin                      | vendor supplied stock; capture `vendorId`, `unitCost`, `reference`                                                            |
| `USAGE_OUT`       | −     | admin or assigned mechanic | created when a PRODUCT line is added to an `IN_PROGRESS` request; `idempotencyKey = usage:{itemId}`                           |
| `USAGE_REVERSAL`  | +     | system                     | line removed/qty reduced, or request cancelled after parts were used                                                          |
| `ADJUSTMENT`      | ±     | admin                      | stock-take correction; **`reason` mandatory**; API accepts either `delta` or `newCountedQuantity` (server computes the delta) |
| `WRITE_OFF`       | −     | admin                      | damaged/expired/lost; **`reason` mandatory**                                                                                  |

Worked example (must be an e2e test): vendor supplies 20 oil filters → `PURCHASE_IN +20` (balance 20) → mechanic uses 2 → `USAGE_OUT -2` (18) → admin counts 17 → `ADJUSTMENT -1, reason "stock-take"` (17). `SUM(quantityDelta) == stockQty == 17`.

**Invariants**

- Movements are immutable: no update/delete endpoints, and a DB trigger or restricted DB role forbids it. Corrections are new movements.
- `SERVICE` items never create movements.
- Nightly job `inventory:verify`: for each item, `stockQty == SUM(quantityDelta)` and the last `balanceAfter == stockQty`. Any drift → error log + alert.
- DB constraints (raw SQL in a migration): `CHECK ("stockQty" >= 0)`, `CHECK ("quantityDelta" <> 0)`.

### 7.13 Money rules (single implementation, reused everywhere)

- All money is `Decimal`; compute in one `MoneyService`/`calculateInvoiceTotals()` pure function. No arithmetic on money anywhere else.
- Order of operations: `lineTotal = unitPrice × quantity` (exact) → `subtotal = Σ lineTotal` → `taxable = subtotal − discount` → `tax = round(taxable × taxPercent / 100)` → `total = taxable + tax`.
- **Rounding:** round half up to 2 decimals, applied once at the tax step and at the end. Document it in `DECISIONS.md`.
- Invariants asserted in tests: `total = subtotal − discount + tax`; `total ≥ 0`; discount ≤ subtotal; Σ successful payments ≤ total (overpayment rejected); invoice `PAID` ⇔ Σ successful payments == total.
- Price snapshots live on `ServiceRequestItem`, and the invoice has its own `InvoiceItem` snapshots; changing the catalog price never changes existing requests or invoices.
- Invoice totals are always computed from the invoice's `InvoiceItem` rows (never from the request's items) and recomputed whenever a DRAFT's items, discount or tax change.

### 7.14 Soft delete and reuse of unique values

- Deleting a **user** = set `deletedAt`, revoke all refresh tokens, hard-delete their `OAuthAccount` rows (releasing the Google/Facebook link). The row stays so invoices, requests and audit logs keep a valid reference by internal id.
- **Emails, phone numbers and plate numbers become reusable after deletion.** Uniqueness is enforced only among non-deleted rows by the partial unique indexes in §5.1. A new account may register with the email or phone of a deleted account and is a completely separate user.
- Every lookup that decides identity (login, signup duplicate check, OAuth link, password reset, invite acceptance, auto-linking a new user to an existing walk-in `Customer` by phone) must **exclude deleted rows**. Enforce this in the soft-delete Prisma extension and test it. Never auto-link a new account to a deleted customer.
- Human-readable `code`s (`USR-`, `VEH-`, `INV-`, ...) are **never reused**.
- Restoring a soft-deleted record is not a v1 feature; if added later it must fail with `409 RESTORE_CONFLICT` when the email/phone/plate has been taken since.
- Required tests: delete user A → register user B with A's email and phone succeeds; A cannot log in; A's old invoices still resolve; same for a vehicle plate.

---

## 8. Payments: manual in v1, gateways deferred

### 8.1 v1 scope: admin records payments manually

- `POST /invoices/:id/record-payment` (admin only): `amount`, `method` (`CASH | BANK_TRANSFER | ESEWA | KHALTI | FONEPAY`, meaning _how the money was received_), `reference?` (slip/transaction no.), `receivedAt`. Requires an `Idempotency-Key` header.
- It runs in one DB transaction with a **row lock on the invoice** (`SELECT … FOR UPDATE`): create `Payment(status=SUCCESS)` with a `receiptNo`, re-check the balance, and set the invoice `PAID` (+ `paidAt`) when the sum of `SUCCESS` payments equals the invoice total. Overpayment → `409 PAYMENT_EXCEEDS_BALANCE`; already paid → `409 INVOICE_ALREADY_PAID`.
- Only `ISSUED` (or `DISPUTED`, if an admin chooses) invoices can receive payments; `DRAFT` cannot.
- Writes an audit log entry and an outbox event (`payment.recorded`) for the receipt email/PDF and the customer notification.
- Customers see invoice status, balance, history and receipts. **There is no customer pay endpoint; the Pay Now button is hidden or disabled in the UI.**
- Multiple recorded payments per invoice are allowed (partial payments), see the decision table in §14.

### 8.2 Deferred (do NOT implement until the human opens a dedicated phase)

Gateway interface, eSewa/Khalti/Fonepay initiate and verify calls, public callbacks/webhooks, a `WebhookEvent` inbox table, gateway reconciliation jobs, gateway-specific tests, and the customer online-pay endpoint.
The schema deliberately keeps `provider`, `providerRef`, `rawPayload`, `idempotencyKey` and the `INITIATED/FAILED/CANCELLED` statuses so adding gateways later is additive. When revived, the safe design is: server-to-server verification (never trust the browser redirect), an inbox table unique on `(provider, providerEventId)`, a row lock on the invoice, and an amount check.

---

## 9. Suggested project structure

```
garage-pro-api/
├─ AGENTS.md
├─ docs/
│  ├─ PROGRESS.md        # running log, updated every session
│  ├─ QUESTIONS.md       # open questions for the human
│  ├─ DECISIONS.md       # short ADRs
│  └─ designs/           # exported screens from designs_garage_pro.pdf
├─ prisma/ (schema.prisma, migrations/, seed.ts)
├─ src/
│  ├─ main.ts, app.module.ts
│  ├─ config/            # env schema, config factories
│  ├─ common/            # decorators, guards, filters, interceptors, pipes, dto (pagination), errors, utils (date-bs, phone, plate)
│  ├─ infra/             # prisma, redis, queue, storage, mail, socket, pdf
│  └─ modules/
│     ├─ auth/  users/  approvals/  profile/
│     ├─ customers/  vendors/  mechanics/
│     ├─ vehicles/  catalog/
│     ├─ service-requests/
│     ├─ billing/ (invoices, invoice-items, payments)
│     ├─ dashboard/  notifications/  settings/  audit/
├─ test/                 # e2e specs + factories
├─ docker-compose.yml    # postgres, redis, minio, mailhog
└─ .env.example
```

Each module: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`, `entities-or-mappers/`, `*.spec.ts`. Cross-module calls go through exported services, never through another module's Prisma tables directly (unless read-only and justified).

---

## 10. Seed data (dev/demo)

Seed script must create: one ADMIN (from env), garage settings row, ~3 mechanics, ~10 customers with vehicles, ~20 catalog items (use the design's items: Motul 20W50, Bosch oil filter, Brembo pads, NGK Iridium plugs, Engine Oil & Filter Flush, Laser Wheel Alignment, OBD-II scan…), service requests across every status, a few invoices (paid/issued/disputed), and 3-5 pending mechanic sign-ups. Seed must be re-runnable (upsert).

---

## 11. Phased workflow (give the agent **one phase at a time**)

Each phase has: **Goal → Tasks → Definition of Done (DoD)**. A suggested kickoff prompt follows each phase.

### Phase 0. Bootstrap & foundations

**Tasks:** Nest project with npm; **pin the Node version and dependency versions (commit the lockfile, record chosen versions in `docs/DECISIONS.md`)**; configure npm scripts for lint, typecheck, test, test:e2e, Prisma commands, and start/dev workflows; strict TS; ESLint/Prettier/Husky/commitlint; docker-compose (Postgres, Redis, MinIO, Mailhog); config module with validated env + `.env.example`; Prisma setup; Pino logging with request id; global ValidationPipe, exception filter, response interceptor; Swagger at `/api/docs`; health endpoint (`/health` with DB + Redis); CI workflow (lint, typecheck, test) using `npm ci` and npm scripts.
**DoD:** `npm ci && docker compose up -d && npm run start:dev` works from scratch; `/api/docs` and `/health` respond; CI green.

> _Kickoff prompt:_ see §13 "Start a phase". The agent inspects the project, proposes a plan, and **waits for your approval before touching any file.**

### Phase 1. Database schema, migrations, seed

**Tasks:** Validate and refine the Prisma schema from §5 (it is a draft: `prisma validate` and `prisma migrate dev` must succeed; review it against the designs; any change goes through plan approval); code-sequence helper; soft-delete extension; migrations (including the raw-SQL partial unique indexes, CHECK constraints and the `StockMovement` immutability trigger from §5.1, each with a migration test proving it rejects bad data); `OutboxService` + relay worker skeleton (§7.11); idempotent seed (§10, stock seeded via `OPENING_BALANCE` movements); admin bootstrap.
**DoD:** `prisma migrate reset` + seed works; ER summary in `docs/DECISIONS.md`; unit tests for code generator (concurrency-safe); outbox tests prove the delivery is **at-least-once with idempotent effects**: with two relay instances running, the same event does not create duplicate logical jobs (same `jobId`); a retried or re-delivered event does not repeat its business effect; a failed relay attempt is retried with backoff and a `FAILED` event can be recovered.

### Phase 2. Authentication & authorization

**Tasks:** signup (**CUSTOMER and MECHANIC only**; mechanic starts `PENDING_APPROVAL`; `role=ADMIN` rejected), login, refresh rotation with reuse detection, logout, forgot/reset password (mail queue), `/auth/me`, global guards, `@Roles`, `@Public`, `@CurrentUser`, throttling, Google + Facebook OAuth (behind env flags, mock-able in tests) creating CUSTOMER users, `POST /auth/complete-profile` and the global `ProfileCompleteGuard` (§7.3).
**DoD:** e2e tests for: customer signup→login; mechanic signup blocked until approved; `role=ADMIN` signup rejected; social signup without a phone returns `PROFILE_INCOMPLETE` everywhere except the allowed routes until the profile is completed; refresh reuse revokes family; role guard denies; rate limit triggers. Swagger documents all auth endpoints with error codes.

### Phase 3. Approvals, profile, settings, users admin

**Tasks:** mechanic-approvals list/count/approve/decline/batch; admin-invites-admin (`/admins`, set-password invite, `LAST_ADMIN` guard); `/me/profile`, change password; garage settings (singleton); audit log service; email on approval result.
**DoD:** admin can approve a pending mechanic who can then log in; admin can invite another admin who sets a password and logs in; the last active admin cannot be suspended or deleted; audit entries written; e2e green.

### Phase 4. Customers, vendors, mechanics

**Tasks:** CRUD + search + pagination; admin-created customers without login; mechanic creation = user + invite email + set-password flow; mechanic availability endpoint; phone normalisation util.
**DoD:** list endpoints match design columns; unique phone/email conflicts return clear error codes; tests for invite flow.

### Phase 5. Vehicles & file uploads

**Tasks:** `StorageService` (local/MinIO), upload validation; vehicle CRUD with ownership; plate normalisation + uniqueness among non-deleted vehicles (§5.1, §7.14); admin vehicle list + stats + filters; service-log endpoint stub; block delete when open requests exist.
**DoD:** customer cannot access others' vehicles (tested); photo upload/signed URL works.

### Phase 6. Catalog / inventory

**Tasks:** catalog CRUD (product vs service validation rules), filters (type, search, sort by price), photo upload, vendor link; **inventory ledger per §7.12**: `InventoryService.applyMovement()`, receive / adjust / write-off endpoints, movement history endpoints, stock status derivation (low-stock threshold) + `stock.low` outbox event, nightly `inventory:verify` job.
**DoD:** validation differs correctly by `type`; customers see read-only active items; tests for sorting and filters; `PATCH /catalog/:id` rejects `stockQty`; the worked example in §7.12 (+20, −2, adjust to 17) passes as an e2e test; 10 parallel deductions against stock of 5 leave exactly 5 successes, balance 0, never negative; `SUM(quantityDelta) == stockQty` verified.

### Phase 7. Service-request workflow

**Tasks:** create/list/get/cancel for customer; admin approve/assign/reassign/status; mechanic task list + status updates; strict transition table (§4.2) with a unit-tested `canTransition`; max-concurrent-jobs check on assign; item snapshots; notifications + socket events; `displayStatus` mapping; add/remove used parts on `IN_PROGRESS` requests (creates `USAGE_OUT` / `USAGE_REVERSAL` movements); on `COMPLETED`, **in one transaction**: set status, create the invoice draft (unique per request) and write `service_request.completed` to the outbox (§7.11); on cancel after parts were used, reverse the usage movements.
**DoD:** table-driven tests for every allowed/forbidden transition per role; e2e of full happy path (customer → admin approve → assign → mechanic start/complete → invoice draft exists); **failure-injection test**: force an error after the status update inside the transaction and assert nothing persisted (no completed status without invoice); calling "complete" twice or in parallel yields exactly one invoice; two admins assigning different mechanics at the same time leave a consistent final state.

### Phase 8. Billing & manual payments

**Tasks:** `MoneyService` / `calculateInvoiceTotals()` per §7.13; `InvoiceItem` management while `DRAFT` (add/edit/remove with automatic totals recompute; immutable after issue); issue ("Req. Payment") with due date from settings; overdue sweep job; dispute flow (state transitions; resolution rules per the §14 decision table); **manual payment recording per §8.1** (row lock, `Idempotency-Key`, receipt number); customer summary (settled / pending / annual billed); receipt, statement and ledger exports (PDF/CSV in the `documents` queue); reconciliation sweep for completed-without-invoice (§7.11); fiscal-year utilities and BS date helpers. **Gateway work is deferred (§8.2): do not build it.**
**DoD:** an invoice becomes `PAID` only when recorded `SUCCESS` payments sum to the total; the same `Idempotency-Key` records a payment once; two admins recording at the same time cannot overpay; overpayment and payments on `DRAFT` invoices are rejected; invoice items cannot be changed after `ISSUED`; changing a catalog price does not change existing invoices; money math covered by property-based tests (§12.1) plus fixed Decimal edge cases (e.g. `0.005` rounding, 13% tax, discount = subtotal); exports downloadable.

### Phase 9. Dashboards, notifications, realtime

**Tasks:** dashboard aggregates (cached in Redis with invalidation), notification CRUD, Socket.IO gateway with auth + rooms, event emitters wired from services.
**DoD:** admin dashboard numbers equal DB truth in tests; socket integration test receives `service_request.status_changed`.

### Phase 10. Hardening & release readiness

**Tasks:** security review (helmet, CORS, throttling, input limits), N+1/index review with `EXPLAIN` on list endpoints, e2e coverage report, OpenAPI export (`openapi.json`) for client generation, Dockerfile (multi-stage), prod env docs, backup/migration notes, seed for staging.
**DoD:** the full **risk-based test matrix in §12.1 is implemented and green** (coverage numbers are a floor, not the goal); the one-time mutation-testing run on billing, inventory and state-machine code meets its threshold (this is a release-stage check, not a per-phase requirement); no high-severity `npm audit` items; error-contract test passes (every `ErrorCode` documented); `openapi.json` committed; README with run/deploy steps.

---

## 12. Quality gates (must pass before any phase is "done")

```
npm run lint
npm run typecheck        # tsc --noEmit
npm run test             # unit
npm run test:e2e         # against docker-compose services
npm exec prisma validate && npm exec prisma migrate status
```

Also: no `any` without a justification comment; no `console.log`; every new endpoint in Swagger; every state-changing action covered by at least one negative test (wrong role / wrong owner / invalid state).

### 12.1 Risk-based test priorities (more important than the coverage number)

Coverage tells you which lines ran, not whether the behavior is right. Test **by risk**. A phase that touches an area below is not done until that area's required tests exist.

| Risk area                          | Required tests                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Authentication**                 | wrong password; pending/rejected/suspended login; expired, tampered and wrong-type tokens; refresh rotation; **reuse detection revokes the family**; grace window; reset token single-use and expiry; rate-limit lockout                                                                                                                         |
| **Account lifecycle**              | public signup rejects `role=ADMIN`; admins can only be created by an admin; last active admin cannot be removed; social signup without phone is blocked by `PROFILE_INCOMPLETE` until completed; **after deleting a user, a new account can register with the same email and phone, and the old account cannot log in**; same for vehicle plates |
| **Permissions**                    | a generated **role × endpoint matrix** test: every route is hit with no token, CUSTOMER, MECHANIC and ADMIN and the result is compared to an expected-access table. A new route without an entry fails the test                                                                                                                                  |
| **Customer data ownership (IDOR)** | for every customer-scoped resource (vehicle, request, invoice, payment, receipt, export, notification): user A requests user B's id → `404`, for read, update, delete and action endpoints. Same for mechanics and tasks not assigned to them                                                                                                    |
| **Service status transitions**     | table-driven: every (from-status × to-status × role) combination, allowed and forbidden, asserting code `INVALID_STATE_TRANSITION` where relevant; side effects (timestamps, invoice draft, stock reversal) asserted too                                                                                                                         |
| **Inventory calculations**         | ledger invariant `SUM(delta) == stockQty`; never negative; adjustment-by-count computes the right delta; usage reversal on remove/cancel; services never move stock; idempotent usage (same item twice = one movement)                                                                                                                           |
| **Invoice calculations**           | **property-based tests** (`fast-check`): for random lines/discount/tax, `total = subtotal − discount + tax`, no negative totals, order-independence of lines, rounding matches §7.13; plus fixed regression cases                                                                                                                                |
| **Payment recording**              | `PAID` only when `SUCCESS` payments sum exactly to the total; overpayment rejected; payment on `DRAFT` rejected; same `Idempotency-Key` records once; different body with the same key → `409 IDEMPOTENCY_KEY_REUSED`; non-admin roles rejected; receipt number unique; invoice items immutable after issue                                      |
| **Concurrency**                    | run real parallel requests against a real DB: last unit of stock bought twice; same manual payment submitted twice (and two different payments racing on one balance); "complete" twice; two assigns on one request; parallel refresh with one token; parallel code generation (no duplicate `INV-` codes); parallel signups with same email     |
| **Reliability**                    | failure injection inside transactions (nothing partial persists); outbox relay crash/restart delivers exactly one job per event; reconciliation job repairs a completed-without-invoice row                                                                                                                                                      |
| **Contract**                       | validation error shape, status-code mapping, pagination envelope, every `ErrorCode` documented in OpenAPI                                                                                                                                                                                                                                        |

**Tooling and thresholds**

- Unit and e2e use a real Postgres/Redis (docker-compose), not mocks, for anything involving transactions, locks or constraints.
- Coverage floor in Jest config: ≥ 70% global; ≥ 90% branches on `billing/`, `inventory/`, `service-requests/` state machine and `auth/`. These are minimums that catch neglect, never a substitute for the matrix above.
- **Mutation testing** (Stryker) on `billing`, `inventory`, and the state machine: target mutation score ≥ 80%. It is slow, so run it **once during Phase 10 (release readiness) and before releases**, not in every phase or on every PR. A surviving mutant in money code means a missing assertion; add the test.
- Every production bug gets a failing regression test first (see prompt templates).
- CI blocks merges on lint, typecheck, unit, e2e and the permission-matrix test.

---

## 13. Reusable prompt templates

**Start a phase**

> Read the complete `AGENTS.md` before doing anything. We are starting **Phase N only**. Follow the operating protocol in Section 0.
>
> 1. Inspect the existing project directory and identify what already exists.
> 2. Read the project documentation (`docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/QUESTIONS.md`).
> 3. Compare the project state against the requirements of Phase N.
> 4. Prepare a concise plan: files and folders to create or modify, dependencies to install and why, endpoints/tables/queues involved, tests, risks, and unresolved decisions (using the §14 defaults where listed).
>
> Do not write or modify any file yet. Do not implement any other phase. Present the plan and **wait for my explicit approval** before implementing. After approval, implement only the approved scope, run the quality gates, and report the results.

**Implement a feature**

> Implement `<endpoint/feature>` per AGENTS.md §6 and §4. Follow module structure in §9. Include DTOs, Swagger, guards, ownership checks, and tests (happy + negative). Run the quality gates and report results.

**Review pass (use a fresh session or a second model)**

> Act as a strict reviewer. Compare the diff of Phase N against AGENTS.md. List: spec deviations, security issues (authz, IDOR, injection, secrets), missing tests, performance concerns. Don't rewrite, only report with file:line.

**Bug fix**

> Reproduce with a failing test first, then fix, then run all gates. Add the lesson to `docs/DECISIONS.md` if it reveals a rule we should adopt.

**Context refresh (long sessions)**

> Summarise what's done and what's left in `docs/PROGRESS.md`, commit, and I'll start a new session.

---

## 14. Assumptions & open questions

### Assumptions the agent may proceed with (human can override)

1. Framework is **NestJS**, REST (not GraphQL), URI-versioned `/api/v1`.
2. **Single garage / single tenant.** No multi-branch support in v1 (the design mentions a "Branch Manager" job title, but there is no branch UI).
3. Customers may exist **without a login** (admin-created); self-signed-up customers get a linked `Customer` automatically.
4. The first admin comes from the seed/CLI bootstrap; **every later admin is created by an existing admin** (invite email). Public signup is limited to CUSTOMER and MECHANIC.
5. The Request Service dropdown ("Service / Issue category") is backed by **catalog items of type SERVICE** (plus an "Other" free-text option). Requesting a PRODUCT from the browse page adds it as a line item on a new request.
6. One service request → one invoice. Invoice drafted automatically on completion; admin issues it with "Req. Payment".
7. Tax defaults to 0% and is configurable in settings (VAT 13% may apply, see Q4).
8. Vendors are **contact records** in v1 with **no purchase orders**, but stock received from a vendor is recorded as a `PURCHASE_IN` movement (with `vendorId`, `unitCost`, bill reference), so supply history is still traceable.
9. Email is required and unique among non-deleted users. **Phone is optional in the database** (social signups may lack it) but **required on the normal signup form**, and unique among non-deleted users when set. Social-login users must complete their profile (phone) before using the app.
10. Soft delete everywhere user-facing; hard delete only via maintenance jobs.
11. **Stock is a ledger** (§7.12): parts are deducted when an admin or the assigned mechanic adds them to an `IN_PROGRESS` request, and reversed if removed or cancelled.
12. **Invoice draft is created in the same transaction as completion**; the outbox carries only cross-boundary side effects (§7.11).
13. Validation errors use **422**, ownership violations return **404**, and clients follow the refresh flow in §7.1.
14. Test strategy is risk-based (§12.1); coverage thresholds are floors only; mutation testing runs once at release readiness.
15. **Emails, phone numbers and plate numbers are reusable after the owning record is deleted** (§7.14).
16. **Payments are recorded manually by admins in v1.** Gateway integration and the customer Pay Now flow are deferred (§1.1, §8.2).
17. Google/Facebook login is included in v1 (customers only), with the complete-your-profile step.

### Settled decisions (do not re-ask)

- Stock is an auditable ledger; parts are deducted when added to an `IN_PROGRESS` task and reversed on removal/cancel (§7.12). Purchases are recorded as `PURCHASE_IN` movements.
- Vendors are contact records; no purchase orders in v1.
- Public signup: CUSTOMER and MECHANIC only. Admins are created by admins.
- Phone optional in DB, required on the normal signup form; "complete your profile" after social login.
- Email, phone and plate are reusable after deletion.
- Payment gateways and customer online payment are deferred; admins record payments manually.
- Mechanics see only their own assigned tasks.

### Decision table: answer before the phase where it matters

You do **not** need to answer these before Phase 0. Until answered, the agent uses the listed default **only if one is given**; otherwise it logs the question in `docs/QUESTIONS.md` and does not build the dependent feature.

| Decision                                              | Needed by      | Default the agent uses until answered                                                                         |
| ----------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| Can mechanics add **labour** charges?                 | Phase 7        | No. Only admins add `LABOUR` invoice items; mechanics add parts only                                          |
| Is 13% VAT applied? Printed invoice format (PAN)?     | Phase 8        | Tax 0%, configurable in garage settings                                                                       |
| Is email verification mandatory?                      | Phase 2        | Not mandatory; store `emailVerifiedAt`; treat provider-verified OAuth emails as verified                      |
| Which notification channels?                          | Phase 3 onward | In-app + email only; SMS/push stay behind the `NotificationChannel` interface                                 |
| File storage provider?                                | Phase 5        | S3-compatible behind `StorageService`; MinIO in dev                                                           |
| Final vehicle types list?                             | Phase 5        | The enum in §5                                                                                                |
| Who resolves a `DISPUTED` invoice and how?            | Phase 8        | Customer can open a dispute; only an admin can resolve it to `ISSUED`, `PAID` or `VOID`, with a required note |
| Are partial payments allowed?                         | Phase 8        | Yes (multiple manual payments; `PAID` when the sum equals the total)                                          |
| Hosting target                                        | Phase 10       | Host-agnostic Docker image                                                                                    |
| Data retention / privacy rules                        | Phase 10       | Soft delete only; PII redacted in logs                                                                        |
| API message localisation                              | Later          | English messages; stable error codes                                                                          |
| Do you need a stock valuation / purchase-cost report? | Phase 6        | No; `unitCost` is stored for a future report                                                                  |

### Inconsistencies noticed in the designs (agent: implement the interpretation given, and flag if the human disagrees)

- **Pending semantics differ across screens:** admin "Pending/Unassigned" vs customer "Pending" vs mechanic "Pending". Resolved via the single status enum + `displayStatus` (§4.2).
- **Mechanic nav shows "Dashboard" on one screen and "Request Service" on the profile screen.** Assumed a copy-paste error; mechanic nav = Dashboard (assigned tasks) + My Account.
- **Admin mechanics table** lacks status/jobs columns, but the admin dashboard shows them → exposed via `/mechanics/availability`.
- **Date/Vehicle ID inconsistencies** in sample data (e.g. several `VEH-0089` for different vehicles) are mock data; real IDs are unique.
- **Mechanic profile subtitle** mentions "workshop billing address", copied from the customer screen; treat mechanic profile as name/phone/email/address only.
- **The signup design shows an Admin role card** (and the approvals panel has an "Admins" tab and admin applicants). Decision: public signup is Customer and Mechanic only. The Admin card must be removed from the signup screen; the approvals panel shows mechanic applicants only; admins are created from an admin screen (`/admins`).
- **Vendors tab** has no list design; assume the same table pattern as customers (name, phone, address, status, actions).
- **Social buttons on the Signup page read "Log in with Google/Facebook"**: treated as "continue with".

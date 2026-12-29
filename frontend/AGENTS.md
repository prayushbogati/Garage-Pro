# GARAGE PRO: Frontend Agent Guide (Web)

> **Read this file fully before writing code.** It is the source of truth for the **web frontend** of Garage Pro.
> The backend repo's `AGENTS.md` is the source of truth for **API behavior**. If this file and the backend contract disagree, **stop and ask the human**. Never silently work around the backend.
> Scope: **web only (Next.js)**. The Flutter mobile app is a later project; do not build or scaffold it here.

---

## 0. How we work

### 0.1 Operating protocol (every session)

1. Read this file, `docs/PROGRESS.md`, and then **inspect the existing project** (what exists, git status, dependencies).
2. Work on **exactly one phase** from §13 (or one sub-task). Never jump ahead.
3. **Plan, then wait.** Propose a concise plan: files to create/modify, dependencies and why, routes, components, API endpoints used, risks, unresolved decisions. **Do not create or modify files until the human explicitly approves.** Then implement only the approved scope.
4. Small commits, Conventional Commits (`feat(customer): ...`).
5. Run the quality gates (§14). Do not report "done" until they pass.
6. Update `docs/PROGRESS.md` with completed work, verification results, decisions, deviations, integration issues, and remaining TODOs (use the format in §16). End with a short summary and what to review visually.

### 0.2 Hard rules

- **No `fetch`/`axios` calls inside components or pages.** All API access goes through the generated typed client and the hooks layer (§7).
- **Never store tokens in JavaScript-accessible storage** (`localStorage`, `sessionStorage`, non-httpOnly cookies, React state that persists). See §5.
- **Branch on `error.code`, never on `error.message`.**
- **Never calculate money on the client.** Display the strings the API returns (§9).
- **The backend implementation and its committed OpenAPI document are the API sources of truth.** Never infer an endpoint, field, enum, response shape, or error code from this guide or a design. Verify it against the actual backend contract before use; missing or conflicting contract details → log them in `docs/QUESTIONS.md` and ask.
- **Do not add a dependency without one line of justification** in `PROGRESS.md`.
- **Do not implement anything in §12 "Design gaps" or "Deferred" without approval.**
- Do not redesign screens. Match the supplied design image (§3). Deviations need approval and a note in `docs/DECISIONS.md`.
- TypeScript `strict`, no `any` without a justification comment, no `console.log`, no unused code.
- **Token-saving:** read only the files you need, do not paste full logs (report failing lines only), do not rewrite working files, do not re-generate the whole API client unless the OpenAPI file changed.
- **Scope exclusions:** do not build public admin signup, online payment-gateway integration, multi-garage/branch support, or booking/appointment scheduling. Do not add these back because a design or backend capability mentions them; ask before changing scope. Manual payment recording is a separate existing backend capability and must only be built if it remains in the approved screen scope.

---

## 1. Product context

Garage Pro is a vehicle service and workshop management platform (Nepal). Three roles, three portals, one Next.js app:

| Role     | Portal      | Summary                                                                                                                                |
| -------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| CUSTOMER | `/customer` | dashboard, vehicles, request service (catalog), service history, invoices/receipts, account                                            |
| MECHANIC | `/mechanic` | assigned tasks (update status), account                                                                                                |
| ADMIN    | `/admin`    | dashboard + mechanic approvals, customers & vendors, vehicles, mechanics, service requests, inventory, payments, settings, admin users |

Nepal specifics: currency **NPR (`Rs.`)**, phone **+977**, dates displayed in **Bikram Sambat (BS)** (e.g. `2081-03-26`, `24 Jestha 2081`).

---

## 2. Tech stack

| Concern      | Choice                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework    | **Next.js** (App Router), TypeScript `strict`                                                                                              |
| Styling      | **Tailwind CSS** + **shadcn/ui** (Radix primitives), `lucide-react` icons                                                                  |
| Server state | **TanStack Query v5**                                                                                                                      |
| Forms        | `react-hook-form` + `zod` (`@hookform/resolvers`)                                                                                          |
| API client   | Types generated from the backend `openapi.json` with `openapi-typescript`; calls via `openapi-fetch` (or an equivalent thin typed wrapper) |
| Realtime     | `socket.io-client`                                                                                                                         |
| Toasts       | `sonner`                                                                                                                                   |
| Tables       | plain shadcn `Table` + our own `DataTable` wrapper (add `@tanstack/react-table` only if sorting/selection needs it, with justification)    |
| Tests        | Vitest (+ Testing Library) for utils only; **Playwright** for a few end-to-end flows                                                       |
| Tooling      | **npm** with committed `package-lock.json`, pinned Node (`.nvmrc` + `engines`), ESLint, Prettier, Husky + lint-staged, commitlint          |

Use npm consistently for install, scripts, and lockfile management. Do not introduce pnpm or a second lockfile. Align the frontend Node version with the backend's pinned Node 22 unless a verified Next.js/tooling compatibility issue requires a documented, approved change. Pin exact dependency versions at bootstrap in `docs/DECISIONS.md`.

---

## 3. Designs (source of visual truth)

- Screens are in `docs/designs/` as **one PNG per screen** (modals as separate files). The original `designs_garage_pro.pdf` is kept in the same folder as a backup only. **Do not read the PDF during implementation; use the PNG for the screen you are building.**
- Naming: `NN-portal-screen.png`, for example `04a-customer-vehicles.png`, `04b-customer-add-vehicle-modal.png`.
- `docs/designs/SCREENS.md` (created in Phase 0) is the index: `image file → route → components → API endpoints → status`.
- **Workflow per screen:** open only that screen's image → build → run the dev server → the human compares with the design. Match layout, spacing, colors, typography, empty/hover/disabled states you can infer. Where the image is ambiguous, ask once; do not guess repeatedly.
- **Backend decisions override designs** (see §12 "Known design deviations").

Visual tokens (Phase 1 extracts exact values from the images; these are approximations to verify, not final):

- Primary brand: deep red (header and sidebar ≈ `#9B2D2D`, buttons slightly brighter), cream auth background (≈ `#F5F2EB`), light app background (≈ `#F8F9FC`).
- Secondary action blue (≈ `#1D4ED8`) for "Add / Save / Pay"-style actions; teal/green success, amber warning, red danger for status badges.
- Fonts appear to be a geometric sans for UI (likely **Plus Jakarta Sans**) and a **monospace for IDs, amounts and table headers** (likely JetBrains Mono / Space Mono). Verify against the images before installing.
- Put all tokens in Tailwind theme + CSS variables (light mode only for v1). No hard-coded hex values in components.

---

## 4. Project structure

```
garage-pro-web/
├─ AGENTS.md
├─ docs/ (PROGRESS.md, DECISIONS.md, QUESTIONS.md, designs/, designs/SCREENS.md)
├─ e2e/                      # Playwright
├─ public/
├─ scripts/gen-api.ts        # backend openapi.json -> src/lib/api/schema.d.ts
└─ src/
   ├─ app/
   │  ├─ (public)/           # login, signup, forgot-password, reset-password, set-password (invite)
   │  ├─ (auth-flow)/        # complete-profile
   │  ├─ customer/  mechanic/  admin/      # each has layout.tsx (shell + role guard)
   │  └─ api/                # BFF route handlers: auth/*, backend/[...path]
   ├─ components/
   │  ├─ ui/                 # shadcn primitives (generated, lightly customized)
   │  └─ shared/             # DataTable, StatusBadge, PageHeader, Pagination, EmptyState, ConfirmDialog, MoneyText, BsDate, PhoneInput, ImageUpload, ...
   ├─ features/              # one folder per domain: auth, vehicles, catalog, service-requests, invoices, customers, mechanics, approvals, settings, dashboard, notifications
   │  └─ <feature>/ { api/ (hooks), components/, schemas/ (zod), types.ts }
   ├─ lib/ { api/ (client, error normalisation, query keys), auth/, format/ (money, date, phone), realtime/, utils.ts }
   └─ styles/
```

Rules: pages are thin (compose feature components). Feature code never imports from another feature's internals; share via `components/shared` or `lib`. Default to Server Components for layouts/static shells and Client Components for anything interactive or query-driven.

---

## 5. Authentication and session (Backend-for-Frontend)

The browser never sees tokens. Next.js route handlers act as a small BFF in front of the NestJS API. Treat the cookie names, lifetimes, refresh behavior, OAuth flow, and endpoint examples below as the intended frontend design—not verified backend facts—until Phase 2 confirms them against the actual NestJS implementation and OpenAPI contract. Record approved differences in `docs/DECISIONS.md`.

**Cookies** (set by our route handlers, never readable by JS): `gp_at` (access token, `httpOnly`, `secure` in prod, `sameSite=lax`, 15 min) and `gp_rt` (refresh token, `httpOnly`, `path=/api`, 7 days, or 30 days when "Remember me" is ticked; a session cookie otherwise).

**Route handlers**

- `POST /api/auth/login` → calls backend `POST /auth/login`, sets cookies, returns the user (no tokens).
- `POST /api/auth/logout` → calls backend logout, clears cookies.
- `GET /api/auth/me` → proxies `GET /auth/me`.
- `/api/backend/[...path]` → **authenticated proxy** to `API_BASE_URL/api/v1/...`: attaches `Authorization: Bearer <gp_at>`, forwards method/query/body (including multipart uploads, streamed), preserves `Idempotency-Key` and `X-Request-Id`.
- **Refresh logic lives in the proxy:** on `401 TOKEN_EXPIRED`, call backend `POST /auth/refresh` **once** (single-flight per refresh token, so parallel requests share one refresh), update both cookies, **retry the original request once**.
  - `REFRESH_TOKEN_INVALID` / `REFRESH_TOKEN_REUSED` → clear cookies, respond `401` so the client redirects to `/login`. No retry loops.
  - `TOKEN_INVALID` / `UNAUTHENTICATED` → clear cookies, go to login.
  - `403 ACCOUNT_SUSPENDED` / `ACCOUNT_REJECTED` mid-session → log out and show the message on the login page.
  - `403 PROFILE_INCOMPLETE` → client redirects to `/complete-profile`.

**Routing/guards:** `middleware.ts` redirects unauthenticated users to `/login` and sends users to their own portal by role (decode the JWT **payload only for routing convenience**; the backend is the only real authority). A user on the wrong portal is redirected, never shown a broken page. Hide navigation the user can't use, but never rely on hiding.

**Social login (Google/Facebook):** buttons start the backend OAuth flow; after the callback, the user lands in the app with a session; if `profileComplete=false`, redirect to `/complete-profile` (phone required). Confirm with the human how the backend returns tokens after OAuth callback before building this (add to `QUESTIONS.md` in Phase 2).

> **Required Phase 2 verification:** inspect the actual auth controller, DTOs, guards, refresh/logout services, OAuth callback implementation, and OpenAPI schemas. Confirm whether tokens arrive in JSON or `Set-Cookie`, exact token field names, cookie behavior, refresh-token rotation/reuse behavior, logout semantics, error codes, and profile-completion behavior. Do not implement the assumptions above until this check is complete. If the backend behavior differs, present the smallest secure BFF adjustment for approval and record it in `DECISIONS.md`.

Env (server-only): `API_BASE_URL`. Do **not** expose the API URL to the browser. Use `NEXT_PUBLIC_*` only for non-secret values (app name, socket URL if required).

---

## 6. Backend contract verification (required before feature implementation)

The backend repository is already implemented. The frontend agent must integrate with that implementation; it must not treat the route table in §12, design images, or this guide as proof that an endpoint exists.

Before Phase 2 API integration, and before starting each feature phase:

1. Locate and inspect the backend's committed `openapi.json` (the backend progress record says it was exported and committed). Confirm the exact file path and version; do not generate types from a stale copy or a guessed URL.
2. Inspect the relevant NestJS controller, DTO, guard, and service behavior when OpenAPI does not fully describe authorization, side effects, multipart handling, or error responses.
3. Build or update `docs/API-MAP.md`. For each screen/action record the exact HTTP method and path, operation, request and response schemas, auth/role requirements, pagination/filter parameters, relevant error codes, and verification status.
4. Generate TypeScript types from the verified OpenAPI document. Keep generated output generated; do not hand-edit it. Run the generator only when the source OpenAPI document changes, and record the source path/version or checksum in `PROGRESS.md`.
5. Compare every endpoint used by the phase with the real contract before coding. If a route, DTO property, enum, error code, or response shape is missing or inconsistent, stop that part, document the mismatch in `QUESTIONS.md`, and ask the human. Do not create a frontend workaround that assumes backend behavior.
6. Do not mark a screen complete merely because its page renders. Verify the request/response contract and role permissions, and record the evidence and any unverified behavior.

The backend progress file reports the OpenAPI export and a passing final backend E2E run, but its audit notes also list remaining verification gaps and deferred security/dependency work. Treat those notes as items to verify when relevant; a phase marked complete is not a substitute for checking the specific behavior the frontend consumes.

---

## 7. API layer

- `npm run gen:api` reads the backend `openapi.json` (file path or URL from env) and writes `src/lib/api/schema.d.ts`. Commit the generated file. Regenerate only when the backend contract changes.
- One typed client in `src/lib/api/client.ts` pointing at `/api/backend` (the proxy).
- **Feature hooks** live in `features/<x>/api/`: `useVehicles()`, `useCreateVehicle()`, etc. Components call hooks only.
- **Query keys:** a central key factory per feature (`vehicleKeys.list(params)`). Mutations invalidate precise keys.
- **Error normalisation** (`lib/api/errors.ts`): convert any failure into `ApiError { status, code, message, details[], requestId }`. A single helper decides: toast, form-field errors, redirect, or inline state.
- **Lists:** the backend envelope is `{ data: [], meta: { page, limit, total, totalPages, hasNext, hasPrev } }`. Pagination state lives in the **URL search params** (`page`, `limit`, `search`, `sort`, `order`) so pages are shareable and refresh-safe. Debounce search (300 ms). Notifications and ledgers may use cursor pagination (check the endpoint docs).
- **Idempotency:** send a fresh `Idempotency-Key` (UUID) with `record-payment`, `service-requests` create, and any endpoint the backend documents it for. Reuse the **same key when the user retries the same submission**; generate a new one for a new submission. Disable the submit button while pending.
- **Uploads:** `multipart/form-data` through the proxy; validate type (png/jpg/webp) and size (≤ 5 MB) client-side before sending, and handle `FILE_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE`.
- **Async exports** (PDF/CSV): `POST` returns `{ jobId }` → poll `GET /exports/:jobId` (every 1.5 s, max ~60 s) → open `downloadUrl`. Show progress and failure states.

### Error handling matrix (UI behavior)

| Status / code                                                                                                                                                                                                                                                                       | UI behavior                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `422 VALIDATION_FAILED`                                                                                                                                                                                                                                                             | map `details[].field` (dot paths, e.g. `items.0.quantity`) onto form fields; no toast unless a field has no matching input |
| `401 INVALID_CREDENTIALS`                                                                                                                                                                                                                                                           | inline message on the login form                                                                                           |
| `401 TOKEN_EXPIRED`                                                                                                                                                                                                                                                                 | handled silently by the proxy (§5)                                                                                         |
| `401 REFRESH_TOKEN_*`, `TOKEN_INVALID`, `UNAUTHENTICATED`                                                                                                                                                                                                                           | clear session → `/login`                                                                                                   |
| `403 ACCOUNT_PENDING_APPROVAL` / `ACCOUNT_REJECTED` / `ACCOUNT_SUSPENDED`                                                                                                                                                                                                           | clear, friendly message on the login screen                                                                                |
| `403 PROFILE_INCOMPLETE`                                                                                                                                                                                                                                                            | redirect to `/complete-profile`                                                                                            |
| `403 FORBIDDEN`                                                                                                                                                                                                                                                                     | "You don't have access" page/state                                                                                         |
| `404 NOT_FOUND`                                                                                                                                                                                                                                                                     | not-found state (also what the API returns for other users' resources)                                                     |
| `409` (`INVALID_STATE_TRANSITION`, `INSUFFICIENT_STOCK`, `EMAIL_ALREADY_EXISTS`, `PHONE_ALREADY_EXISTS`, `PLATE_ALREADY_EXISTS`, `VEHICLE_HAS_OPEN_REQUESTS`, `INVOICE_NOT_EDITABLE`, `PAYMENT_EXCEEDS_BALANCE`, `INVOICE_ALREADY_PAID`, `MECHANIC_AT_CAPACITY`, `LAST_ADMIN`, ...) | specific human message per code from a single `errorMessages.ts` map; refetch affected data when the state may be stale    |
| `413` / `415`                                                                                                                                                                                                                                                                       | file-upload message on the upload control                                                                                  |
| `429 RATE_LIMITED`                                                                                                                                                                                                                                                                  | "Too many attempts, try again in N seconds" using `Retry-After`                                                            |
| `500` / `503`                                                                                                                                                                                                                                                                       | generic error state with the `requestId` shown in small text for support                                                   |

Unknown codes fall back to a generic message. They never crash the UI.

---

## 8. Forms

- `react-hook-form` + `zod`. Zod schemas mirror backend DTO rules (required fields, lengths, formats) for fast feedback; the **server remains the authority** and its `422` errors are always displayed.
- **Phone:** `PhoneInput` with fixed `+977` prefix; accepts Nepali mobile (`98/97/96…`, 10 digits) and landline (`01-xxxxxxx`) where the design shows it; send the value the API expects (E.164 unless the contract says otherwise).
- **Signup form:** role selector offers **Customer and Mechanic only** (the Admin card in the design is removed, see §12). Phone is **required** on this form. Mechanic signup shows a "pending approval" success state (no login).
- **Complete profile** (after social login): phone required; optional name/city/street.
- **Plate number:** free-text with sensible hints (Nepal formats vary); do not over-validate. The server normalises.
- Disable submit while pending; preserve user input on error; focus the first invalid field.

---

## 9. Display rules

- **Money:** API returns strings (`"4850.00"`). Render with `MoneyText` (`Rs. 4,850`, thousands grouping, 2 decimals only when non-zero or per design). **Never add, subtract, multiply or round money in the client.** Totals, balances, discounts and tax come from the API.
- **Dates:** use the API's `*Bs` display fields for BS dates; the ISO field for tooltips or secondary AD text where the design shows both (invoices show BS + AD). The client does not convert dates except inside date-picker inputs, where the BS↔AD conversion goes through one util (`lib/format/date.ts`) using the same library family as the backend. Filters that take BS month/year (e.g. "Ashadh 2083") send what the API documents.
- **Status badges:** one `StatusBadge` component mapping status → color/label for service requests, invoices, users, stock, mechanics. Service-request labels come from the API's **`displayStatus`** (admin "Unassigned", mechanic "Pending"); do not derive them in the UI.
- **IDs/codes** (`VEH-0095`, `INV-8492`, `CUS-1042`) are shown in the monospace style from the designs.
- Every data view has **loading (skeleton), empty, and error** states. Tables show "Showing X to Y of Z" using `meta.total`.
- Destructive actions (delete, decline, cancel) use `ConfirmDialog`. Soft-delete wording: "Remove", not "Permanently delete".
- Desktop-first (the designs are desktop). Must remain usable on tablet width; sidebar collapses to a drawer on small screens. Accessible by default: labels, focus rings, keyboard-operable dialogs/menus (Radix gives most of this), sufficient contrast.

---

## 10. Realtime

`socket.io-client`, connected after login (auth handled as the backend documents; confirm in Phase 8 how the browser authenticates the socket given tokens are httpOnly: likely via a short-lived token endpoint or the proxy; ask before building). Events → actions:

| Event                                    | Action                                       |
| ---------------------------------------- | -------------------------------------------- |
| `notification.created`                   | increment bell, prepend to notification list |
| `service_request.created` (admin)        | invalidate admin request lists and dashboard |
| `service_request.assigned` (mechanic)    | invalidate mechanic tasks, toast             |
| `service_request.status_changed`         | invalidate affected request lists/detail     |
| `invoice.issued` (customer)              | invalidate invoices + summary, toast         |
| `payment.succeeded` / `payment.recorded` | invalidate invoices, payments, dashboards    |
| `approval.requested` (admin)             | invalidate approvals count/list              |

Realtime only **invalidates queries**; it never writes data into the cache by hand.

---

## 11. Shared component inventory (build in Phase 1, reuse everywhere)

`AppShell` (header + sidebar, per-role nav) · `PageHeader` · `DataTable` (+ header cells, row actions, empty/loading) · `Pagination` · `SearchInput` (debounced) · `FilterTabs` · `StatCard` · `StatusBadge` · `MoneyText` · `BsDate` · `PhoneInput` · `ImageUpload` · `FormField` wrappers · `Modal/Dialog` patterns for create/edit forms · `ConfirmDialog` · `EmptyState` · `ErrorState` · `Skeletons` · `RoleBadge` · `UserMenu`.

---

## 12. Screens, routes and endpoint candidates

The tables below are planning references derived from the product/design brief. They are **not an API contract**. Verify every listed method/path against the backend OpenAPI document and implementation, then record the confirmed mapping in `docs/API-MAP.md` before using it. Remove or mark unavailable any route not supported by the backend; do not implement guessed endpoints.

### Public

| Route                                   | Design                                             | Endpoints                                                         |
| --------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- |
| `/signup`                               | 01                                                 | `POST /auth/signup`, OAuth start                                  |
| `/login`                                | 02                                                 | `POST /auth/login` (via BFF), OAuth start, `forgot-password` link |
| `/forgot-password`, `/reset-password`   | (no design: simple form following the login style) | `POST /auth/forgot-password`, `POST /auth/reset-password`         |
| `/set-password` (mechanic/admin invite) | (no design: same style)                            | invite-accept endpoint per backend contract                       |
| `/complete-profile`                     | (no design)                                        | `GET /auth/me`, `POST /auth/complete-profile`                     |

### Customer (`/customer/...`)

| Route                       | Design   | Endpoints                                                                                                                       |
| --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `/customer` dashboard       | 03       | `GET /dashboard/customer`, `GET /service-requests`                                                                              |
| `/customer/vehicles`        | 04a, 04b | `GET/POST/PATCH/DELETE /vehicles`, `POST /vehicles/:id/photo`, `GET /vehicles/:id/service-log`                                  |
| `/customer/request-service` | 05a, 05b | `GET /catalog`, `POST /service-requests`, `GET /vehicles`                                                                       |
| `/customer/service-details` | 06       | `GET /me/service-history`, `POST /me/service-history/export`, `GET /exports/:jobId`                                             |
| `/customer/invoices`        | 07       | `GET /invoices`, `GET /invoices/summary`, `GET /invoices/:id/receipt`, `POST /invoices/:id/dispute`, `POST /invoices/statement` |
| `/customer/account`         | 08       | `GET/PATCH /me/profile`                                                                                                         |

### Mechanic (`/mechanic/...`)

| Route                      | Design | Endpoints                                                   |
| -------------------------- | ------ | ----------------------------------------------------------- |
| `/mechanic` assigned tasks | 18     | `GET /mechanic/tasks`, `PATCH /service-requests/:id/status` |
| `/mechanic/account`        | 19     | `GET/PATCH /me/profile`                                     |

### Admin (`/admin/...`)

| Route                                         | Design       | Endpoints                                                                                      |
| --------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| `/admin` dashboard + approvals modal          | 09a, 09b     | `GET /dashboard/admin`, `/admin/approvals` (list, count, approve, decline, batch-approve)      |
| `/admin/customers` (Customers & Vendors tabs) | 10, 11a, 11b | `/customers`, `/vendors` CRUD                                                                  |
| `/admin/vehicles`                             | 12           | `GET /vehicles`, `GET /vehicles/stats`, `POST /vehicles`                                       |
| `/admin/mechanics`                            | 13a, 13b     | `/mechanics` CRUD, `GET /mechanics/availability`                                               |
| `/admin/service-requests`                     | 14           | `GET /service-requests`, approve, assign, status, cancel                                       |
| `/admin/inventory`                            | 15a, 15b     | `/catalog` CRUD, photo, stock endpoints (receive / adjust / write-off / movements)             |
| `/admin/payments`                             | 16           | `GET /admin/payments`, issue ("Req. Payment"), `record-payment`, `POST /admin/payments/export` |
| `/admin/settings`                             | 17           | `GET/PUT /settings/garage`, `GET/PATCH /me/profile`                                            |

### Known design deviations (backend decisions override designs)

- **Signup:** remove the **Admin** role card (public signup is Customer and Mechanic only). Social buttons read "Continue with Google/Facebook".
- **Approvals panel:** mechanic applicants only; remove the "Admins" tab and admin applicants.
- **Customer invoices:** the **Pay Now** button is hidden/disabled (online payment is deferred); keep Receipt/Download actions. Show status and balance only.
- **Mechanic nav:** Dashboard (assigned tasks) + My Account (the "Request Service" item on the profile screen is a design error).
- **Sample data inconsistencies** (repeated IDs, mismatched dates) are mock data, so ignore them.

### Design gaps (no design exists; do not build until the human approves a plan)

- "View details" (eye icon) screens for: invoice, customer, vehicle, mechanic.
- Admin invoice detail / draft editing (invoice items add/edit/remove while DRAFT, discount, due date, issue) and dispute resolution UI.
- Stock UI: receive / adjust / write-off forms and movement history (inventory ledger).
- Admin users screen (`/admin/admins`: invite, suspend, delete).
- Notifications dropdown/page; forgot/reset/set-password/complete-profile pages; vendors list view; error and not-found pages.
- Mechanic: add/remove used parts on an in-progress task.
  Proposal for gaps: reuse existing patterns (side drawer for details, modal forms, same table style) and show the human a short plan first.

### Deferred (do NOT build)

Online payment (Pay Now flow), gateway UIs, SMS/push, multi-branch, the Flutter app.

---

## 13. Phased workflow (one phase at a time; each ends with human visual review)

| Phase                        | Goal                                                                                                                                                                                                      | Definition of done                                                                                                                                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0 Bootstrap**              | Next.js + TS strict + Tailwind + shadcn init + TanStack Query provider + ESLint/Prettier/Husky/commitlint + env validation + `npm run gen:api` + `docs/designs/SCREENS.md` index + CI                     | `npm run dev`, `npm run build`, `npm run lint`, and `npm run typecheck` pass; generated API types compile; SCREENS.md lists every design image                                                                 |
| **1 Design system & shells** | Extract tokens from design images, fonts, shared components (§11), three portal shells with role-based nav (placeholder pages)                                                                            | Storybook-free "kitchen sink" page (`/_ui`, dev only) shows each component in all states; shells match designs 03/09/18 chrome                                                                                 |
| **2 API layer & auth**       | BFF handlers, proxy with single-flight refresh, error normalisation, middleware guards, login, signup, forgot/reset, set-password, social login, complete-profile                                         | Playwright: customer login → portal; mechanic signup shows pending state; expired access token refreshes silently; refresh failure lands on login; `PROFILE_INCOMPLETE` redirects; wrong-portal redirect works |
| **3 Customer A**             | Vehicles (list, add, edit, delete, photo) and Request Service (catalog browse, filters, search, sort, request modal)                                                                                      | matches 04a/04b/05a/05b; 422 errors land on fields; ownership 404 shows not-found state                                                                                                                        |
| **4 Customer B**             | Dashboard, service details (+PDF export job), invoices (+summary, receipt, dispute, statement), account                                                                                                   | matches 03/06/07/08; BS dates and money render from API fields; Pay Now hidden                                                                                                                                 |
| **5 Mechanic**               | Assigned tasks table, status update dropdown (only allowed transitions), account                                                                                                                          | matches 18/19; `INVALID_STATE_TRANSITION` handled                                                                                                                                                              |
| **6 Admin A**                | Dashboard + approvals modal, customers & vendors, vehicles, mechanics                                                                                                                                     | matches 09–13; batch approve works; availability shown                                                                                                                                                         |
| **7 Admin B**                | Service requests (approve, assign, change status), inventory (+ add/edit, stock forms after approval), settings; only include manual payment-recording screens/actions if confirmed in the approved scope | matches approved screens; backend error codes verified from the contract                                                                                                                                       |
| **8 Realtime & release**     | Socket.IO notifications + query invalidation, approved design gaps only, accessibility pass, empty/error-state audit, Playwright flows, production build, environment-variable reference                  | E2E flows pass; no console errors; Lighthouse sanity check; deployment/configuration notes are accurate                                                                                                        |

Kickoff prompt (use for every phase):

> Read the complete `AGENTS.md` first. We are starting **Phase N only**. Follow §0. Inspect the project, read `docs/PROGRESS.md`, then propose a concise plan (files, dependencies and why, routes, components, endpoints, risks, unresolved decisions). Do not write or modify any file until I approve. After approval, implement only the approved scope, run the quality gates, and tell me which screens to compare visually.

---

## 14. Quality gates

```
npm run lint
npm run typecheck
npm run build
npm run test       # Vitest, utils only
npm run e2e        # Playwright, from Phase 2 onward; only the flows touched in this phase
```

The exact script names must exist in `package.json`. If the repository uses different script names, inspect the existing scripts and document the actual commands in `PROGRESS.md`; do not invent scripts or silently switch package managers. Keep `package-lock.json` committed and do not create `pnpm-lock.yaml` or another competing lockfile.
Also: no hard-coded colors/hex, no direct `fetch` in components, no tokens in JS-accessible storage (grep for `localStorage`/`sessionStorage`), every list has loading/empty/error states.

### Testing scope (keep it light)

- **Vitest:** `formatMoney`, date helpers, error normalisation, `errorMessages` coverage for the backend error codes actually present in the verified contract, and isolated BFF refresh/cookie utilities.
- **BFF integration tests:** verify that tokens are never returned to browser JavaScript, cookies have the required flags/path/lifetimes, proxy methods/query/body/headers are preserved (including multipart and idempotency), refresh retries at most once, refresh failure clears the session, and parallel refresh behavior is correct for the actual deployment runtime. Do not claim process-local single-flight is globally coordinated across multiple server instances.
- **Playwright (main flows only):** (1) signup + login + role redirect, (2) customer: add vehicle → request service, (3) admin: approve request → assign mechanic, (4) mechanic completes task, (5) only approved invoice/payment visibility and manual-recording flows supported by the verified backend contract, (6) token expiry recovery.
- Do not write component unit tests for presentational components.

---

## 15. Assumptions and open questions

**Assumptions the agent may use (human can override)**

1. Web only; light theme only; English UI; desktop-first with tablet support.
2. BFF pattern with httpOnly cookies (§5). Tokens never reach browser JS.
3. shadcn/ui is the component base; the designs' look is achieved through tokens, not by abandoning shadcn.
4. Fonts/tokens are extracted from the design images in Phase 1.
5. List state lives in URL search params.
6. The backend repository contains a committed `openapi.json` (reported in backend progress); locate and verify the actual file and ensure the frontend uses the current version. If unavailable or stale, ask.

**Questions to log in `docs/QUESTIONS.md` when reached**

1. How exactly does the backend return tokens after the Google/Facebook OAuth callback (redirect with code, JSON, cookie)? (Phase 2)
2. How does the browser authenticate the Socket.IO connection while tokens are httpOnly? (Phase 8)
3. Mechanic invite acceptance: which endpoint/route does the set-password link use? (Phase 2)
4. Are invoice detail, customer/vehicle/mechanic detail drawers wanted in v1? (before Phase 4/6)
5. Brand assets: is a vector logo available (the design uses a raster badge)? (Phase 1)

---

## 16. Progress and integration tracking

Maintain `docs/PROGRESS.md` as an operational record, not just a phase checklist. For each phase/screen include:

- **Status:** not started / planned / in progress / blocked / implemented / verified.
- **Scope:** screens, routes, and user actions included; explicitly list exclusions.
- **Contract:** verified OpenAPI source/version, endpoint map entries, DTOs and error codes consumed.
- **Files:** important files created or changed (do not dump every generated file).
- **Dependencies:** any added dependency and its one-line justification.
- **Quality gates:** exact commands run and pass/fail results; do not report a gate as passed if it was not run.
- **Visual review:** design image checked, review outcome, and remaining differences.
- **Integration issues:** backend mismatch, missing endpoint/field, authorization ambiguity, or runtime concern; link to `QUESTIONS.md`.
- **Decisions/deviations:** link to `DECISIONS.md`; never silently change scope.

Keep `docs/DECISIONS.md` for approved architectural or visual deviations and `docs/QUESTIONS.md` for unresolved questions/blockers. Keep `docs/API-MAP.md` as the verified screen-to-endpoint contract map. Do not duplicate large logs or paste full OpenAPI content into progress notes.

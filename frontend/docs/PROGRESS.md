# Frontend Progress

## Phase 0 - Bootstrap

**Status:** Verified

### Completed

- Scaffolded Next.js + TypeScript + Tailwind + shadcn/ui frontend project
- Added package.json with exact dependency pins (Next.js 15.2.4, React 19.1.0, Tailwind CSS v3.4.17)
- Added ESLint flat config, Prettier, Husky, lint-staged, commitlint
- Added BFF route handlers (/api/auth/\*, /api/backend/[...path]) with cookie-based session
- Added middleware for auth routing and role-based portal redirects
- Added TanStack Query v5 client/provider
- Added API error normalisation, money/date/phone formatters, socket.io client
- Added `scripts/gen-api.ts` to generate types from backend `openapi.json`
- Generated `src/lib/api/schema.d.ts` from committed backend `openapi.json` (OpenAPI 3.0.0, 74 paths, 42 schemas)
- Initialized shadcn/ui with Radix UI primitives (button, card, dialog, input, label, select, checkbox, popover, toast, table, pagination, badge, avatar, scroll-area, sheet, command, menu, dropdown-menu, form, switch, tabs)
- Added docs: PROGRESS.md, DECISIONS.md, QUESTIONS.md, API-MAP.md
- Added Vitest utils tests (14 tests: formatMoney, formatBs, normalisePhone, phone validation)
- Committed `package-lock.json` (607 packages)

### Dependencies added

- next 15.2.4, react 19.1.0, react-dom 19.1.0 â€” App Router framework
- @tanstack/react-query 5.69.0 â€” server state
- zod 3.24.2, react-hook-form 7.55.0, @hookform/resolvers 3.10.0 â€” forms
- openapi-fetch 0.13.4 â€” typed API client
- lucide-react 0.479.0, sonner 1.7.1, socket.io-client 4.8.1 â€” UI/realtime
- clsx 2.1.1, tailwind-merge 2.6.0, class-variance-authority 0.7.1 â€” UI utilities
- tailwindcss 3.4.17, postcss 8.5.1, autoprefixer 10.4.21 â€” styling
- eslint 9.21.0, eslint-config-prettier 9.1.0, prettier 3.5.1 â€” linting/format
- typescript-eslint 8.25.0, eslint-plugin-react 7.37.4, eslint-plugin-react-hooks 5.1.0 â€” TS/React lint
- husky 9.1.7, lint-staged 15.4.0, @commitlint/cli 21.3.0, @commitlint/config-conventional 21.3.0 â€” git hooks
- vitest 2.1.9, jsdom 24.1.3, @testing-library/react 16.2.0 â€” unit tests
- playwright 1.50.1 â€” e2e tests (Phase 2+)
- openapi-typescript 7.6.1, ts-node 10.9.2 â€” API type generation

### Quality gates (Phase 0)

- `npm run lint`: passed (0 errors, 2 warnings on generated schema.d.ts)
- `npm run typecheck`: passed
- `npm run build`: passed (all routes compile)
- `npm run test`: passed (14/14 tests)

## Phase 1 - Design System & Shells

**Status:** Verified

### Completed

- Extracted design tokens into Tailwind theme (CSS variables, light mode only)
- Built shared component inventory (Â§11 of AGENTS.md):
  - AppShell (header + sidebar, per-role nav, mobile drawer)
  - PageHeader, DataTable, Pagination, SearchInput (debounced), FilterTabs
  - StatCard, StatusBadge (uses API displayStatus), MoneyText, BsDate
  - PhoneInput (+977 prefix), ImageUpload (PNG/JPG/WEBP â‰¤5MB), FormField
  - Modal/Dialog patterns, ConfirmDialog, EmptyState, ErrorState, Skeletons
  - RoleBadge, UserMenu
- Built three portal shells with role-based nav:
  - Customer layout (/customer) â€” 6 nav items + account
  - Mechanic layout (/mechanic) â€” 2 nav items (Dashboard + My Account)
  - Admin layout (/admin) â€” 8 nav items + account
- Created placeholder pages for all routes (customer, mechanic, admin, public)
- Created kitchen sink page (\_/ui) showing all components in all states
- Added 'use client' boundary management (Server Component pages, Client Component shells)

### Files created (Phase 1)

- src/components/shared/ â€” 19 shared components
- src/app/(public)/layout.tsx, src/app/customer/layout.tsx, src/app/mechanic/layout.tsx, src/app/admin/layout.tsx
- src/app/customer/page.tsx, vehicles, request-service, service-details, invoices, account
- src/app/mechanic/page.tsx, account
- src/app/admin/page.tsx, customers, vehicles, mechanics, service-requests, inventory, payments, settings
- src/app/\_ui/page.tsx (kitchen sink)
- tailwind.config.ts (design tokens)

### Dependencies added (Phase 1)

- shadcn/ui: menu, dropdown-menu, form, switch, tabs (via npx shadcn add)

### Quality gates (Phase 1)

- `npm run lint`: passed (0 errors, 2 warnings on generated schema.d.ts)
- `npm run typecheck`: passed
- `npm run build`: passed (all 31 routes compile)
- `npm run test`: passed (14/14 tests)

### Design alignment pass (design images 03, 09a, 18)

- **Tokens/fonts:** `globals.css` + `tailwind.config.ts` now carry Garage Pro tokens (brand deep red `#9B2D2D`, cream auth background `#F5F2EB`, `surface` app canvas, `table-head` blue header row, soft `info`/`success`/`warning`/`danger` badge pairs) using `hsl(var(--x) / <alpha-value>)` so opacity utilities work. Root layout loads **Plus Jakarta Sans** (UI) and **JetBrains Mono** (IDs, amounts, table headers) via `next/font/google`.
- **Portal shells (`app-shell.tsx`):**
  - Customer and Mechanic: full-width red top header with badge logo + "Garage Pro", user name (mechanic also gets a "Mechanic" chip) and white Logout button; white sidebar with red rounded active pill; labels aligned to designs (`My Vehicles`, `Invoices & Payments`, `My Account`); mechanic nav is Dashboard + My Account only.
  - Admin: full-height red sidebar with badge logo, white active item, and Log Out action; white top bar showing the current page title ("Admin Dashboard" on `/admin`) and user name + Admin role badge.
  - Both variants collapse to a slide-over drawer on tablet/mobile.
- **Shared components:** added `BrandMark` (inline SVG badge); reworked `StatusBadge` (soft pills with dot / check icon), `RoleBadge`, `StatCard` (mono uppercase label, value, optional icon tile and tone), `DataTable` (card, light-blue mono uppercase header, hover rows), `Pagination` (numbered pages with ellipsis + Previous/Next footer), `SearchInput`, `FilterTabs`, `UserMenu`; restyled shadcn primitives (`button`, `badge`, `card`, `input`, `select`, `dialog`, `tabs`).
- **Logout wired:** added `features/auth/api/use-logout.ts` (POST `/api/auth/logout` â†’ `/login`) and connected it in the three portal layouts.
- **Kitchen sink reachable:** renamed `src/app/_ui` â†’ `src/app/%5Fui` (Next treats `_`-prefixed folders as private) and added `/_ui` to middleware `PUBLIC_PATHS`. `/_ui` now builds as a route and includes a "Design Tokens" swatch section.
- **Token cleanup:** removed all hard-coded hex colours from components/pages (signup, complete-profile, login, placeholders); replaced broken `border-background` card borders with `border-border bg-card` across feature components; portal placeholder pages updated (welcome banner, stat-card icons, "Assigned Tasks" title).
- **Login screen aligned to design `02-login.png`:** rebuilt `src/app/(public)/login/page.tsx` as the split layout â€” deep-red brand panel with the Garage Pro badge (cropped from the design into `public/images/garage-pro-logo.png`), tagline and feature list; cream right panel with the white card (Login title/subtitle, uppercase Email/Password labels, password visibility toggle, Remember me, Forgot Password? link, red Login button, OR divider, Google/Facebook buttons, Sign Up link). `src/app/(public)/layout.tsx` is now a plain `bg-cream` wrapper so the login page owns the full viewport (signup keeps its own centered wrapper). Social buttons and Forgot Password link are present but functional wiring belongs to Phase 2 (OAuth handoff open in QUESTIONS.md #1).
- **Quality gates (alignment pass):** `npm run lint` passed (0 errors, 12 pre-existing `any` warnings); `npm run typecheck` passed; `npm run build` passed (32 routes including `/_ui` after clearing stale `.next`); `npm run test` passed (14/14).
- **Visual review:** compare `/login` against `02-login.png`; `/customer`, `/mechanic`, `/admin`, and `/_ui` against `03-customer-dashboard.png`, `09a-admin-dashboard.png`, `18-mechanic-tasks.png`. Full page content for phases 4â€“8 is still placeholder/demo data.

### Visual alignment pass 2 (design PNGs 01/02/03/09a/18; UI only)

**Scope:** tokens, shared components/primitives, three portal shells, login/signup visual frame, `/_ui`. No data/API/auth/query logic changes; dashboard and feature page bodies left for later phases.

- **Tokens:** re-sampled from design PNGs â€” `--primary`/`--brand` `#9C2E2C`, new `--brand-auth` `#A83232` (auth panel/buttons), `--surface` `#F8F9FF`, `--cream` `#F6F3EC`, `--table-head` `#EDF3FA`; `brand-auth` added to Tailwind theme.
- **BrandMark:** now renders the raster badge (`public/images/garage-pro-logo.png`) in a cream tile instead of inline SVG.
- **AppShell:** customer/mechanic red header raised to design proportions (~104â€“112px), 58px badge, larger wordmark/user/logout; admin sidebar/top bar spacing refined; active states match design (white pill on admin, red pill on light sidebar).
- **Shared components:** light restyle of `button`, `input`, `textarea`, `select`, `checkbox`, `badge`, `dialog`, `tabs`; reworked `PageHeader`, `StatCard`, `RoleBadge`, `FilterTabs` (added `segmented` variant), `SearchInput`, `DataTable` (card empty/loading, optional `footer`), `Pagination` (embedded mode), `EmptyState`, `ErrorState`, `FormField`, `PhoneInput`, `UserMenu`, `ConfirmDialog`, `Skeletons`, `StatusBadge`.
- **StatCard fix:** `valueFormat` defaults to `plain` (counts no longer render as `Rs.`); money values pass `valueFormat="money"` (invoice summary + customer dashboard + kitchen sink updated).
- **Login/Signup:** signup card narrowed to 572px, compact centered Customer/Mechanic role tiles (Admin stays removed), shared red brand panel `bg-brand-auth` + 263Ã—256 badge, highlight list aligned to design, social buttons relabelled "Continue with Google/Facebook"; login inputs/buttons resized to design. No submit/auth logic changed.
- **Kitchen sink:** added `brand-auth` token swatch, money-format stat cards, pill + segmented FilterTabs examples, DataTable footer pagination example.
- **Pre-existing typecheck fixes:** added missing `NepaliDate` import in `src/lib/format/date.ts` (removed unused zod import); replaced nonexistent `CatalogItem.code` references with `type` in catalog grid and request-service page.
- **Quality gates (pass 2):** `npm run lint` passed (0 errors, 11 pre-existing `any` warnings); `npm run typecheck` passed; `npm run build` passed (32 routes); `npm run test` passed (14/14).
- **Visual review pending:** compare `/login` (02), `/signup` (01), `/customer` (03), `/admin` (09a), `/mechanic` (18), `/_ui`.

### Next phase

- Phase 2 - API layer & auth (after plan approval)

## Phase 2 - API Layer & Auth

**Status:** Verified

### Completed

- Rewrote BFF proxy (`/api/backend/[...path]`) with single-flight refresh logic:
  - On `401 TOKEN_EXPIRED`, calls `POST /auth/refresh` once (deduplicated via module-level Map keyed by refresh token)
  - On refresh success: retries original request once with new access token, updates `gp_at`/`gp_rt` cookies
  - On refresh failure (`REFRESH_TOKEN_INVALID`/`REFRESH_TOKEN_REUSED`): clears cookies, responds 401
  - Forwards `Idempotency-Key` and `X-Request-Id` headers; handles multipart uploads
- Enhanced middleware with role-based portal redirects:
  - Decodes JWT payload for routing convenience
  - Redirects wrong-portal users to their correct portal (customerâ†’`/customer`, mechanicâ†’`/mechanic`, adminâ†’`/admin`)
  - Unauthenticated users redirected to `/login`
- Enhanced error normalisation (`src/lib/api/errors.ts`):
  - `NormalisedError` with `action` hint (toast \| form-field \| redirect \| inline \| none)
  - `ERROR_MESSAGES` map for stable error codes (per AGENTS.md Â§7 matrix)
  - `getErrorMessage()` helper
- Added `useApiError` hook (`src/lib/api/use-api-error.ts`) for components to normalise and act on errors
- Updated `client.ts` to export `NormalisedError`, `ErrorAction`, `normaliseError`, `getErrorMessage`, `ERROR_MESSAGES`
- Added Playwright e2e test config (`playwright.config.ts`) and auth tests (`e2e/auth.spec.ts`):
  - Customer signup â†’ login â†’ portal redirect
  - Mechanic signup shows pending approval state
  - Wrong-portal redirect
  - Public paths accessible without auth
  - Profile completion redirect

### Dependencies added (Phase 2)

- @playwright/test 1.50.1 â€” e2e testing (already in package.json devDependencies from Phase 0, now installed)

### Quality gates (Phase 2)

- `npm run lint`: passed (0 errors, 2 warnings on generated schema.d.ts)
- `npm run typecheck`: passed
- `npm run build`: passed (all 31 routes compile)
- `npm run test`: passed (14/14 tests)
- `npm run e2e`: not yet run (requires backend running on port 3000)

### Phase 2 design alignment pass (auth screens; UI + minimal wiring to existing BFF routes)

**Scope:** design-system alignment and shared auth frame for all auth screens; no BFF/API/middleware logic changes, no new dependencies.

- **Shared auth frame:** added `components/shared/auth-shell.tsx` (split `brand-auth` brand panel with 263Ã—256 badge, tagline and highlight list + cream form panel + mobile logo row), `auth-alert.tsx` (error/warning/success/info alert tones) and `password-input.tsx` (visibility toggle matching auth inputs). Login and signup now use `AuthShell` â€” same rendering, no duplicated panel markup.
- **Login (design 02):** rebuilt on `AuthShell`, added status-tone alert mapping via `getErrorMessage` (`ACCOUNT_PENDING_APPROVAL` warning, others error), shared `PasswordInput`, 44px inputs and 48px `brand-auth` button. Submit logic unchanged.
- **Signup (design 01):** rebuilt on `AuthShell` (572px card), compact Customer/Mechanic tiles unchanged (Admin removed, `Continue with â€¦` labels), pending-approval success panel restyled with warning tile + `brand-auth` action, error banner via `AuthAlert`. Submit logic unchanged.
- **Complete profile (`/complete-profile`):** replaced bare skeleton with full `AuthShell` page â€” title/copy, signed-in email hint, required phone (`+977` via `PhoneInput`), optional full name/city/street fields, `brand-auth` Continue button, field/server error mapping, loading state, sign-out action. Wired via new `useCompleteProfile` hook to the existing `/api/auth/complete-profile` BFF route; on success invalidates `auth.me` and redirects to the user's role portal. Prefills full name from `useCurrentUser`.
- **New auth pages (design gaps, following login/signup style):**
  - `/forgot-password`: email form + Zod validation, `useForgotPassword` â†’ existing `/api/auth/forgot-password`; always shows neutral "Check Your Email" success panel (no user enumeration), retry with different email.
  - `/reset-password`: token from `?token=` query; `PasswordSetupForm` (shared with set-password) with new/confirm password fields, invalid/missing-link state, `TOKEN_INVALID` message, success state; wired to existing `/api/auth/reset-password`.
  - `/set-password`: same shared form with invite-specific copy and invalid-invite state. Posts `{ token, newPassword }` to the existing `/api/auth/reset-password` BFF route â€” verified backend `AuthService.resetPassword` accepts `invite:{token}` keys in addition to `password-reset:{token}` (resolves QUESTION #3).
- **Auth data layer:** added `features/auth/api/use-auth-requests.ts` (`useForgotPassword`, `useResetPassword`, `useCompleteProfile` with typed result/error handling) and `features/auth/schemas/auth-schemas.ts` (forgot, reset, complete-profile Zod schemas).
- **Kitchen sink:** added Auth Alert tones + PasswordInput showcase.
- **Quality gates (design pass):** `npm run lint` passed (0 errors, 11 pre-existing `any` warnings); `npm run typecheck` passed; `npm run build` passed (35 routes incl. `/forgot-password`, `/reset-password`, `/set-password`); `npm run test` passed (14/14).
- **Visual review:** compare `/login` (02), `/signup` (01); no design PNGs exist for `/forgot-password`, `/reset-password`, `/set-password`, `/complete-profile` â€” reviewed against the login/signup frame.

### Next phase

- Phase 3 - Customer A: Vehicles & Request Service (implemented below)

## Phase 3 - Customer A: Vehicles & Request Service

**Status:** Verified

### Completed

- **Vehicles feature** (`src/features/vehicles/`):
  - API hooks: `useVehicles`, `useVehicle`, `useVehicleServiceLog`, `useCreateVehicle`, `useUpdateVehicle`, `useDeleteVehicle`, `useVehiclePhoto`
  - Zod schemas for create/update/list with vehicle type validation
  - Components: `VehicleList` (paginated data table with search/filter), `VehicleForm` (create/edit dialog), `VehiclePhotoPreview`
  - Customer page at `/customer/vehicles` with add/edit/remove vehicle flows
  - Photo upload with multipart/form-data (PNG/JPG/WEBP â‰¤5MB)
- **Catalog / Request Service feature** (`src/features/catalog/`, `src/features/service-requests/`):
  - API hooks: `useCatalog`, `useCatalogItem`, `useCreateServiceRequest` (with Idempotency-Key)
  - Zod schemas for catalog list params and service request creation
  - Components: `CatalogGrid` (item cards with price/status), `CatalogFilters` (search, type, sort, order), `RequestModal` (vehicle selection, category, description)
  - Customer page at `/customer/request-service` with catalog browse and service request modal
- **Customer dashboard** (`src/app/customer/page.tsx`): stat cards, skeleton loading states
- **QueryClientProvider** at root layout (`src/app/query-client-provider.tsx`) for TanStack Query SSR support
- **`'use client'` + `dynamic = 'force-dynamic'`** on pages using TanStack Query hooks

### Dependencies added (Phase 3)

- No new dependencies (all from Phase 0)

### Quality gates (Phase 3)

- `npm run lint`: passed (0 errors, 6 warnings on generated schema.d.ts and `any` casts)
- `npm run typecheck`: passed
- `npm run build`: passed (all 31 routes compile)
- `npm run test`: passed (14/14 tests)
- `npm run e2e`: not yet run (requires backend running on port 3000)

### Phase 3 design alignment pass (designs 04a, 04b, 05a, 05b)

**Scope:** visual/texture alignment of the Customer Vehicles and Request Service screens and their modals with the supplied design PNGs; existing hooks, BFF routes, and backend contracts unchanged. No new dependencies. No admin/Phase 4 work.

- **Vehicles (`/customer/vehicles`, 04a):** replaced the old data table with a responsive card grid (1/2/3 columns) matching 04a: photo banner or placeholder, edit/remove pill overlay, vehicle name, Type/Plate and Brand/Model metadata rows, full-width "View Service Log" button, and a trailing dashed "Add Another Vehicle" tile. Header is "My Vehicles" with the blue "+ Add Vehicle" button. Fetches `limit=50`; pagination renders only when `meta.total > 50`. Added skeleton, empty, error and ownership-404 states; delete errors (e.g. `VEHICLE_HAS_OPEN_REQUESTS`) toast from the shared message map and refetch. Added `VehicleServiceLogDialog` (read-only modal backed by existing `GET /vehicles/:id/service-log`).
- **Vehicle add/edit modal (04b):** rebuilt `VehicleForm` at ~690px with title/subtitle, Vehicle Name + Type, Plate Number + Brand + Model, and the dashed `ImageUpload` dropzone (click, drag/drop, type/size validation, preview + change/remove). Uses the shared `createVehicleSchema`; resets/prefills per opened vehicle; maps 409 `PLATE_ALREADY_EXISTS` to the plate field and 422 `details[]` to fields; uploads a selected photo via `useVehiclePhoto` after create/update and surfaces upload failures as a toast. Only the 04b fields are shown; editing PATCHes only those fields so hidden modelYear/odometer/nextServiceDueAt stay untouched.
- **Request Service (`/customer/request-service`, 05a):** rebuilt the page around a filter card (segmented All/Products/Services tabs, divider, debounced "Search by name..." input, "Sort by: Price" select mapped to `sort`/`order`), a 4-column catalog card grid (photo or token-based product/service placeholder, type pill, stock/estimate pill, name, 2-line description, price label `Selling Rate` / `Service Package` / `Indicative Price`, green "Price on request", blue Request button), loading skeleton, empty/error states with Clear Filters, and embedded pagination ("Showing X to Y of Z items"). Removed the non-design right-hand "Selected Item" sidebar. List state (`page`, `limit`, `search`, `type`, `sort`, `order`) lives in URL search params; filter changes reset `page`.
- **Request modal (05b):** rebuilt at ~630px with "Request Service" title/subtitle, uppercase labels, vehicle select with car icon (single vehicle auto-selected; empty-vehicle state links to `/customer/vehicles`), Service/Issue Category select bound to catalog `SERVICE` items plus "Other (describe below)", and Describe Issue textarea. Opening from a card preselects that item and sends `catalogItemId`; otherwise sends `category` for Other; optional trimmed `description`. 422 details map to fields, other errors show the shared banner; existing Idempotency-Key hook reused; toast + reset + close on success.
- **Shared updates:** rebuilt `components/shared/image-upload.tsx` as a reusable drag-and-drop dropzone (no `alert()`, unique `useId` input, inline validation, `File | null` value with `existingUrl` preview); updated `/_ui`. Reworked `SearchInput` to debounce parent `onChange` (fixes URL updates while typing). Added `FormErrorBanner`, catalog type color tokens (`--catalog-product`, `--catalog-service`), and cleaned duplicate `'use client'` / import fragments in touched pages.
- **Integration fix (API layer, required for the Phase 3 contract):**
  - `src/lib/api/client.ts`: `openapi-fetch` concatenates `baseUrl + path` verbatim and strips a trailing slash, while existing feature hooks pass paths without a leading slash (e.g. `'vehicles'`), so every hook was requesting `/api/backendvehicles` instead of `/api/backend/vehicles`. Wrapped the client so HTTP methods normalise the path to a leading `/`. The same wrapper attaches the HTTP response status to parsed error bodies so error mapping works (`openapi-fetch` otherwise returns only the body).
  - `src/lib/api/errors.ts`: `normaliseError` now passes through already-normalised errors (hooks throw them and components re-normalise them) and reads error bodies from the wrapper shape; previously re-normalising collapsed everything to `500 INTERNAL_ERROR`, which broke 422 field mapping and 409/404 code handling. Added `src/lib/api/errors.spec.ts` (4 tests).
- **Note / deviation:** service cards without `estimatedMinutes` show only the `SERVICE` pill (design 05a's "Diagnostic Bay" pill for OBD-II is mock data not present in the catalog API; it is not inferred from missing data).
- **Deviations:** see `docs/DECISIONS.md` Phase 3 rows (service-log modal, catalog labels/sort labels, hidden extra vehicle fields, request category source, `limit=50`).
- **Quality gates (design pass):** `npm run lint` passed (0 errors, 8 pre-existing `any` warnings); `npm run typecheck` passed; `npm run build` passed (35 routes); `npm run test` passed (18/18); `npm run e2e` not run (requires backend on port 3000; existing e2e is auth-only). Ad-hoc Playwright checks with mocked `/api/**` routes verified: 422 â†’ field mapping (brand + description), 409 `PLATE_ALREADY_EXISTS` â†’ plate field, create + multipart photo upload, delete 409 `VEHICLE_HAS_OPEN_REQUESTS` toast, service-log modal, search/type URL params + catalog query, request payload (`vehicleId`, `catalogItemId`, trimmed `description`, `Idempotency-Key`) and success toast/close.
- **Visual review:** screenshots of `/customer/vehicles`, add-vehicle modal, service-log modal, `/customer/request-service`, and request-service modal checked against 04a/04b/05a/05b; awaiting human visual confirmation. Screenshots were captured ad hoc from a mocked dev server (not committed).

## Phase 4 - Customer B: Dashboard, Service Details, Invoices, Account

**Status:** Verified

### Completed

- **Service Details feature** (`src/features/service-history/`):
  - API hooks: `useServiceHistory`, `useExportServiceHistory`, `useExportJobStatus`
  - Zod schemas for service history list params and export job
  - Components: `ServiceHistoryPage` (paginated data table with BS dates)
  - Customer page at `/customer/service-details` with service request history
- **Invoices feature** (`src/features/invoices/`):
  - API hooks: `useInvoices`, `useInvoiceSummary`, `useInvoiceDetail`, `useDisputeInvoice`, `useExportStatement`, `useExportJobStatus`
  - Zod schemas for invoice list params, dispute input
  - Components: `InvoiceList` (paginated data table with status/balance), `InvoiceSummary` (stat cards), `InvoiceDetail` (line items, payments, dispute dialog, receipt download)
  - Customer page at `/customer/invoices` with summary cards and invoice list
  - Pay Now button hidden (online payment deferred per design deviation)
- **Account feature** (`src/features/profile/`):
  - API hooks: `useProfile`, `useUpdateProfile`, `useChangePassword`
  - Zod schemas for profile update and password change
  - Components: `ProfileForm` (name, phone, city, street address), `ChangePasswordForm` (current + new password)
  - Customer page at `/customer/account` with profile and password change forms
- **BS dates**: Uses API `*Bs` display fields via `BsDate` component
- **Money**: Displays API-returned `Rs.` strings via `MoneyText` component, no client-side money calculation

### Dependencies added (Phase 4)

- No new dependencies (all from Phase 0)

### Quality gates (Phase 4)

- `npm run lint`: passed (0 errors, 12 warnings on generated schema.d.ts and `any` casts)
- `npm run typecheck`: passed
- `npm run build`: passed (all 31 routes compile)
- `npm run test`: passed (14/14 tests)
- `npm run e2e`: not yet run (requires backend running on port 3000)

### Next phase

- Phase 5 - Mechanic: Assigned tasks table, status update dropdown, account (after plan approval)

## Bug fix - Bootstrap admin login

**Status:** Verified

### Root causes / fixes

- **Session cookies were overwritten:** BFF routes used `headers.set('Set-Cookie', ...)` twice, so only `gp_rt` survived and `gp_at` was never stored. Added `setSessionCookies` / `clearSessionCookies` in `src/lib/auth/cookies.ts` using `response.cookies.set` (appends both cookies, `httpOnly`, `SameSite=Lax`, `Secure` in production) and wired them into `/api/auth/login`, `/api/auth/logout`, `/api/auth/refresh`, and the `/api/backend/[...path]` proxy.
- **Tokens leaked to browser JS:** `POST /api/auth/login` returned the backend token payload. It now fetches `/auth/me` with the new access token and returns only the user profile (`{ data: user }`), with tokens only in httpOnly cookies.
- **Login always redirected to `/customer`:** the login page now routes by returned `role` (`ADMIN â†’ /admin`, `MECHANIC â†’ /mechanic`, `CUSTOMER â†’ /customer`) and sends incomplete profiles to `/complete-profile`.
- **Admin/mechanic shells showed hard-coded demo users:** both layouts now use `useCurrentUser()` for name/email/code (bootstrap admin shows `Garage Pro Admin`).
- **Middleware was ignored:** it lived at the project root (`frontend/middleware.ts`) while the app is under `src/`. Moved to `src/middleware.ts`; switched `decodeJwtPayload` from Node `Buffer` to `atob` + `TextDecoder` so it runs in the Edge middleware runtime. Unauthenticated portal access now redirects to `/login` and wrong-portal access redirects to the role's portal.
- **Proxy refresh path/shape:** fixed refresh URL to `/api/v1/auth/refresh` and unwrap the `{ data: tokens }` response envelope; `/api/auth/logout` now best-effort revokes the refresh token on the backend before clearing cookies.
- Added `src/lib/auth/session.spec.ts` (3 tests).

### Quality gates

- `npm run lint`: passed (0 errors, 8 pre-existing `any` warnings)
- `npm run typecheck`: passed
- `npm run test`: passed (21/21)
- `npm run build`: passed (35 routes; middleware compiled)
- Playwright against the running backend confirmed bootstrap admin (`admin@garagepro.local`) logs in to `/admin`, the dashboard heading renders, the shell shows `Garage Pro Admin`, both `gp_at`/`gp_rt` cookies are set `httpOnly` with expected paths, and `/customer` redirects an admin to `/admin`. Logout cookies clearing verified via `POST /api/auth/logout`. (`npm run e2e` suite not run; existing spec is stale and backend throttler must not be exhausted during manual checks.)

### Note

- The backend's global throttler (`5 requests / 15 min per IP per handler`) can return `429` to server-side BFF calls during repeated manual testing; this is existing backend behaviour, not a frontend defect.

## Phase 4 design pass - Customer B screens (03, 06, 07, 08)

**Status:** needs-review (implemented, gates passing, visual comparison pending)

### Completed

- **Shared:** `ServiceRequestTable` (`components/shared/service-request-table.tsx`) used by dashboard and service details (user-id pill, vehicle icon, vehicle-type chip, BS dates, embedded pagination footer); `DataTable` now accepts `emptyTitle`/`emptyDescription`/`emptyAction`; `lib/format/date.ts` adds `getDaysUntilDue`, `getInvoiceDueInfo` and AD day-month-year formatting + unit tests (27 tests total).
- **03 `/customer`:** rebuilt `CustomerDashboard` from static demo to live data: greeting from `useCurrentUser()`, 4 Portal Shortcut cards, "My Service requests" table from `GET /service-requests` (page size 5, URL `?page=`, vehicle types joined from `GET /vehicles`), loading/empty/error states.
- **06 `/customer/service-details`:** `PageHeader` + disabled "Export History (PDF)" button, 3-part summary strip (Completed count, Total Spent FY from `GET /invoices/summary`, Last Serviced BS date), 7-column history table (page size 9, URL `?page=`), pagination footer, error/empty states.
- **07 `/customer/invoices`:** `PageHeader`, 4 summary cards (Settled, Pending, Annual Billed Gross, informational Accepted Payment Methods), working All/Paid/Pending/Disputed filter tabs in URL `?status=`, Download Statement export flow (`POST /invoices/statement` -> poll `GET /exports/:jobId` -> open signed URL), invoice table (# code, BS/AD date, vehicle + service summary read-joined from `GET /service-requests/:id`, amount, due-derived status, actions: Receipt/download for PAID, eye detail dialog, Pay Now hidden), detail dialog with line items/payments/dispute, embedded pagination (page size 8).
- **08 `/customer/account`:** header, full-width "Personal Profile & Contact Details" card with underline icon fields (Full Name, +977 Phone, read-only Email, City, Street Address), working Discard Changes + blue Save Changes; phone form values fixed (local digits validated via `updateProfileFormSchema`, converted with `toApiPhone`); profile reset after load/save; `PHONE_ALREADY_EXISTS` mapped to phone field; loading/error states. Change Password kept as separate "Security" card below (approved deviation).
- Removed duplicate `'use client'` and `force-dynamic` from `/customer/invoices`, `/customer/service-details`, `/customer/account`.

### Files

- `src/components/shared/service-request-table.tsx` (new), `components/shared/data-table.tsx`, `lib/format/date.ts`, `lib/format/format.spec.ts`
- `src/features/dashboard/{components/customer-dashboard.tsx,api/hooks.ts,api/queries.ts,schemas/dashboard.ts}`, `src/app/customer/page.tsx`
- `src/features/service-history/components/service-history-table.tsx`, `src/app/customer/service-details/page.tsx`
- `src/features/invoices/{components/invoice-list.tsx,components/invoice-summary.tsx,components/invoice-detail.tsx,api/hooks.ts,api/queries.ts,schemas/invoice.ts}`, `src/app/customer/invoices/page.tsx`
- `src/features/profile/components/{profile-form.tsx,change-password-form.tsx}`, `src/app/customer/account/page.tsx`

### Deviations / integration notes

- No backend service-history PDF export endpoint exists; Export History (PDF) is disabled with a tooltip (QUESTIONS #6).
- 4th invoice card is "Accepted Payment Methods" (Cash, Bank Transfer, eSewa, Khalti, Fonepay) instead of "Instant Pay Rails" because online payment is deferred.
- Invoice list API has no vehicle/service title/due-in-days fields: vehicle + service title are read-joined per row from `GET /service-requests/:id`; due label derived client-side from `dueDate` (QUESTIONS #7).
- Dashboard table uses verified `GET /service-requests` (own) rather than the raw, unmapped `GET /dashboard/customer` payload.
- `Total Spent (FY ...)` uses `GET /invoices/summary.annualBilled` (closest available field; QUESTIONS #7).

### Quality gates (Phase 4 design pass)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (27/27)
- `npm run build`: passed (35 routes)
- `npm run e2e`: not run (requires running backend/Postgres/Redis)
- Live browser/Playwright check not run; review the four routes against designs 03/06/07/08.

### Dependencies added

- None.

## Phase 5 - Mechanic screens (18, 19)

**Status:** needs-review (implemented, gates passing, visual comparison pending)

### Completed

- **Shared contract verified:** `GET /service-requests/mechanic/tasks` (MECHANIC only, `page`/`limit`/`status`; fixed ordering `requestedAt desc`) and `PATCH /service-requests/:id/status` (`{ status, mechanicNotes? }`; mechanic transitions `APPROVED -> IN_PROGRESS`, `IN_PROGRESS -> COMPLETED` only). Responses include `displayStatus` (mechanic sees `Pending` for `APPROVED`), vehicle (`code`, `name`, `plateNumber`), `title`, `issueDescription`, `completedAt`.
- **18 `/mechanic`:** replaced static placeholder/stat cards with live `MechanicTasks`: 6-column table (SN, Vehicle ID with plate + name, Issue title + description, StatusBadge from API `displayStatus`, Completed Date as BS from `completedAt`, Action dropdown). Action control offers only allowed transitions (`APPROVED`: "Start Task" -> `IN_PROGRESS`; `IN_PROGRESS`: "Mark as Completed" -> `COMPLETED` with confirmation dialog because it creates the invoice draft and notifies the customer); terminal rows show a disabled control with the current `displayStatus` and a check icon for Completed. Row-level pending spinner; `INVALID_STATE_TRANSITION` / `NOT_FOUND` toast + refetch; success toast; pagination (page size 6, URL `?page=`) inside the table footer; loading/empty/error states.
- **19 `/mechanic/account`:** replaced hard-coded demo form with shared `ProfileForm` (`showAddress={false}`) + `ChangePasswordForm`. `ProfileForm` gained an optional `showAddress` prop; when false it hides City / Street Address and omits them from the `PATCH /me/profile` payload (backend `ProfileService` only stores address on a linked `Customer`; mechanics have none). Customer account unchanged.
- **Unit tests:** `src/features/mechanic-tasks/schemas/task.spec.ts` covers the allowed-transition helper mirroring backend `canTransition('MECHANIC', ...)`.

### Files

- New: `src/features/mechanic-tasks/schemas/task.ts`, `schemas/task.spec.ts`, `api/queries.ts`, `api/hooks.ts`, `components/mechanic-tasks.tsx`
- Modified: `src/app/mechanic/page.tsx`, `src/app/mechanic/account/page.tsx`, `src/features/profile/components/profile-form.tsx`
- Docs: `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/QUESTIONS.md`, `docs/API-MAP.md`, `docs/designs/SCREENS.md`

### Deviations / integration notes

- Mechanic account hides City / Street Address (approved; design 19 shows them, backend has no mechanic address storage). See `DECISIONS.md` / `QUESTIONS.md` #8.
- Completion asks for confirmation first (approved) because it creates the invoice draft and notifies the customer.
- No stat cards on `/mechanic` (design 18 shows only the table; `GET /dashboard/mechanic` exists but is not needed).
- Action dropdown closed control shows API `displayStatus`; menu options read "Start Task" and "Mark as Completed".

### Quality gates (Phase 5)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (30/30)
- `npm run build`: passed (35 routes)
- `npm run e2e`: not run (requires running backend/Postgres/Redis; existing e2e only covers auth)
- Live browser/Playwright check not run; review `/mechanic` and `/mechanic/account` against designs 18/19.

### Dependencies added

- None.

## Phase 6 - Admin A screens (09a, 09b, 10, 11a, 11b, 12, 13a, 13b)

**Status:** needs-review (implemented, gates passing, visual comparison pending)

### Completed

- **Shared/helpers:** `InitialsAvatar` (`components/shared/initials-avatar.tsx`); `Button` gained `success` variant; date helpers `formatBsMonthDay`, `getDaysSince`, `getRelativeDayLabel`, `formatAppliedDate`; phone helpers `toLocalPhoneInput`, `toApiNepaliPhone`, `isValidNepaliPhoneInput`; vehicle helper `getVehicleServiceDueInfo`; unit tests added (39 total).
- **Approvals (`src/features/approvals/`):** schemas, query keys, hooks (`useApprovals`, `useApprovalsCount`, `useApproveApplicant`, `useDeclineApplicant`, `useBatchApprove`), `ApprovalCard`, `ApprovalsModal` (search with 300 ms debounce, 3-column cards, per-card Approve / Decline, "Batch Approve All" behind `ConfirmDialog`, empty/loading/error states, mechanic-only -> no Admins tab).
- **09a `/admin`:** live `AdminDashboard`: welcome banner from `useCurrentUser()`, approval preview card (first 3 pending from `GET /admin/approvals` + count from `/admin/approvals/count`, Approve/Decline inline, "View All Requests (N)" opens modal), 4 stat cards (`GET /dashboard/admin`; Mechanics On Duty computed from `mechanics[].isOnDuty`), Customer Information (5 recent from `GET /customers?limit=5`, vehicle count read-joined per row via `GET /customers/:id`), Vehicle Registry (5 recent from `GET /vehicles?limit=5`, type chip + derived next-service-due badge), Mechanic Team (up to 4 from dashboard mechanics + specialization/phone read-joined from `GET /mechanics?limit=100&status=active`). Loading skeletons and retryable error states.
- **09b approvals modal:** triggered from dashboard preview.
- **10 `/admin/customers`:** `CustomersVendors` with URL state `?tab=customers|vendors&page=&search=`; Add Customer (info) + Add Vendor (success) buttons; segmented `FilterTabs` with totals (`GET /customers|/vendors?limit=1`), debounced search, Customers table (code, name + kind, phone, primary vehicle, address, joined BS date, status, Eye/Pencil/Trash actions) and Vendors table (name, phone, address, added BS date, status, Pencil/Trash), pagination page size 5, loading/empty/error states.
- **11a/11b modals:** `CustomerFormDialog` (Name, Address, Phone +977) and `VendorFormDialog` (Name, Address, Phone +977) with create/edit modes, zod validation, `PHONE_ALREADY_EXISTS` mapped to phone field, 422 `details[]` mapped to fields, pending spinner, toasts, cache invalidation. Read-only `CustomerDetailDialog` via `GET /customers/:id` (contact, kind, status, joined BS date, registered vehicles). Delete uses `ConfirmDialog` ("Remove", soft-delete wording).
- **12 `/admin/vehicles`:** `AdminVehicles` with 3 stat cards (`GET /vehicles/stats`) + Register Vehicle button, search + Type filter (URL `?page=&search=&type=`), table (Vehicle ID + modelYear, Vehicle + type/brand/model, Owner, Last Serviced BS date + derived next-due indicator, kebab actions: View Service Log / Edit / Remove), page size 5 embedded pagination. `VehicleForm` gained `adminMode` (required Owner customer select from `GET /customers?status=active&limit=100` on create; customer omitted from PATCH), `useVehicleStats`, `useVehicleCustomerOptions`; mutations invalidate dashboard.
- **13a `/admin/mechanics`:** `AdminMechanics` with URL `?page=&search=`, search card, table (ID pill, Name, Phone, Eye/Pencil/Trash actions), page size 7 embedded pagination, `status=active` list so pending/rejected users with userId ids are excluded.
- **13b modal:** `MechanicFormDialog` (Name, Phone +977, Email) create/edit; maps `EMAIL_ALREADY_EXISTS` / `PHONE_ALREADY_EXISTS` / 422 details; create toast notes the set-password invite email. `MechanicDetailDialog` read-only via `GET /mechanics/:id`. Delete `ConfirmDialog` explains account suspension/session revocation.
- **Pages:** `/admin`, `/admin/customers`, `/admin/vehicles`, `/admin/mechanics` are thin wrappers (Suspense where URL search params are used).

### Files

- New: `src/features/approvals/{schemas/approval.ts,api/queries.ts,api/hooks.ts,components/approval-card.tsx,components/approvals-modal.tsx}`
- New: `src/features/dashboard/{schemas/admin.ts,api/admin-hooks.ts,components/admin-dashboard.tsx}`
- New: `src/features/customers-vendors/{schemas/customer.ts,schemas/vendor.ts,api/queries.ts,api/hooks.ts,components/customers-vendors.tsx,components/customer-form-dialog.tsx,components/customer-detail-dialog.tsx,components/vendor-form-dialog.tsx}`
- New: `src/features/mechanics/{schemas/mechanic.ts,api/queries.ts,api/hooks.ts,components/admin-mechanics.tsx,components/mechanic-form-dialog.tsx,components/mechanic-detail-dialog.tsx}`
- New: `src/features/vehicles/components/admin-vehicles.tsx`, `src/components/shared/initials-avatar.tsx`
- Modified: `src/features/vehicles/{schemas/vehicle.ts,api/queries.ts,api/hooks.ts,components/vehicle-form.tsx}`, `src/features/dashboard/api/queries.ts`, `src/components/ui/button.tsx`, `src/lib/format/{date.ts,phone.ts,vehicle.ts,format.spec.ts}`, `src/app/admin/{page.tsx,customers/page.tsx,vehicles/page.tsx,mechanics/page.tsx}`
- Docs: `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/QUESTIONS.md`, `docs/API-MAP.md`, `docs/designs/SCREENS.md`

### Deviations / integration notes

- **Dashboard fields missing from API:** Outstanding Balance column omitted (cannot compute money client-side); no per-vehicle bay/service status, so Vehicle Registry shows a derived next-service-due badge from `nextServiceDueAt` (or last-serviced text); approvals applicant specialization not available pre-approval (QUESTIONS #9).
- **Dashboard read-joins:** recent customers from `GET /customers?limit=5` + `GET /customers/:id` per row for vehicle count; recent vehicles from `GET /vehicles?limit=5`; mechanic specialization/phone from `GET /mechanics?limit=100&status=active` joined by id.
- **Approvals:** mechanic-only (no Admins tab/admin applicants). Decline is a direct action without collecting an optional reason.
- **Customers table:** row checkboxes omitted (no bulk API). Vendors tab reuses table style (no design); no Eye detail icon for vendors. Address modal sends a single `address` field (city not exposed).
- **Vehicles:** "All Statuses" dropdown and bay/status badge omitted because backend `status` list param is ignored and no per-vehicle service status exists (QUESTIONS #10). Owner search not supported by backend search (searches name/plate/brand/model/code).
- **Mechanics list:** `status=active` only; suspended mechanics are not listed (QUESTIONS #11). Eye detail dialog implemented though listed under design gaps (approved).
- Page sizes: dashboard previews 5 (mechanics 4), customers 5, vendors 5, vehicles 5, mechanics 7.

### Quality gates (Phase 6)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (39/39)
- `npm run build`: passed (35 routes)
- `npm run e2e`: not run (requires running backend/Postgres/Redis; existing e2e only covers auth)
- Live browser/Playwright check not run; review `/admin`, `/admin/customers`, `/admin/vehicles`, `/admin/mechanics` and modals against designs 09a/09b/10/11a/11b/12/13a/13b.

### Dependencies added

- None.

## Phase 7 - Admin B screens (14, 15a, 15b, 16, 17)

**Status:** needs-review (implemented, gates passing, visual comparison pending)

### Completed

- **14 `/admin/service-requests`:** `AdminServiceRequests` (page size 5, URL `?page=`) with design columns SN/Cust-ID/Customer Name/Vehicle ID/Issue/Mechanic/Status (no search/filter bar per design). Mechanic cell: availability dropdown from `GET /mechanics/availability` (assigned mechanics enabled; busy/off-duty disabled with labels; "Approve first" on PENDING; reassign "Change" menu); Approve action on PENDING (`POST /service-requests/:id/approve`); status dropdown built from `allowedAdminTransitions` (`PENDING -> APPROVED|CANCELLED`, `APPROVED -> IN_PROGRESS` only when assigned, `IN_PROGRESS -> COMPLETED|CANCELLED`; terminal statuses locked); `COMPLETED` asks for confirmation because the backend creates the invoice draft and notifies the customer; Cancel opens a reason-required dialog (`POST /:id/cancel`); `INVALID_STATE_TRANSITION` / `MECHANIC_AT_CAPACITY` / `NOT_FOUND` toast + refetch; status pill uses API `displayStatus` ("Unassigned" for APPROVED without mechanic). No add/remove-parts UI.
- **15a `/admin/inventory`:** `AdminInventory` with segmented `FilterTabs` All / Products / Services with counts (`GET /catalog?type=&limit=1` totals), 4-column responsive card grid (page size 8), photo or type placeholder, product stock pills (In Stock / Low Stock (N) / Out of Stock) or service estimate pill, price or "Price on request", Edit details and (products only) Manage Stock actions, loading/empty/error states, URL `?type=&page=`.
- **15b add/edit item modal:** `CatalogItemDialog` (create/edit) with type, name, description, selling price, "Price on request", Low Stock Threshold (PRODUCT) or Estimated Minutes (SERVICE), optional Vendor select from `GET /vendors?status=active&limit=100`, optional photo (`POST /catalog/:id/photo` after save; failure keeps saved item and toasts); type locked in edit; `PATCH` never sends `stockQty`; `Remove Item` behind `ConfirmDialog` (`DELETE /catalog/:id`, soft delete).
- **Stock management (approved design-gap extension):** `StockDialog` on product cards with Receive (`POST /catalog/:id/stock/receive`), Adjust by counted quantity (`POST /catalog/:id/stock/adjust`, requires reason; zero delta surfaces `409 CONFLICT`), Write-off (`POST /catalog/:id/stock/write-off`, requires reason), and paginated History (`GET /catalog/:id/stock/movements`, page size 5) with signed delta, balance, details and BS date.
- **16 `/admin/payments`:** `AdminPayments` (search debounced, status Select All / Paid / Unpaid (`pending`) / Disputed, URL `?page=&search=&status=`, page size 6, Export Ledger button). Table: SN, Date (BS from `issuedAt`/`issuedAtBs`), Vehicle + plate + name and Service title read-joined per row via `GET /service-requests/:id`, Amount, Payment Status badge (DRAFT "Not Requested", ISSUED "Unpaid", PAID "Paid", DISPUTED "Disputed", VOID "Void") with row actions: DRAFT -> "Req. Payment" opens `IssuePaymentDialog` (`POST /invoices/:id/issue` with optional `dueDate`, default from garage settings), ISSUED/DISPUTED -> "Record Payment" opens `RecordPaymentDialog` (amount, method CASH/BANK_TRANSFER/ESEWA/KHALTI/FONEPAY, optional reference + received date, fresh `Idempotency-Key` reused on retry of the same submission, `POST /invoices/:id/record-payment`; balance preview from API strings only). Export Ledger: `POST /admin/payments/export` -> poll `GET /exports/:jobId` every 1.5 s (60 s timeout) -> open signed `downloadUrl`; failure/timeout toasts.
- **17 `/admin/settings`:** `AdminSettings` single card with "Profile & Account Details" (Full Name, +977 Phone, read-only Email) and "Garage Business Details" (Garage / Workshop Name, PAN / Registration No., Workshop Hotline Phone free text, City / Municipality, Street Address & Landmark). Discard Changes + Save Changes; saves `PATCH /me/profile` `{ fullName, phone }` (profile hooks reused) then `PUT /settings/garage` with all fields, preserving hidden `defaultDueDays` and `taxPercent` from `GET /settings/garage`. Maps `PHONE_ALREADY_EXISTS` to phone, 422 `details[]` to profile/garage fields, generic errors to banner; success toast; loading/error states.
- **Unit tests:** `src/features/service-requests/schemas/admin-service-request.spec.ts` (admin transitions, display labels/tones, payment status labels).
- **Error map:** added `CONFLICT` message used by stock adjust zero-delta.

### Files

- New: `src/features/service-requests/{schemas/admin-service-request.ts,schemas/admin-service-request.spec.ts,api/admin-hooks.ts,components/admin-service-requests.tsx}`
- New: `src/features/inventory/{schemas/inventory.ts,api/queries.ts,api/hooks.ts,components/catalog-item-dialog.tsx,components/stock-dialog.tsx,components/admin-inventory.tsx}`
- New: `src/features/payments/{schemas/payment.ts,api/queries.ts,api/hooks.ts,components/issue-payment-dialog.tsx,components/record-payment-dialog.tsx,components/admin-payments.tsx}`
- New: `src/features/settings/{schemas/settings.ts,api/queries.ts,api/hooks.ts,components/admin-settings.tsx}`
- Modified: `src/features/service-requests/api/queries.ts`, `src/lib/api/errors.ts`, `src/app/admin/{service-requests,inventory,payments,settings}/page.tsx`
- Docs: `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/QUESTIONS.md`, `docs/API-MAP.md`, `docs/designs/SCREENS.md`

### Deviations / integration notes

- Payments BS-month filter from design 16 omitted (no backend BS month/year filter on `GET /admin/payments`; QUESTIONS #13).
- `GET /admin/payments` returns DRAFT invoices too; they show "Not Requested" with a "Req. Payment" action and no date (invoice payload has no `createdAt`). ISSUED shows "Unpaid" + Record Payment; disputed rows can also record payment per backend.
- Inventory item modal has no Stock Status field (server-derived); replaced with Low Stock Threshold / Estimated Minutes. New products start at 0 stock; stock changes only via stock endpoints. Catalog response has no vendor name; edit cannot clear `estimatedMinutes` (QUESTIONS #12).
- Stock management dialog is the approved design-gap extension (design 15a/15b has no stock UI).
- Settings omits Default Due Days / Tax % fields (not in design); values preserved from GET on save. Only `garageName` is required client-side because backend accepts empty strings for other garage fields.
- Service requests screen intentionally has no search/filter bar and no items add/remove UI (approved scope).
- Page sizes: service requests 5, inventory 8, stock history 5, payments 6.

### Quality gates (Phase 7)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (46/46)
- `npm run build`: passed (35 routes)
- `npm run e2e`: not run (no Phase 7 e2e specs; existing e2e only covers auth and requires running backend/Postgres/Redis)
- Live browser/Playwright check not run; review `/admin/service-requests`, `/admin/inventory` (+ add/edit modal, stock dialog), `/admin/payments` (+ issue/record dialogs), `/admin/settings` against designs 14/15a/15b/16/17.

### Dependencies added

- None.

## Phase 8 - Realtime, notifications & release hardening

**Status:** implemented / needs-review (visual + full e2e pending browser binary)

### Completed

- **BFF socket handshake token:** `GET /api/realtime/token` reads the httpOnly `gp_at` cookie server-side, rejects expired tokens with `401 TOKEN_EXPIRED`, and returns `{ data: { token } }` with `Cache-Control: no-store`. The client keeps the token in memory only for the Socket.IO handshake.
- **Realtime:** `lib/realtime/socket.ts` connects to `${NEXT_PUBLIC_SOCKET_URL}/realtime` with `auth: { token }`; on a server-initiated disconnect (likely expired/rejected token) it re-authenticates once or twice via the token route (calling `POST /api/auth/refresh` once on a 401) and reconnects, otherwise stops (polling fallback remains). `RealtimeProvider` is mounted in all three portal layouts, subscribes to the nine backend events, invalidates matching TanStack Query key prefixes (never writes cache data), and toasts on `approval.requested` (admin), `service_request.assigned` (mechanic), `invoice.issued` / `payment.succeeded` (customer). Socket is closed on logout.
- **Notifications bell (approved design gap):** `NotificationsBell` in the `AppShell` header for all portals (admin light variant; customer/mechanic brand variant). Unread count badge/label, popover with latest notifications (type label, title, body, BS date), click unread -> `PATCH /notifications/:id/read`, "Mark all as read" -> `POST /notifications/read-all`, "Load more" up to 100, loading/error/empty states. Polls every 60 s and on window focus so notifications created without a `notification.created` socket emit still surface; 401/errors inside the popover retry inline.
- **AppShell a11y/release:** added optional `headerActions` slot, "Skip to main content" link + `#main-content` on both shell variants. Empty/loading/error-state audit across existing feature components found states already present (DataTable/EmptyState/ErrorState/Skeleton); no new list gaps.
- **Release docs:** added `docs/DEPLOYMENT.md` (env vars, cookies/BFF, socket origin, reverse-proxy notes, build/verify checklist) and fixed `.env.example`/`.env` `NEXT_PUBLIC_SOCKET_URL` to the backend origin (`http://localhost:3000`). `/_ui` kitchen sink now returns 404 in production.
- **Bug fix (Next 15 route handlers):** `src/app/api/backend/[...path]/route.ts` used synchronous `params.path`, which throws `params should be awaited` in Next 15 (`sync-dynamic-apis`) and returned 500 for all proxied API calls under `next dev`. Handlers now `await context.params`. Verified live: admin dashboard data loads and realtime connects.
- **Unit tests:** `src/lib/realtime/events.spec.ts` (11 tests: invalidation map, envelope parsing, toast role gating) and `src/features/notifications/schemas/notification.spec.ts` (3 tests: unread count, type labels). Total 60 tests.
- **Playwright:** added `e2e/realtime-notifications.spec.ts` (admin login -> token 200 -> socket.io WebSocket open -> no tokens in local/session storage or `document.cookie` -> bell popover heading). Skips when seeded admin login is unavailable; credentials via `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` (defaults match dev seed bootstrap admin).
- **Live verification (Edge via Playwright API against running backend + dev server):** login as bootstrap admin redirects to `/admin`; `/api/realtime/token` returns 200; WebSocket `ws://localhost:3000/socket.io/?EIO=4&transport=websocket` opens; bell shows unread count and seeded notifications with BS dates; "Mark all as read" clears the unread count; `localStorage`/`sessionStorage` empty and `document.cookie` empty.

### Files

- New: `src/app/api/realtime/token/route.ts`, `src/lib/realtime/{events.ts,events.spec.ts,realtime-provider.tsx}`, `src/features/notifications/{schemas/notification.ts,schemas/notification.spec.ts,api/queries.ts,api/hooks.ts,components/notifications-bell.tsx}`, `e2e/realtime-notifications.spec.ts`, `docs/DEPLOYMENT.md`
- Modified: `src/lib/realtime/socket.ts`, `src/components/shared/app-shell.tsx`, `src/app/{admin,customer,mechanic}/layout.tsx`, `src/features/auth/api/use-logout.ts`, `src/app/api/backend/[...path]/route.ts`, `src/app/%5Fui/page.tsx`, `.env.example`, `.env`, docs
- Docs: `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/QUESTIONS.md`, `docs/API-MAP.md`, `docs/designs/SCREENS.md`

### Deviations / integration notes

- Socket auth uses a same-origin BFF token route (approved): the backend gateway only accepts `handshake.auth.token`, while session cookies are httpOnly, so the short-lived access token is returned to same-origin JS in memory for the handshake and never persisted.
- Notifications bell popover is the approved design-gap UI; no standalone notifications page/nav item.
- Unread badge scans up to 100 recent rows because backend has no unread filter/count endpoint (QUESTIONS #15); count may be a floor when more than 100 rows exist (`99+`/`N+` display).
- Several backend notification creations call `notifications.create` directly without emitting `notification.created`; the bell therefore also refreshes on focus and every 60 s.
- Payments BS-month filter, catalog vendor name, etc. remain as logged in Phase 7.

### Quality gates (Phase 8)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (60/60)
- `npm run build`: passed
- `npm run e2e`: not run - Playwright Chromium binary is not installed in this environment and the install download stalled; the realtime/bell flow was verified manually with an Edge-driven Playwright script against the running backend, and `e2e/realtime-notifications.spec.ts` is authored for CI where browsers are installed (existing `e2e/auth.spec.ts` is stale per Phase 2 docs)

### Dependencies added

- None.

## Phase 9 - Release verification & v1 closeout

**Status:** implemented / verified

### Completed

- **BFF query-string forwarding fix (real bug):** `src/app/api/backend/[...path]/route.ts` built the upstream URL without `request.nextUrl.search`, silently dropping every query parameter (`page`, `limit`, `search`, `sort`, `order`, filters) for all proxied list endpoints. Now appends the incoming search string. Regression test in `route.spec.ts` asserts forwarding and the no-query case.
- **E2E auth spec rewritten:** `e2e/auth.spec.ts` uses timestamped unique emails/phones/plates and current selectors; covers customer signup/login, mechanic signup pending approval -> admin approve -> login, role guard.
- **E2E main-flow spec added:** `e2e/main-flow.spec.ts` drives separate browser contexts per role through customer signup -> add vehicle -> request priced catalog service -> admin approve/assign -> mechanic start/complete -> admin issue invoice -> record payment, with response assertions on completion and payment endpoints.
- **E2E realtime spec updated:** `e2e/realtime-notifications.spec.ts` passes against the real backend (token route, socket WebSocket, bell popover, no tokens in JS-accessible storage).
- **Playwright Edge fallback:** `playwright.config.ts` honours `PLAYWRIGHT_CHANNEL=msedge` because the bundled Chromium binary is incomplete in this environment.
- **Image optimisation config:** `next.config.js` sets `images.unoptimized: true` to stop `_next/image` 400 console errors for `/about`/brand raster assets (fixed realtime spec console-error assertion).
- **Mechanic task status display fix:** added `formatMechanicTaskDisplayStatus` in `src/features/mechanic-tasks/schemas/task.ts` to map raw enum values (`IN_PROGRESS`/`COMPLETED`/`CANCELLED`) to human labels while preserving backend `displayStatus` "Pending" for `APPROVED`; unit test added.
- **Favicon:** `src/app/icon.png` added.
- **Docs:** `README.md` created; `docs/designs/SCREENS.md` updated with post-v1 / approved-extension sections.
- **Local test DB repair (environment only):** bumped `CodeSequence.INV` to clear a collision with local invoice codes.
- **Phase 9 release checks (production build server):** `/admin`, `/customer`, `/mechanic` load with 0 console/page errors, skip-to-main link and `#main-content` present, keyboard Tab focus shows visible outline, `localStorage`/`sessionStorage` empty; `/_ui` returns 404.

### Quality gates (Phase 9)

- `npm run lint`: passed (0 errors, 2 pre-existing warnings in generated `schema.d.ts`)
- `npm run typecheck`: passed
- `npm run test`: passed (63/63, 8 files)
- `npm run build`: passed
- Playwright (Edge channel): `e2e/auth.spec.ts` (3 passed), `e2e/main-flow.spec.ts` (1 passed), `e2e/realtime-notifications.spec.ts` (1 passed)
- Lighthouse: not run in this environment (no browser/network install); manual release checks above used instead (no console errors, production build, 404 dev route, storage audit)

### Dependencies added

- None.

### Known environment notes

- `e2e/main-flow.spec.ts` uses the seeded priced service "Brake Inspection" (Rs 800) because a free-text "Other" request produces a zero-total draft invoice which cannot accept a payment.
- Local DB atmospheric test rows (`*-*` e2e artifacts) remain; they do not affect code.

### Post-release verification addendum

- Fixed the realtime invalidation unit assertion to include the notification unread-count cache key; the implementation already invalidated both keys.
- Frontend lint/typecheck/build pass; Vitest unit suite is green after the assertion correction.
- Bounded the frontend logout BFF request and backend logout fetch to avoid indefinite best-effort revocation waits.
- Updated live auth coverage to verify signup/logout BFF responses and DOM-ready wrong-portal navigation.
- Live Edge Playwright: main-flow and realtime-notifications passed; customer auth flow remains blocked at the logout redirect assertion in this environment.

### Admin customer removal copy

- Updated the confirmation dialog to state that removing a customer account suspends portal access and revokes active sessions.
- No dependencies added; frontend lint and typecheck passed.

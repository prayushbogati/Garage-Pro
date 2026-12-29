# Garage Pro — Web Frontend

Next.js 15 (App Router) + TypeScript + Tailwind CSS + TanStack Query web app for Garage Pro, a
vehicle service and workshop management platform (Nepal market). It serves three portals:

| Portal   | Path prefix | Audience                                                   |
| -------- | ----------- | ---------------------------------------------------------- |
| Customer | `/customer` | Vehicle owners: vehicles, service requests, invoices       |
| Mechanic | `/mechanic` | Assigned tasks and account profile                         |
| Admin    | `/admin`    | Approvals, customers/vendors, vehicles, inventory, billing |

## Prerequisites

- Node.js 22.x and npm 10.x (see `engines` in `package.json`).
- The Garage Pro NestJS backend running reachable at `API_BASE_URL` with PostgreSQL, Redis and
  MinIO/S3 (see the repo root `AGENTS.md` and `docker-compose.yml`).

## Quickstart

```bash
cp .env.example .env          # adjust API_BASE_URL / NEXT_PUBLIC_SOCKET_URL if needed
npm ci
npm run dev                   # http://localhost:3001 (backend expected on :3000)
```

Sign in with the seeded bootstrap admin (`admin@garagepro.local` in dev) or create accounts through
`/signup`.

## Environment variables

| Variable                 | Example                 | Notes                                                                   |
| ------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `API_BASE_URL`           | `http://localhost:3000` | Backend origin used server-side by the BFF (no `/api/v1` suffix).       |
| `NEXT_PUBLIC_APP_NAME`   | `Garage Pro`            | Public branding.                                                        |
| `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:3000` | Backend origin for Socket.IO (`${url}/realtime`), not the Next.js port. |
| `PORT`                   | `3001`                  | Next.js dev/start port.                                                 |

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for cookies, BFF proxy, reverse-proxy and release
checklist details.

## Scripts

| Script              | Purpose                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run dev`       | Next.js dev server on port 3001.                                        |
| `npm run build`     | Production build (`/_ui` returns 404 in production).                    |
| `npm run start`     | Serve the production build on port 3001.                                |
| `npm run lint`      | ESLint over `src/**/*.{ts,tsx}`.                                        |
| `npm run typecheck` | `tsc --noEmit`.                                                         |
| `npm run test`      | Vitest unit tests (`src/**/*.spec.ts`).                                 |
| `npm run e2e`       | Playwright specs in `e2e/` (needs the backend + seeded admin).          |
| `npm run gen:api`   | Regenerate `src/lib/api/schema.d.ts` from the backend OpenAPI document. |
| `npm run ci`        | lint + typecheck + build + test.                                        |

### E2E notes

- Install a browser once with `npx playwright install chromium`, or point Playwright at an installed
  browser channel: `PLAYWRIGHT_CHANNEL=msedge npm run e2e` (on Windows PowerShell:
  `$env:PLAYWRIGHT_CHANNEL='msedge'; npm run e2e`).
- Seeded admin credentials can be overridden with `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` (defaults:
  `admin@garagepro.local` / `change-this-development-password`). Specs skip cleanly when admin login
  is unavailable.
- `e2e/main-flow.spec.ts` creates a fresh customer, vehicle, mechanic and service request per run and
  records one manual payment on the resulting invoice. It consumes one admin login per run, which
  counts toward the backend login throttle (5 attempts / 15 min per email + IP).

## Project structure

```
src/
  app/                 App Router pages, portal layouts, BFF route handlers (/api/**)
  components/ui/       Design-system primitives
  components/shared/   AppShell, DataTable, dialogs, skeletons, BS date, money text
  features/            Feature modules (auth, approvals, vehicles, service-requests, invoices,
                       payments, inventory, catalog, mechanics, notifications, ...)
  lib/                 API client/errors, realtime socket, format helpers (money, BS date)
  hooks/               Shared hooks (toast)
docs/                  PROGRESS, DECISIONS, QUESTIONS, API-MAP, DEPLOYMENT, designs/SCREENS
e2e/                   Playwright specs
```

## Documentation

- [`docs/PROGRESS.md`](docs/PROGRESS.md) — phase-by-phase implementation log and gate results.
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — approved deviations and design decisions.
- [`docs/QUESTIONS.md`](docs/QUESTIONS.md) — backend contract gaps and open questions.
- [`docs/API-MAP.md`](docs/API-MAP.md) — screen-to-endpoint map, BFF routes and realtime events.
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — deployment, environment and verification checklist.
- [`docs/designs/SCREENS.md`](docs/designs/SCREENS.md) — design-image-to-route mapping.

## v1 scope and post-v1 items

Deferred by product decision: online payment gateways and customer "Pay Now" (v1 records payments
manually as an admin); purchase orders; multi-branch; SMS/push beyond the in-app + email interface.

The remaining undesigned screens are intentionally **not** part of v1 and are tracked in
[`docs/QUESTIONS.md`](docs/QUESTIONS.md) / [`docs/designs/SCREENS.md`](docs/designs/SCREENS.md):
admin users screen (`/admin/admins`), admin invoice draft editing and dispute resolution UI,
mechanic add-parts UI, and dedicated error/not-found pages. The backend endpoints for some of these
exist but have no approved design.

Known backend contract gaps (unread-count endpoint, payments BS-month filter, catalog `vendorName`,
service-history PDF export, etc.) are listed in [`docs/QUESTIONS.md`](docs/QUESTIONS.md).

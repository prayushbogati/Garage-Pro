# Deployment & Environment Reference

Garage Pro web (`frontend/`) is a Next.js App Router application that talks to the NestJS backend
through a same-origin Backend-for-Frontend (BFF). The browser never receives a session token from
API calls; session cookies are httpOnly.

## Requirements

- Node.js 22.x and npm 10.x (see `.nvmrc` / `package.json` `engines`).
- A reachable Garage Pro backend (`API_BASE_URL`) with PostgreSQL, Redis and (for uploads) S3/MinIO.
- A browser-reachable Socket.IO origin for realtime (`NEXT_PUBLIC_SOCKET_URL`).

## Environment variables

| Variable                 | Scope            | Required | Example                 | Notes                                                                                                                                                       |
| ------------------------ | ---------------- | -------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_BASE_URL`           | server only      | yes      | `http://localhost:3000` | Backend origin (no `/api/v1` suffix). Used by the BFF route handlers and proxy; never exposed to the browser.                                               |
| `NEXT_PUBLIC_APP_NAME`   | browser + server | yes      | `Garage Pro`            | Public branding value. `NEXT_PUBLIC_*` values are embedded in the client bundle; never put secrets here.                                                    |
| `NEXT_PUBLIC_SOCKET_URL` | browser + server | yes      | `http://localhost:3000` | **Backend origin** (not the Next.js port, no `/api/v1` suffix). The client connects to `${NEXT_PUBLIC_SOCKET_URL}/realtime`. Must be reachable by browsers. |
| `PORT`                   | server only      | no       | `3001`                  | Next.js port used by `npm run dev` / `npm run start`.                                                                                                       |
| `NODE_ENV`               | server only      | no       | `production`            | Set automatically by `next build` / `next start` conventions. Enables `Secure` session cookies in production.                                               |

Local development defaults live in `.env.example`; copy it to `.env` and adjust as needed.

## Session and BFF behavior

- Cookies: `gp_at` (access token, 15 min, path `/`) and `gp_rt` (refresh token, path `/api`, 7 days or
  30 days with "Remember me"). Both are `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- `POST /api/auth/login` sets both cookies and returns only the user profile.
- `/api/backend/[...path]` attaches the access token, forwards `Idempotency-Key` and `X-Request-Id`,
  and performs a single-flight refresh + one retry on `401 TOKEN_EXPIRED`. Refresh failures clear the
  session (`401`), and the client redirects to `/login`.
- `GET /api/realtime/token` reads the access cookie server-side and returns the short-lived access
  token **for the Socket.IO handshake only**. The browser keeps it in memory (never in
  `localStorage`/`sessionStorage`) because the backend gateway requires `handshake.auth.token` and
  does not accept cookies.
- `GET /api/auth/me` reads the signed-in user from the backend using the access cookie.

Production requires HTTPS so `Secure` cookies work. The BFF and the API can sit behind the same
reverse proxy; the browser only needs the Next.js origin plus a reachable socket origin (unless the
socket origin is proxied under the same host).

## Build and run

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
npm run start
```

- `npm run dev` runs Next.js on port 3001.
- `npm run start` serves the production build on port 3001.
- `npm run build` compiles the app; `/_ui` (the design-system kitchen sink) returns 404 in production.

### Reverse proxy notes

- Forward all paths to the Next.js server; route handlers under `/api/**` must not be stripped.
- Keep `Set-Cookie` headers intact (`gp_at` on `/`, `gp_rt` on `/api`).
- Allow WebSocket upgrades and long-lived polling requests from the browser to `NEXT_PUBLIC_SOCKET_URL`
  (the backend Socket.IO gateway serves namespace `/realtime` with its own CORS configuration).
- Do not cache `/api/auth/*`, `/api/backend/*`, or `/api/realtime/token` responses (the token route is
  `no-store`).

## Realtime

- The client opens a Socket.IO connection to `${NEXT_PUBLIC_SOCKET_URL}/realtime` after login.
- The handshake token comes from `GET /api/realtime/token`; if the access token has expired the client
  calls `POST /api/auth/refresh` once and retries, otherwise it stops socket retries. Polling fallbacks
  (window focus + 60 s interval) keep notifications usable if the socket cannot connect.
- Incoming events only invalidate TanStack Query caches and show a few toasts; no data is written into
  the cache by hand.

## Verification checklist

- `GET /health` on the backend returns `200` with Postgres and Redis up.
- `GET /api/v1/auth/me` through the BFF returns the current user after login.
- Browser network: `/api/realtime/token` is `200` after login and a Socket.IO WebSocket to `/realtime`
  is open; no access token appears in local/session storage.
- Logout clears both cookies (`POST /api/auth/logout`) and closes the socket.

## Known gaps

See `docs/QUESTIONS.md` for backend contract gaps (e.g. payments BS-month filter, catalog vendor name,
notifications unread-count endpoint).

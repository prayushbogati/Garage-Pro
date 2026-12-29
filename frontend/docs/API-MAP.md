# Frontend API Map

Verified against backend `openapi.json` (OpenAPI 3.0.0, 74 paths, 42 schemas) at repo root.

## Auth

| Screen/action     | Method | Path                    | Auth/Role | Status   |
| ----------------- | ------ | ----------------------- | --------- | -------- |
| Signup            | POST   | /auth/signup            | Public    | verified |
| Login             | POST   | /auth/login             | Public    | verified |
| Refresh           | POST   | /auth/refresh           | Public    | verified |
| Logout            | POST   | /auth/logout            | Public    | verified |
| Forgot password   | POST   | /auth/forgot-password   | Public    | verified |
| Reset password    | POST   | /auth/reset-password    | Public    | verified |
| Me                | GET    | /auth/me                | Bearer    | verified |
| Complete profile  | POST   | /auth/complete-profile  | Bearer    | verified |
| Google start      | GET    | /auth/google            | Public    | verified |
| Google callback   | GET    | /auth/google/callback   | Public    | verified |
| Facebook start    | GET    | /auth/facebook          | Public    | verified |
| Facebook callback | GET    | /auth/facebook/callback | Public    | verified |

> Note: Backend auth returns `{ accessToken, refreshToken, expiresIn }` in JSON body; OpenAPI auth responses are undocumented (empty `description`, no content schema). BFF converts to httpOnly cookies `gp_at`/`gp_rt`.
>
> **BFF proxy behavior** (`/api/backend/[...path]` → `API_BASE_URL/api/v1/...`):
>
> - Attaches `Authorization: Bearer <gp_at>` from httpOnly cookie
> - Forwards `Idempotency-Key` and `X-Request-Id` headers
> - On `401 TOKEN_EXPIRED`: single-flight refresh via `POST /auth/refresh`, retries once with new token
> - On refresh failure: clears cookies, responds 401 → client redirects to `/login`
> - On `403 PROFILE_INCOMPLETE`: responds 403 → client redirects to `/complete-profile`
> - On `403 ACCOUNT_SUSPENDED`/`ACCOUNT_REJECTED`: clears cookies, responds 401
>
> **Cookie contract:**
>
> - `gp_at`: Path=/, HttpOnly, SameSite=Lax, Max-Age=900 (15 min)
> - `gp_rt`: Path=/api, HttpOnly, SameSite=Lax, Max-Age=604800 (7 days)

## Dashboard

| Screen/action      | Method | Path                | Auth/Role | Status   |
| ------------------ | ------ | ------------------- | --------- | -------- |
| Admin dashboard    | GET    | /dashboard/admin    | ADMIN     | verified |
| Customer dashboard | GET    | /dashboard/customer | CUSTOMER  | verified |
| Mechanic dashboard | GET    | /dashboard/mechanic | MECHANIC  | verified |

> Full map to be completed per phase as screens are implemented (see frontend AGENTS.md §12 route tables).

## Mechanic (Phase 5)

| Screen/action       | Method | Path                             | Auth/Role                | Status   |
| ------------------- | ------ | -------------------------------- | ------------------------ | -------- |
| Assigned tasks list | GET    | /service-requests/mechanic/tasks | MECHANIC                 | verified |
| Update task status  | PATCH  | /service-requests/:id/status     | MECHANIC (assigned only) | verified |

> Mechanic transitions: `APPROVED -> IN_PROGRESS`, `IN_PROGRESS -> COMPLETED`; anything else returns `409 INVALID_STATE_TRANSITION`; unassigned/unknown tasks return `404 NOT_FOUND`. Response uses `displayStatus` (`Pending` for `APPROVED`).

## Profile (Phase 5)

| Screen/action   | Method | Path                | Auth/Role                        | Status   |
| --------------- | ------ | ------------------- | -------------------------------- | -------- |
| Read profile    | GET    | /me/profile         | Bearer (CUSTOMER/MECHANIC/ADMIN) | verified |
| Update profile  | PATCH  | /me/profile         | Bearer                           | verified |
| Change password | POST   | /me/change-password | Bearer                           | verified |

> `city` / `streetAddress` only persist for users with a linked `Customer` (customers); mechanics' address fields are hidden in the UI.

## Admin A (Phase 6)

| Screen/action                     | Method            | Path                             | Auth/Role                    | Status              |
| --------------------------------- | ----------------- | -------------------------------- | ---------------------------- | ------------------- |
| Admin dashboard                   | GET               | /dashboard/admin                 | ADMIN                        | verified            |
| Approvals list (search)           | GET               | /admin/approvals                 | ADMIN                        | verified            |
| Approvals count                   | GET               | /admin/approvals/count           | ADMIN                        | verified            |
| Approve applicant                 | POST              | /admin/approvals/:userId/approve | ADMIN                        | verified            |
| Decline applicant                 | POST              | /admin/approvals/:userId/decline | ADMIN                        | verified            |
| Batch approve                     | POST              | /admin/approvals/batch-approve   | ADMIN                        | verified            |
| Customers list / count            | GET               | /customers                       | ADMIN                        | verified            |
| Customer detail (vehicles)        | GET               | /customers/:id                   | ADMIN                        | verified            |
| Create / update / delete customer | POST/PATCH/DELETE | /customers, /customers/:id       | ADMIN                        | verified            |
| Vendors list / count              | GET               | /vendors                         | ADMIN                        | verified            |
| Create / update / delete vendor   | POST/PATCH/DELETE | /vendors, /vendors/:id           | ADMIN                        | verified            |
| Vehicles list (admin scope)       | GET               | /vehicles                        | ADMIN (all) / CUSTOMER (own) | verified            |
| Vehicle stats                     | GET               | /vehicles/stats                  | ADMIN                        | verified            |
| Vehicle service log               | GET               | /vehicles/:id/service-log        | ADMIN / owner CUSTOMER       | verified            |
| Register / edit / remove vehicle  | POST/PATCH/DELETE | /vehicles, /vehicles/:id         | ADMIN / owner CUSTOMER       | verified            |
| Mechanics list                    | GET               | /mechanics?status=active         | ADMIN                        | verified            |
| Mechanic detail                   | GET               | /mechanics/:id                   | ADMIN                        | verified            |
| Create / update / remove mechanic | POST/PATCH/DELETE | /mechanics, /mechanics/:id       | ADMIN                        | verified            |
| Mechanic availability             | GET               | /mechanics/availability          | ADMIN                        | verified (existing) |

> Verified quirks: `GET /admin/approvals` returns `{ data: [...] }` with no pagination meta (pending mechanics only). `GET /vehicles` ignores `status`; `PATCH /vehicles/:id` does not accept `customerId` (owner fixed after creation). `GET /mechanics` with default/`all` includes pending/rejected users whose `id` is a userId that `/mechanics/:id` cannot resolve; frontend uses `status=active`. `DELETE /vehicles/:id` returns `409 VEHICLE_HAS_OPEN_REQUESTS` when open requests exist. Duplicates: `PHONE_ALREADY_EXISTS` (customers/vendors/mechanics), `EMAIL_ALREADY_EXISTS` (mechanics), `PLATE_ALREADY_EXISTS` (vehicles).

## Admin B (Phase 7)

| Screen/action                       | Method            | Path                                                                                      | Auth/Role              | Status   |
| ----------------------------------- | ----------------- | ----------------------------------------------------------------------------------------- | ---------------------- | -------- |
| Service requests list (page)        | GET               | /service-requests                                                                         | ADMIN (all)            | verified |
| Approve request                     | POST              | /service-requests/:id/approve                                                             | ADMIN                  | verified |
| Assign / reassign mechanic          | POST              | /service-requests/:id/assign                                                              | ADMIN                  | verified |
| Update request status               | PATCH             | /service-requests/:id/status                                                              | ADMIN                  | verified |
| Cancel request (reason)             | POST              | /service-requests/:id/cancel                                                              | ADMIN / owner CUSTOMER | verified |
| Mechanic availability               | GET               | /mechanics/availability                                                                   | ADMIN                  | verified |
| Catalog list / type counts          | GET               | /catalog?type=&page=&limit=&sort=&order=&search=                                          | Bearer (ADMIN CRUD)    | verified |
| Create / update / remove item       | POST/PATCH/DELETE | /catalog, /catalog/:id                                                                    | ADMIN                  | verified |
| Catalog photo upload                | POST              | /catalog/:id/photo (multipart `photo`)                                                    | ADMIN                  | verified |
| Active vendors select               | GET               | /vendors?status=active&limit=100                                                          | ADMIN                  | verified |
| Receive stock                       | POST              | /catalog/:id/stock/receive                                                                | ADMIN                  | verified |
| Adjust stock (counted qty + reason) | POST              | /catalog/:id/stock/adjust                                                                 | ADMIN                  | verified |
| Write-off stock                     | POST              | /catalog/:id/stock/write-off                                                              | ADMIN                  | verified |
| Stock movement ledger               | GET               | /catalog/:id/stock/movements?page=&limit=                                                 | ADMIN                  | verified |
| Payments list (search/status)       | GET               | /admin/payments?page=&limit=&search=&status=                                              | ADMIN                  | verified |
| Invoice detail read (rows)          | GET               | /service-requests/:id                                                                     | ADMIN                  | verified |
| Issue invoice ("Req. Payment")      | POST              | /invoices/:id/issue `{dueDate?}`                                                          | ADMIN                  | verified |
| Record manual payment               | POST              | /invoices/:id/record-payment `{amount,method,reference?,receivedAt?}` + `Idempotency-Key` | ADMIN                  | verified |
| Export payments ledger              | POST              | /admin/payments/export                                                                    | ADMIN                  | verified |
| Export job status                   | GET               | /exports/:jobId                                                                           | Bearer (owner job)     | verified |
| Garage settings read/update         | GET/PUT           | /settings/garage                                                                          | ADMIN                  | verified |
| Admin profile read/update           | GET/PATCH         | /me/profile                                                                               | Bearer                 | verified |

> Verified quirks: `PATCH /catalog/:id` rejects `stockQty` (`400 BAD_REQUEST`) and accepts `vendorId: ""` to clear it; stock adjust with zero delta returns `409 CONFLICT`; `PATCH /catalog/:id` cannot clear `estimatedMinutes`. `POST /invoices/:id/issue` is DRAFT-only (`409 INVALID_STATE_TRANSITION`) and defaults due date from garage settings. `POST /invoices/:id/record-payment` requires `Idempotency-Key`, accepts ISSUED/DISPUTED, returns the mapped payment (not the invoice), errors `PAYMENT_EXCEEDS_BALANCE`, `INVOICE_ALREADY_PAID`, `INVOICE_NOT_EDITABLE`, `IDEMPOTENCY_KEY_REUSED`. `POST /admin/payments/export` returns `{ jobId, status: 'QUEUED' }`; `/exports/:jobId` returns `QUEUED|PROCESSING|READY|FAILED` with `downloadUrl`. `PUT /settings/garage` requires all fields including `defaultDueDays` and `taxPercent`; GET returns `taxPercent` as a 2-decimal string.

| Realtime socket handshake (Phase 8) | GET (BFF) | /api/realtime/token | Authenticated browser (reads httpOnly `gp_at`) | BFF route returns access token in memory for Socket.IO only; expired -> `401 TOKEN_EXPIRED` (client refreshes once) |
| Realtime connection | WebSocket | `${NEXT_PUBLIC_SOCKET_URL}/realtime` (Socket.IO) | Bearer via `handshake.auth.token` | Backend gateway joins `user:{sub}` / `role:{role}`; invalid token disconnects |
| Notification bell list | GET | /notifications?page=&limit= | Bearer | verified (`meta` envelope, max limit 100) |
| Mark notification read | PATCH | /notifications/:id/read | Bearer (owner) | verified (404 for another user's row) |
| Mark all notifications read | POST | /notifications/read-all | Bearer | verified |

> Realtime events (`{ name, payload, occurredAt }`): `approval.requested`, `approval.approved`, `approval.declined` (admins); `service_request.created` (admins); `service_request.assigned` (assignee + admins); `service_request.status_changed` (customer/mechanic user + admins); `invoice.issued` (customer + admins); `payment.succeeded` (customer + admins); `notification.created` (single user). Only `NotificationEmitterService.create` emits `notification.created`; several services call `notifications.create` directly. No unread-only filter or unread-count endpoint exists; the bell scans `limit=100` and counts `readAt == null`.

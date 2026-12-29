# Frontend Open Questions

1. How does the backend OAuth callback return tokens to the browser in the BFF architecture? (backend returns JSON from a browser redirect endpoint â€” needs a frontend-side handoff) â€” Phase 2
2. ~~How does the browser authenticate Socket.IO with httpOnly tokens?~~ **Resolved (Phase 8):** `GET /api/realtime/token` reads the httpOnly `gp_at` cookie server-side and returns the short-lived access token for the Socket.IO `handshake.auth.token`; the client keeps it in memory only and refreshes once on 401. - Phase 8
3. ~~Mechanic invite acceptance: which endpoint/route does the set-password link use?~~ **Resolved:** backend `AuthService.resetPassword` accepts both `password-reset:{token}` and `invite:{token}`; `/set-password` uses the existing `/api/auth/reset-password` route with `{ token, newPassword }`. â€” Phase 2
4. Are invoice detail, customer/vehicle/mechanic detail drawers wanted in v1? â€” before Phase 4/6
5. Brand assets: is a vector logo available (the design uses a raster badge)? â€” Phase 1

6. Service Details "Export History (PDF)" (design 06): the planned `POST /me/service-history/export` does not exist in the backend. Button is disabled until an endpoint is provided. - Phase 4
7. Invoice list (design 07) does not include vehicle name, service title or due-in-days; frontend read-joins `GET /service-requests/:id` for vehicle/title and derives the due label from `dueDate`. "Total Spent (FY)" uses `invoices/summary.annualBilled` (billed, not necessarily paid). Confirm if backend fields or a dedicated total-spent field are desired. - Phase 4

8. Mechanic account (design 19) shows City / Municipality and Street Address, but backend `ProfileService` has no mechanic address storage (fields only persist on a linked `Customer`). Frontend hides these fields for mechanics until backend support exists. - Phase 5

9. Admin dashboard (design 09a) shows Outstanding Balance, vehicle bay/status, and approval applicant specialization, none of which are returned by the backend (`/dashboard/admin`, `/vehicles`, `/admin/approvals`). Frontend omits Outstanding Balance (money cannot be computed client-side); uses derived next-service-due badges; omits applicant specialization. Customer vehicle counts, vehicle type/service dates, and mechanic specialization/phone are read-joined from their list/detail endpoints. - Phase 6
10. Admin vehicles (design 12) has an "All Statuses" filter and status badge; backend `GET /vehicles` ignores `status` and has no per-vehicle service status field. Dropdown/badge omitted in Phase 6. - Phase 6
11. Admin mechanics list (design 13a): `GET /mechanics` without status returns pending/rejected mechanic users whose `id` is a userId and cannot be used with `/mechanics/:id`; frontend queries `status=active` so suspended mechanics are hidden. Requesting a proper mechanics list filter/detail shape. - Phase 6

12. Admin inventory (designs 15a/15b): `GET /catalog` response has no `vendorName` (item dialog edits vendor by id only), and `PATCH /catalog/:id` has no way to clear `estimatedMinutes` once set (no `null` accepted). New products always start at 0 stock; design shows a Stock Status field which is server-derived. Stock receive/adjust/write-off/history forms were implemented as the approved design-gap extension. - Phase 7
13. Admin payments (design 16): design shows an "Ashadh 2083 (Current)" BS-month filter, but `GET /admin/payments` supports only `search` and `status` (`all|paid|pending|disputed`). Month filter omitted. Also `GET /admin/payments` includes DRAFT invoices and the mapped invoice has no `createdAt`, so DRAFT rows show no date. - Phase 7
14. Admin settings (design 17): `PUT /settings/garage` requires `defaultDueDays` and `taxPercent`, which the design does not show; frontend preserves them from `GET`. Backend accepts empty strings for PAN, hotline, city and street, so only Garage Name is validated as required client-side. - Phase 7

15. Notifications (Phase 8): backend has no unread-only filter or unread-count endpoint. The bell scans the latest 100 notifications and counts `readAt === null`; when `meta.total > 100` the badge shows a capped/floor count (`99+`). Also several services create notifications without emitting `notification.created`, so the bell also refreshes on window focus and every 60 s. - Phase 8
16. Playwright browser binaries were not present in this environment; the new `e2e/realtime-notifications.spec.ts` was authored and the flow verified manually via an Edge-driven Playwright script, but `npm run e2e` full suite was not run. - Phase 8

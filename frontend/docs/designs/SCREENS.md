<!-- Treat SCREENS.md as candidates and API-MAP.md (mentioned in AGENTS.md for frontend) as the verified version -->

# Screen index

Source: `original/designs_garage_pro.pdf` (backup only; implement from the PNGs).
Status values: `todo` | `in-progress` | `done` | `needs-review`.
**Backend decisions override designs**, see "Known design deviations" in the frontend `AGENTS.md` (Â§11).

| Image                                  | Portal   | Route / surface                      | Main endpoints                                                                                                                  | Notes                                                                   | Status       |
| -------------------------------------- | -------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------ |
| 01-signup.png                          | public   | `/signup`                            | `POST /auth/signup`, OAuth start                                                                                                | Remove Admin role card; phone required; "Continue with Google/Facebook" | todo         |
| 02-login.png                           | public   | `/login`                             | `POST /auth/login` (BFF), OAuth start                                                                                           | Remember me, forgot password link                                       | todo         |
| 03-customer-dashboard.png              | customer | `/customer`                          | `GET /dashboard/customer`, `GET /service-requests`                                                                              | Portal shortcuts + paginated requests table                             | needs-review |
| 04a-customer-vehicles.png              | customer | `/customer/vehicles`                 | `GET/PATCH/DELETE /vehicles`                                                                                                    | Card grid, edit/delete icons, "View Service Log"                        | needs-review |
| 04b-customer-add-vehicle-modal.png     | customer | modal on `/customer/vehicles`        | `POST /vehicles`, `POST /vehicles/:id/photo`                                                                                    | Photo upload PNG/JPG/WEBP â‰¤ 5 MB                                      | needs-review |
| 05a-customer-request-service.png       | customer | `/customer/request-service`          | `GET /catalog`                                                                                                                  | Tabs All/Products/Services, search, sort by price                       | needs-review |
| 05b-customer-request-service-modal.png | customer | modal on `/customer/request-service` | `GET /vehicles`, `POST /service-requests`                                                                                       | Send `Idempotency-Key`                                                  | needs-review |
| 06-customer-service-details.png        | customer | `/customer/service-details`          | `GET /me/service-history`, `POST /me/service-history/export`, `GET /exports/:jobId`                                             | Summary cards, BS dates, PDF export job                                 | needs-review |
| 07-customer-invoices.png               | customer | `/customer/invoices`                 | `GET /invoices`, `GET /invoices/summary`, `GET /invoices/:id/receipt`, `POST /invoices/:id/dispute`, `POST /invoices/statement` | **Pay Now hidden/disabled** (online payment deferred)                   | needs-review |
| 08-customer-account.png                | customer | `/customer/account`                  | `GET/PATCH /me/profile`                                                                                                         | Discard / Save changes                                                  | needs-review |
| 09a-admin-dashboard.png                | admin    | `/admin`                             | `GET /dashboard/admin`                                                                                                          | Approval cards, stat cards, recent customers/vehicles, mechanics table  | needs-review |
| 09b-admin-approvals-modal.png          | admin    | modal on `/admin`                    | `/admin/approvals` (list, count, approve, decline, batch-approve)                                                               | **Mechanic applicants only; remove Admins tab**                         | needs-review |
| 10-admin-customers-vendors.png         | admin    | `/admin/customers`                   | `/customers`, `/vendors`                                                                                                        | Tabs Customers/Vendors; vendors list has no design (reuse table style)  | needs-review |
| 11a-admin-add-customer-modal.png       | admin    | modal on `/admin/customers`          | `POST /customers`                                                                                                               | Name, address, phone (+977)                                             | needs-review |
| 11b-admin-add-vendor-modal.png         | admin    | modal on `/admin/customers`          | `POST /vendors`                                                                                                                 | Name, address, phone                                                    | needs-review |
| 12-admin-vehicles.png                  | admin    | `/admin/vehicles`                    | `GET /vehicles`, `GET /vehicles/stats`, `POST /vehicles`                                                                        | Stats cards, filters, Register Vehicle                                  | needs-review |
| 13a-admin-mechanics.png                | admin    | `/admin/mechanics`                   | `/mechanics` CRUD, `GET /mechanics/availability`                                                                                |                                                                         | needs-review |
| 13b-admin-add-mechanic-modal.png       | admin    | modal on `/admin/mechanics`          | `POST /mechanics`                                                                                                               | Creates invite email                                                    | needs-review |
| 14-admin-service-requests.png          | admin    | `/admin/service-requests`            | `GET /service-requests`, approve, assign, status, cancel                                                                        | Use API `displayStatus`                                                 | needs-review |
| 15a-admin-inventory.png                | admin    | `/admin/inventory`                   | `/catalog` CRUD                                                                                                                 | Stock forms and movement history have no design (see gaps)              | needs-review |
| 15b-admin-add-item-modal.png           | admin    | modal on `/admin/inventory`          | `POST /catalog`, photo upload                                                                                                   | Product vs Service fields differ                                        | needs-review |
| 16-admin-payments.png                  | admin    | `/admin/payments`                    | `GET /admin/payments`, `POST /invoices/:id/issue`, `POST /invoices/:id/record-payment`, `POST /admin/payments/export`           | "Req. Payment" = issue invoice; record payment with `Idempotency-Key`   | needs-review |
| 17-admin-settings.png                  | admin    | `/admin/settings`                    | `GET/PUT /settings/garage`, `GET/PATCH /me/profile`                                                                             |                                                                         | needs-review |
| 18-mechanic-tasks.png                  | mechanic | `/mechanic`                          | `GET /mechanic/tasks`, `PATCH /service-requests/:id/status`                                                                     | Only allowed transitions in the dropdown                                | needs-review |
| 19-mechanic-account.png                | mechanic | `/mechanic/account`                  | `GET/PATCH /me/profile`                                                                                                         | Nav: Dashboard + My Account only                                        | needs-review |

## Not designed (post-v1, do not build without an approved plan)

- Detail views (eye icon): read-only customer/mechanic dialogs were approved in Phase 6; invoice/vehicle detail screens were not built.
- Invoice draft editing and dispute resolution UI (backend endpoints exist).
- Admin users screen (`/admin/admins`: invite, suspend, delete; backend endpoints exist).
- Mechanic adding used parts to a request (backend endpoints exist).
- Error and not-found pages.

## Approved design-gap extensions (built)

- Stock receive/adjust/write-off and movement history: Phase 7 (`StockDialog`).
- Notifications bell + popover in the AppShell header: Phase 8 (no standalone notifications page/nav item).
- Forgot/reset/set-password/complete-profile pages: auth flows (Phases 2-3).
- Vendors list: Phase 6 (same table pattern as customers).
- Kitchen sink (`/_ui`): dev-only, returns 404 in production.

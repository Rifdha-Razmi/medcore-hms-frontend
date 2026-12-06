# MedCore HMS — Frontend

[![Frontend CI](https://github.com/Rifdha-Razmi/medcore-hms-frontend/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/Rifdha-Razmi/medcore-hms-frontend/actions/workflows/frontend-ci.yml)

**Live demo:** <https://medcore-hms-frontend-henna.vercel.app> — sign in with any [demo account](#demo-credentials-mock-mode).

Hospital Management Platform (PRD v1.0) — **frontend application**.
Role-aware clinical workspace for 9 roles: Super Admin, Hospital Admin, Doctor, Nurse, Receptionist, Lab Technician, Pharmacist, Accountant and Patient.

> Scope: this repository contains the **frontend only** (PRD §04 Frontend stack, §09 Frontend Architecture).
> It talks to the NestJS API described in PRD §08. Until the backend is ready, it runs on a built-in
> **mock API** that implements the same contract (envelopes, error codes, RBAC, tenancy) with seeded demo data.

## For evaluators — what is in this repository

Everything needed to build, run and test the application is committed here — not only documentation:

| What                                   | Where                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| Pages (63 routes, all 9 roles)         | `app/(auth)`, `app/(dashboard)`, `app/(portal)`, `app/print`                      |
| React components (117)                 | `components/ui`, `components/shared`, `components/layout`, `components/modules/*` |
| API client + TanStack Query services   | `lib/api-client.ts`, `services/*.ts`                                              |
| Mock API handlers (PRD §08 contract)   | `services/mock/server.ts`                                                         |
| Seed data / fixtures                   | `services/mock/seed.ts`                                                           |
| Zod schemas                            | `lib/validators/*`                                                                |
| Unit, component and API-contract tests | `tests/unit`, `tests/components` (Vitest)                                         |
| End-to-end journeys                    | `e2e/*.spec.ts` (Playwright)                                                      |

Verify from a fresh clone:

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm format:check
pnpm test:coverage        # unit + component + API-contract tests, fails under 80%
pnpm build                # production build
pnpm test:e2e             # serves the production build, then runs the journeys
pnpm dev                  # http://localhost:3000 — sign in with the demo credentials below
```

No `.env` file is needed to run it: the mock API is on by default. The mock API runs in the browser and stores
data in `localStorage`; it is a stand-in for the NestJS backend, which is outside this frontend's scope. Switching
to the real backend is a configuration change (see [Connecting the real backend](#connecting-the-real-backend)).

---

## Architecture

![MedCore HMS frontend architecture](docs/architecture.png)

The browser talks only to the Next.js app. Pages call typed hooks in `services/*.ts`, which go through
`lib/api-client.ts`. `NEXT_PUBLIC_USE_MOCK_API` decides where those requests land: the in-browser mock API
(today's live demo) or the NestJS backend from PRD §08. Source: [`docs/architecture.svg`](docs/architecture.svg).

## Screenshots

|                                                                                                                                |                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ![Sign in](docs/screenshots/01-login.png) <br> Sign in                                                                         | ![Receptionist — today's queue (dark mode)](docs/screenshots/02-reception.png) <br> Receptionist — today's queue (dark mode)             |
| ![Doctor — encounter workspace](docs/screenshots/03-doctor-encounter.png) <br> Doctor — encounter workspace                    | ![Lab — results and senior approval (dark mode)](docs/screenshots/04-lab-results.png) <br> Lab — results and senior approval (dark mode) |
| ![Accountant — invoice detail](docs/screenshots/05-invoice.png) <br> Accountant — invoice detail                               | ![Prescription PDF with digital signature](docs/screenshots/06-prescription-pdf.png) <br> Prescription PDF with digital signature        |
| ![Hospital admin — analytics (dark mode)](docs/screenshots/07-admin-analytics.png) <br> Hospital admin — analytics (dark mode) | ![Patient portal (dark mode)](docs/screenshots/08-patient-portal.png) <br> Patient portal (dark mode)                                    |

## Tech stack (PRD §04)

| Technology                           | Used for                                                              |
| ------------------------------------ | --------------------------------------------------------------------- |
| Next.js 15 (App Router) + React 19   | Routing, route groups `(auth)`, `(dashboard)`, `(portal)`, middleware |
| TypeScript (strict)                  | Whole codebase, `noUncheckedIndexedAccess` on                         |
| Tailwind CSS v4                      | All styling — only `app/globals.css` (theme tokens) exists            |
| Shadcn UI (Radix)                    | `components/ui/*` primitives                                          |
| Framer Motion                        | Page transitions, stat-card and step micro-animations                 |
| React Hook Form + Zod                | Every form; schemas in `lib/validators/*`                             |
| TanStack Query                       | Server state, caching, background refetch (`services/*`)              |
| Zustand                              | `authStore`, `notificationStore`, `sidebarStore`, `themeStore`        |
| Recharts                             | Dashboards (bar, area, line, donut) + heat map                        |
| Socket.IO client                     | Real-time notifications (`hooks/use-realtime.ts`)                     |
| DOMPurify                            | Sanitising all user input before it is sent/rendered                  |
| Vitest + Testing Library, Playwright | Unit/component tests and E2E journeys                                 |

## Getting started

Requirements: **Node.js 22 LTS** (22.12 or newer — Vitest 5 and jsdom need it), **pnpm 10+**.

```bash
pnpm install
cp .env.example .env.local      # mock API is ON by default
pnpm dev                        # http://localhost:3000
```

### Environment variables

| Variable                         | Default                 | Description                                                                 |
| -------------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`            | `http://localhost:3001` | NestJS API base URL (PRD §03)                                               |
| `NEXT_PUBLIC_SOCKET_URL`         | same as API             | Socket.IO server                                                            |
| `NEXT_PUBLIC_USE_MOCK_API`       | `true`                  | `true` = built-in mock API + demo data, `false` = real backend              |
| `NEXT_PUBLIC_SENTRY_DSN`         | –                       | Sentry DSN — error monitoring is on when set (see "Error monitoring" below) |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `development`           | Environment name shown in Sentry                                            |
| `NEXT_PUBLIC_APP_URL`            | `http://localhost:3000` | Public URL for metadata                                                     |

### Connecting the real backend

Set `NEXT_PUBLIC_USE_MOCK_API=false` and `NEXT_PUBLIC_API_URL`. The client (`lib/api-client.ts`) expects:

- Envelopes `{ success, data, message }`, `{ success:false, error:{ code, message } }`, `{ success, data[], meta }`.
- `POST /auth/login` → `{ accessToken, expiresIn, user }`; refresh token in an **httpOnly, SameSite=Strict cookie**.
- `401 TOKEN_EXPIRED` → the client calls `POST /auth/refresh` once (single-flight) and retries.
- A `csrf_token` cookie, echoed as the `X-CSRF-Token` header on state-changing requests.
- Socket.IO: `auth: { token }`, server emits `notification:new` to the user's room.
- Payments: `POST /payments/checkout` returns `checkoutUrl` (Stripe Checkout / Razorpay); the invoice is marked
  PAID only by the backend's signature-verified webhook — the UI polls the invoice.
- `GET /prescriptions/:id/pdf` and `GET /lab-orders/:id/pdf` return the PDF (Puppeteer). In mock mode the same
  HTML templates open in `/print/*` for "Save as PDF".

All endpoint paths live in `constants/api.ts`; all request/response types in `types/index.ts`
(ready to be replaced by the shared `packages/types` package).

## Demo credentials (mock mode)

Password for every account: **`Demo@1234`**

| Role                                    | Email                  |
| --------------------------------------- | ---------------------- |
| Super Admin                             | superadmin@medcore.app |
| Hospital Admin                          | admin@citycare.in      |
| Doctor                                  | doctor@citycare.in     |
| Nurse                                   | nurse@citycare.in      |
| Receptionist                            | reception@citycare.in  |
| Lab Technician (senior, can approve)    | lab@citycare.in        |
| Lab Technician (junior)                 | lab.junior@citycare.in |
| Pharmacist                              | pharmacy@citycare.in   |
| Accountant                              | accounts@citycare.in   |
| Patient                                 | patient@citycare.in    |
| Doctor at a 2nd hospital (tenancy demo) | doctor@sunrise.in      |

Mock mode sends no real emails or SMS, so use these values where a code or link would normally arrive:

| Step                         | What to use                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Email / phone OTP (register) | `123456`                                                                                       |
| Forgot password link         | open `/reset-password?token=reset-demo-token&email=<your email>`                               |
| Card payment (Stripe)        | `4242 4242 4242 4242`, any future expiry (e.g. `12/30`), any CVC; any other number is declined |
| UPI payment (Razorpay)       | any UPI ID, e.g. `name@okbank`                                                                 |

Seed data (PRD §13 hint): 3 hospitals (1 pending verification), 11 doctors, 45 patients, ~3 weeks of
appointments, EMRs, prescriptions, lab orders, invoices, claims, wards, and pharmacy stock with engineered
expired / expiring / low-stock batches. Data is stored in `localStorage`, shared across tabs (open doctor +
patient side by side to see real-time notifications) and regenerated daily. Each tab keeps its own sign-in, so
different roles can be open at once. To start over, clear this site's data in the browser
(DevTools → Application → Storage → **Clear site data**).

## Feature map

| PRD area                                                                                                                                                                  | Where                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Auth: login, register, email + phone OTP, forgot/reset password, refresh rotation, logout                                                                                 | `app/(auth)/*`, `services/auth.ts`, `lib/api-client.ts`                                          |
| Patient ↔ User one-to-one: a self sign-up with the same date of birth + email or phone is linked to the record the front desk already registered (no duplicate patients)  | `POST /auth/register` in `services/mock/server.ts`                                               |
| RBAC — 9 roles, route guard + permission-aware UI                                                                                                                         | `middleware.ts`, `constants/roles.ts`, `constants/routes.ts`, `components/shared/role-guard.tsx` |
| Hospital onboarding & verification (Super Admin)                                                                                                                          | `/super-admin/hospitals/new`, `/super-admin/hospitals`                                           |
| Departments, doctors, staff, wards/beds, billing config                                                                                                                   | `/admin/*`                                                                                       |
| Doctor availability calendar (weekly blocks, slot length)                                                                                                                 | `/doctor/availability`                                                                           |
| Appointment booking with conflict detection, emergency bypass, lifecycle                                                                                                  | `components/modules/appointments/*`, `/reception/appointments`, `/portal/appointments`           |
| EMR: vitals + auto BMI, complaint, ICD-10 diagnoses, plan, allergies, vaccinations, family history, attachments (20 MB), append-only addenda                              | `/doctor/encounter/[id]`                                                                         |
| Prescriptions: inventory search, form, dosage, OD/BD/TDS/QID/SOS, duration, instructions, PDF with the doctor's digital signature (draw or upload PNG/SVG in **Profile**) | `components/modules/prescriptions/*`, `components/modules/doctor/signature-card.tsx`             |
| Room charges: discharging an inpatient bills every started day × the ward's daily rate to the patient's draft invoice                                                     | `lib/billing.ts` (`roomStayCharge`), `components/modules/nurse/bed-board.tsx`                    |
| Laboratory: order → sample collected → results (auto-flagged) → senior approval → release                                                                                 | `/lab/*`, `/reception/lab-samples`                                                               |
| Pharmacy: verify, FIFO dispensing, expiry quarantine, low-stock alerts, receive batches                                                                                   | `/pharmacy/*`                                                                                    |
| Billing: draft → finalise → Stripe card / Razorpay UPI & netbanking / cash, receipts, TPA claims, reconciliation                                                          | `/invoices/*`, `/accounts/*`, `/portal/invoices/*`                                               |
| Real-time notifications (in-app + channel badges)                                                                                                                         | `hooks/use-realtime.ts`, `components/layout/notification-bell.tsx`                               |
| Nursing: vitals with early-warning flags, medication administration notes, ward management                                                                                | `/nurse/*`                                                                                       |
| Patient portal: records, reports download, prescriptions, invoices & payments, booking                                                                                    | `/portal/*`                                                                                      |
| Dashboards (PRD §09) with Recharts, heat map                                                                                                                              | `/doctor`, `/admin`, `/accounts`, `/super-admin`, …                                              |
| Global search with filters + pagination, ⌘K palette                                                                                                                       | `/search`, `components/layout/command-search.tsx`                                                |
| Audit log                                                                                                                                                                 | `/admin/audit-logs`, `/super-admin/audit-logs`                                                   |

## Folder structure (PRD §09)

```
app/(auth)/          login, register, forgot/reset password, OTP screens
app/(dashboard)/     role dashboards: super-admin, admin, doctor, nurse, reception, lab, pharmacy, accounts + shared
app/(portal)/        patient self-service portal
app/print/           printable prescription / lab report / invoice (PDF templates)
components/ui/       Shadcn UI primitives
components/shared/   DataTable, StatCard, charts, form fields, states…
components/modules/  feature components (appointments, emr, lab, billing, pharmacy…)
components/layout/   app shell, sidebar, topbar, auth gate
hooks/               useAuth, useRealtime, useDebounce, useListParams
services/            TanStack Query hooks per domain + mock API (services/mock)
store/               Zustand stores
types/               TypeScript interfaces and enums
lib/                 api client, formatters, clinical/billing/pharmacy/scheduling logic, validators
constants/           routes, API endpoints, roles, navigation, status maps
tests/               Vitest unit, component and API-contract tests
e2e/                 Playwright journeys
```

## Security (PRD §10 — frontend responsibilities)

- Access token kept **in memory only**; refresh token is an httpOnly cookie (never readable by JS).
- Rotation handled by the API; the client never reuses a refresh token and logs out on `REFRESH_TOKEN_REUSED`.
- DOMPurify sanitises every mutation payload (`services/use-api-mutation.ts`) — XSS defence.
- Zod validation on every form; uploads validated for MIME + extension + 20 MB and executables rejected.
- Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) in `next.config.ts`.
- Tenant isolation is enforced by the API; the UI never sends a `hospitalId` it wasn't given.
- No secrets in the frontend — Stripe/Razorpay keys live on the server.

## Error monitoring (Sentry)

Sentry is set up from the start (PRD §04 / §10) with `@sentry/nextjs`:

- `instrumentation-client.ts` (browser) and `instrumentation.ts` (server / edge, plus `onRequestError`) initialise the SDK.
- Unhandled errors and promise rejections are captured automatically; error boundaries (`app/error.tsx`, `app/global-error.tsx`) and unexpected API failures (5xx / network) are reported via `lib/monitoring.ts`.
- **Patient privacy:** no default PII, request bodies / cookies / query strings removed, console breadcrumbs dropped, and the user is identified only by id, role and hospital (`lib/sentry-options.ts`).
- To turn it on, create a free project at sentry.io (platform _Next.js_) and put its DSN in `NEXT_PUBLIC_SENTRY_DSN`. Empty = disabled, nothing is sent.

## Scripts

| Command                                        | Purpose                             |
| ---------------------------------------------- | ----------------------------------- |
| `pnpm dev`                                     | Dev server                          |
| `pnpm build` / `pnpm start`                    | Production build / serve            |
| `pnpm lint` · `pnpm format` · `pnpm typecheck` | ESLint · Prettier · `tsc --noEmit`  |
| `pnpm test` · `pnpm test:coverage`             | Vitest (HTML report in `coverage/`) |
| `pnpm test:e2e`                                | Playwright (build first)            |

> **E2E on Windows / slow internet:** instead of downloading Playwright's Chromium (~150 MB), run the
> tests in Microsoft Edge that is already installed:
>
> ```powershell
> $env:PW_CHANNEL="msedge"; pnpm test:e2e
> ```

### Tests (PRD §11)

- **Unit** — billing integrity, FIFO + expired-medicine rule, slot generation & conflicts, BMI / lab flags, Zod schemas, upload validation, sanitising, API client refresh logic, stores.
- **Component** — login form validation & errors, OTP input (typing, paste, arrow keys), form fields, confirm dialog, DataTable states, RoleGuard, VitalsDisplay, LabResultTable…
- **API contract (mock)** — tenancy isolation, patient-own-records, double booking in the same slot (only one succeeds), refresh-token reuse, expired-medicine dispense, invoice total = Σ line items, webhook-only payment confirmation.
- **E2E** — registration with OTP, book appointment, pay invoice, download report, doctor encounter + prescription, RBAC redirect.

Coverage threshold (PRD §11): **80%** lines, statements and functions on the unit-tested client code — `lib` (utilities, Zod
schemas, API client), `store`, `components/shared` and the auth components. `pnpm test:coverage` fails below it.

## Deployment

- **Vercel** (PRD §12): live at <https://medcore-hms-frontend-henna.vercel.app>. Every merge to `main` deploys to
  production and every pull request gets a preview URL. Env: `NEXT_PUBLIC_USE_MOCK_API=true`, framework preset _Next.js_.
- **Docker**: the image sets `BUILD_STANDALONE=true` to use Next.js standalone output (local builds don't, because it needs symlink rights on Windows). `docker build -t medcore-frontend --build-arg NEXT_PUBLIC_API_URL=https://api.example.com .`
  (standalone output, non-root user, health check). `docker-compose.frontend.yml` shows the `frontend`
  service to merge into the full-stack compose file behind Nginx.
- **CI**: `.github/workflows/frontend-ci.yml` — lint, Prettier, type-check, unit tests + coverage, E2E, Docker build on `main`.

## Out of scope (PRD §02)

Video consultation, DICOM viewer, AI diagnostics, native mobile apps, HL7/FHIR.

## Scope decisions (mentor clarification, 21 Nov 2026)

These items appear in the PRD without a detailed specification. The mentor confirmed how to handle them in this phase:

| PRD mention                              | Decision for this phase                                                                                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| "MFA screens" (§09)                      | Follow the §7.1 flow only: email OTP and phone OTP verification after registration. No extra OTP step after password login. |
| Google OAuth (§04 backend stack)         | Email/password sign-in only. No Google Sign-In.                                                                             |
| "Lab/radiology orders" (§06 Doctor)      | Laboratory module (§7.5) only. No separate radiology module or DICOM viewer.                                                |
| "Subscription billing" (§06 Super Admin) | Keep subscription plans and the MRR dashboard. No subscription invoice generation or payment tracking.                      |

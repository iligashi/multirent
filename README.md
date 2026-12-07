# MultiRent

![CI](https://github.com/iligashi/multirent/actions/workflows/ci.yml/badge.svg?branch=main)

**A multi-company car rental platform.** Every rental company gets its own branded website where
customers find a car and book it, and a back office where its staff run bookings, the fleet,
drivers' documents, money and the team. The MultiRent team runs the companies themselves:
creating them, billing them and giving audited support.

This repository is the Next.js web app. The API is the ASP.NET Core service in
[multirent-api](https://github.com/iligashi/multirent-api), backed by MySQL.

## Watch it

| 3-minute highlights | Full walkthrough, 15 minutes, 4K |
|---|---|
| [![Watch the 3-minute highlights](./docs/video/thumb-highlights.jpg)](https://github.com/iligashi/multirent/releases/download/walkthrough-video/MultiRent-highlights-1080p.mp4) | [![Watch the full 15-minute walkthrough](./docs/video/thumb-full.jpg)](https://github.com/iligashi/multirent/releases/download/walkthrough-video/MultiRent-walkthrough-4K.mp4) |
| Booking a car, how double bookings are prevented, roles, support access, the security model | A company created from nothing: owner setup, the customer website and booking, documents and scans, every back-office page, all 14 company roles, billing, two-factor sign-in, architecture and tech stack |

Narrated, recorded on demo data. The videos and the [narration script](https://github.com/iligashi/multirent/releases/download/walkthrough-video/MultiRent-walkthrough-script.txt)
are on the [walkthrough release](https://github.com/iligashi/multirent/releases/tag/walkthrough-video).

## Engineering highlights

- **Many companies, one database, no leaks.** Every company's data is kept apart in a shared
  schema; the company is resolved on the server from the signed-in staff member or the store's
  verified domain, never taken on trust from the client
  ([ADR 2](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0002-pool-tenancy.md),
  [ADR 5](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0005-tenant-resolution.md)).
- **No double bookings.** Every write that touches a car's time takes a per-car lock and checks
  for overlaps inside one transaction, with retry-safe requests, expiring holds on pending
  bookings and turnaround time between rentals
  ([ADR 13](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0013-booking-concurrency.md)).
- **Permissions, not just roles.** 14 company roles map to fine-grained permissions checked by the
  API on every route, with branch-scoped teams
  ([ADR 6](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0006-rbac-permissions.md),
  [ADR 18](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0018-staff-branch-scopes.md)).
- **Audited support access.** Platform staff can enter a company only through a time-limited
  session (read or write, at most 60 minutes) with a stated reason. Every request is in the
  audit log, and the company's owner sees each session
  ([ADR 9](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0009-platform-administration-and-support-access.md)).
- **Private driver documents.** Licence and ID scans are re-encoded, kept in a private bucket,
  served only through the API with `no-store`, audited on every read and deleted 90 days after
  the rental closes
  ([ADR 15](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0015-private-document-storage.md)).
- **Sign-in security.** Two-factor sign-in for staff (TOTP with recovery codes), rotating hashed
  refresh tokens, and a fresh sign-in required for sensitive actions
  ([ADR 10](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0010-staff-mfa.md),
  [ADR 19](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0019-recent-sign-in-for-sensitive-actions.md)).
- **Subscription billing** with trials, plans, invoices and PDF billing documents
  ([ADR 21](https://github.com/iligashi/multirent-api/blob/main/docs/adr/0021-subscription-billing.md)).
- **A live migration.** The API was moved from Express to .NET route by route with no downtime,
  with parity tests comparing both APIs' responses in CI
  ([migration plan](https://github.com/iligashi/multirent-api/blob/main/docs/migration-plan.md)).
- **Decisions written down.** More than 20 [architecture decision records](https://github.com/iligashi/multirent-api/tree/main/docs/adr)
  explain what was chosen, what was rejected and why.
- **Tested.** Unit tests and full HTTP integration tests against real MySQL (Testcontainers) in
  the API, Playwright browser tests here, all run in GitHub Actions.

> **Status:** the project includes local development tooling and automated tests, but this
> repository does not provision production infrastructure. Review
> [Production operations](./OPERATIONS.md) before deployment. In particular, backups, restore
> drills, staging, monitoring and rollback must be configured and verified with the hosting
> providers.

## Product preview

These screenshots were captured from the running application using demo data.

### Storefront

![MultiRent storefront home page](./docs/screenshots/homepage.png)

### Fleet

![Fleet page with filters and car cards](./docs/screenshots/fleet.png)

### Car details

![Car details with price and booking actions](./docs/screenshots/booking.png)

### Company back office

![Owner dashboard with revenue, bookings and recent reservations](./docs/screenshots/admin-dashboard.jpg)

![A reservation's drivers: licence and passport checks and a private document scan](./docs/screenshots/reservation-drivers.jpg)

### Platform administration

![Platform audit log during a read-only support session](./docs/screenshots/platform-audit.jpg)

The people, bookings and documents in these images are demo data.

## Design

The MultiRent design is documented in [docs/multirent-redesign.md](./docs/multirent-redesign.md):

- one palette (primary `#2563EB`, slate neutrals) and Inter, self-hosted;
- a component kit in `client/components/app`;
- the admin shell, which keeps a company's admin apart from platform administration;
- the storefront brand config in `client/lib/brand.ts`;
- tenant branding (`client/lib/branding.ts`), which only accepts checked colors and logos.

## What’s included

### Customer experience

- Browse and filter vehicles by category, fuel type, transmission, and price.
- Review vehicle details, daily pricing, and available extras.
- Submit a reservation as a signed-in customer or as a guest with contact details.
- View and cancel eligible reservations from the customer account.
- Register, sign in, and manage an authenticated session.
- Use the interface in English or Albanian.

### Company admin

- Manage vehicles, reservations, and customers.
- Review revenue, pricing, maintenance, deliveries, messages, reviews, and site settings.
- Switch between companies when a staff member works for more than one.
- Role-based access on every admin route, checked by the API.
- Record admin mutation metadata and reservation change summaries.

### Platform administration

- Create companies, invite their owners, and change company status.
- Open time-limited, audited support sessions on a company (read or write) with a reason.
- Read the platform audit log, filtered by company, person, action, session and day.
- Two-factor sign-in (TOTP with recovery codes) is required for the platform.

### Backend and reliability

The API lives in [multirent-api](https://github.com/iligashi/multirent-api) (.NET 10). It replaced
the Express API that used to be in `server/`, route by route, with the same URLs and JSON.

- REST API with request validation, structured logging, request IDs, and health reporting.
- MySQL-backed reservation workflows with overlap checks and per-car serialization.
- Hashed, rotating refresh-token sessions with logout/revocation support.
- S3-compatible image storage in production.
- MySQL migrations, unit, integration and Playwright browser tests.

## Architecture

```mermaid
flowchart LR
    Browser[Customer or admin browser] --> Web[Next.js web app]
    Web -- /api/v1, /uploads --> API[.NET API: multirent-api]
    API --> MySQL[(MySQL)]
    API --> Media[(S3-compatible image storage)]
```

The browser only talks to Next.js, which forwards `/api/v1` and `/uploads` to the API
(`API_URL`, see `client/next.config.ts`), so the refresh cookie stays first-party.

## Technology

| Area | Technologies |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zustand |
| API | [multirent-api](https://github.com/iligashi/multirent-api): ASP.NET Core (.NET 10), Dapper, JWT |
| Database | MySQL 8.4-compatible |
| Production integrations | S3-compatible media storage |
| Quality | Playwright, ESLint; the API has its own unit and MySQL integration tests |
| CI | GitHub Actions: browser workflows on the whole stack, lint, build, and dependency audits |

## Getting started

### Prerequisites

- Node.js 22 and npm
- The [.NET 10 SDK](https://dotnet.microsoft.com/download)
- Docker Desktop with Docker Compose, or a local MySQL-compatible database
- Git

Check out the API next to this repository:

```
multirent/        this repository
multirent-api/    git clone https://github.com/iligashi/multirent-api.git
```

The scripts look for `../multirent-api`, then `../nexorarent-api` (a checkout from before the
rename). Set `API_DIR` if the API is checked out somewhere else.

### Run it

From this repository's root:

```sh
npm install
npm install --prefix client
npm run setup      # creates .env, api.env and client/.env.local with random secrets (never overwrites)
npm run db:up      # MySQL 8.4 in Docker on 127.0.0.1:3307
npm run db:reset   # tables and sample data
npm run dev        # Next.js :3000, .NET API :5080
```

Open [http://localhost:3000](http://localhost:3000). Sign in to the admin with
`admin@nexorarentacar.com` and `SEED_ADMIN_PASSWORD` from `api.env`. The API health endpoint is
[http://localhost:5080/api/health](http://localhost:5080/api/health).

`api.env` holds the API's settings (`DB_*`, `JWT_*`, `CLIENT_URL`); `MYSQL_PASSWORD` in `.env` must
match its `DB_PASSWORD`. If you use an existing local MySQL instead of Docker, point `api.env` at it
and create the `drenas_rentacar` database before `npm run db:reset`. An older checkout's
`server/.env` is still read when `api.env` does not exist. Do not commit `.env`, `api.env` or
`client/.env.local`.

## Development commands

| Command (from repository root) | Purpose |
|---|---|
| `npm run setup` | Create local env files with generated secrets |
| `npm run dev` | Start the web app and the .NET API |
| `npm run dev:client` / `npm run dev:api` | Start one of them |
| `npm run db:up` / `npm run db:down` | Start or stop the local MySQL container |
| `npm run db:migrate` | Apply pending MySQL migrations (the API's `migrate` command) |
| `npm run db:seed` | Insert development seed data (safe to rerun; set `SEED_ADMIN_PASSWORD` or a random owner password is printed) |
| `npm run db:reset` | Apply migrations and seed data |
| `npm --prefix client run lint` | Run frontend ESLint |
| `npm --prefix client run build` | Build the frontend for production |

The API's own tests run in its repository (`dotnet test`).

### Browser end-to-end tests

With a migrated and seeded database, install Chromium once and run the Playwright workflows. They
sign in as the seeded owner, so pass its password:

```sh
cd client
npx playwright install chromium
E2E_ADMIN_EMAIL=admin@nexorarentacar.com E2E_ADMIN_PASSWORD=<SEED_ADMIN_PASSWORD> npm run test:e2e
```

Playwright starts the .NET API (on port 5081) and the web app when they are not already running.

## Configuration

| Variable | Used by | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` | Web build | Public API base (`/api/v1` with `API_URL`) and site URL |
| `API_URL` | Web server | The .NET API that `/api/v1` and `/uploads` are forwarded to (`DOTNET_API_URL` is still read) |
| `STOREFRONT_EDGE_KEY` | Web server | Secret shared with the API's `STOREFRONT_EDGE_KEY`. With it, `proxy.ts` tells the API which company's store a request is for. Server-side only |
| `PLATFORM_DOMAIN` | Web server | Store subdomains, `{slug}.PLATFORM_DOMAIN` (default `nexorarent.com`, the platform domain in use today). Other hosts get the first company's store, as before |

The API's settings (database, JWT, CORS, object storage, migration account) are documented in
[multirent-api](https://github.com/iligashi/multirent-api#run-locally). See
[OPERATIONS.md](./OPERATIONS.md) for deployment, migration, health, backup, restore, and rollback
guidance.

## API overview

Base URL: `http://localhost:5080/api/v1` (or `/api/v1` through Next.js)

| Method | Route | Description |
|---|---|---|
| `POST` | `/auth/register` | Register a customer |
| `POST` | `/auth/login` | Sign in a customer of the store |
| `POST` | `/auth/staff/login` | Sign in a staff member (the admin area, at `/staff/login`); a second step asks for the two-factor code |
| `GET` | `/platform/companies` | Platform administration: companies (platform permissions and two-factor sign-in required) |
| `GET` | `/platform/audit` | Platform audit log with filters and paging |
| `GET` | `/cars` | Browse vehicles with filters and pagination |
| `GET` | `/cars/:id/availability` | Check vehicle availability for a date range |
| `GET` | `/locations` | List pickup and drop-off locations |
| `GET` | `/extras` | List bookable rental extras |
| `POST` | `/reservations` | Create a guest or authenticated reservation |
| `GET` | `/reservations/mine` | List the signed-in customer’s reservations |
| `GET` | `/admin/*` | Administrative APIs; authentication and role checks apply |

The availability check and reservation service use the same blocking reservation statuses. Reservation creation serializes updates by car to prevent overlapping requests from both succeeding.

## Repository layout

```text
client/                 Next.js application and Playwright browser tests
  app/                  Storefront, admin, platform and staff sign-in routes
  components/app/       MultiRent component kit (admin, platform, staff sign-in)
  components/           Storefront UI, layout and admin components
  e2e/                  Customer and admin browser workflows
  lib/                  API client, brand config, tenant branding and utilities
  stores/               Zustand state stores
scripts/                Local setup and the API runner (api.mjs)
docs/                   Redesign notes and the screenshots used in this README
```

The schema migrations and seed live in multirent-api (`src/NexoraRent.Infrastructure/Migrations`).

## Production and data safety

- This repository does **not** create a production deployment, managed database, object-storage bucket, backup schedule, or monitoring integration.
- The development seed creates an owner account (`admin@nexorarentacar.com`) whose password comes from `SEED_ADMIN_PASSWORD` or is generated randomly. Never run development seed/reset commands against production. (Express's migrations also inserted a local data snapshot with user accounts; the .NET `migrate` leaves it out, but databases migrated by Express still contain those rows.)
- Use separate least-privilege runtime and migration database users, strong unique JWT secrets, HTTPS, and durable object storage.
- Rate limits are kept in the API process's memory: run a single API instance, or the limits apply per instance.
- Audit rows are written before successful admin mutation responses are returned, but the audit write and business mutation are not an atomic transactional outbox.
- Backups, restore drills, provider-specific deployment, and rollback must be tested and documented outside this repository before accepting real customer bookings.

For the full release checklist and known limitations, read [Production operations](./OPERATIONS.md).

## Contributing

1. Create a focused branch from `main`.
2. Make changes with corresponding tests and documentation.
3. Run the relevant backend tests, frontend lint/build, and browser tests.
4. Open a pull request. CI runs database-backed tests, browser workflows, lint/build, and dependency audits.

Avoid committing credentials, customer data, local environment files, or generated test artifacts.

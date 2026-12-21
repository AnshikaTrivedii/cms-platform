# Orion Platform

Standalone internal Next.js application for Orion staff. Customer signage pages stay in Digital-Signage-Orion. This app has no database connection, Prisma client, or second business API: its Next.js route handlers are a session/BFF layer over the existing NestJS API.

Implemented: staff login/logout, overview, read-only device monitoring across all organizations, organization onboarding/activation, first-admin links, member creation/feature permissions, internal staff directory/creation, player releases, profile/theme, and billing administration. Support/reminders/reports are explicitly unfinished. Billing includes plans, manual subscriptions/device entitlements, provider invoice/payment visibility, webhook status, reconciliation and audit views. Live collection is disabled.

**The API changes are now applied to the original repository on its `dev` branch.** This portal is configured locally to use that API at `http://localhost:3001`, with the customer dashboard at `http://localhost:3000`. The additive billing migration was applied to the API’s existing configured database; no customer data was copied into another database. `main` and production hosting were left unchanged. See [dev connection](docs/dev-connection.md), [API patches](api-patches/README.md), [migration findings](docs/migration.md), [deployment](docs/deployment.md), and [verification](docs/verification.md).

## Local development

Use Node 22 LTS and npm. This workspace already has a private `.env.local` configured for the original dev API and a generated session secret. For a fresh checkout, copy `.env.example` to `.env.local`, configure the existing API origin and customer app origin, and set SESSION_PASSWORD to at least 32 random characters. Generate a value locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Do not commit it.

```sh
npm ci
npm run dev
```

Open http://localhost:3005. Sign in with an existing active platform user (SUPER_ADMIN, PLATFORM_ADMIN, SALES or SUPPORT). The database and accounts remain in the original API project. Production API origin: `https://api.orion-spectra.com`; the `/api/platform` prefix is added by server code, so do not include `/api` in ORION_API_URL.

No bearer token is exposed to JavaScript storage. An encrypted HttpOnly, host-only cookie holds the token for at most 12 hours; the server alone decrypts it. Production cookies require HTTPS. The API reloads role/status on each request. Logout removes the browser cookie; stateless API tokens otherwise expire normally. Cross-app SSO is not implemented. Only appearance preference is stored in localStorage.

## Checks

For a hosted dev/test deployment, see [Netlify + Render configuration](docs/netlify-render.md). Set the existing Render API origin in `ORION_API_URL`; the Next.js app remains a session/BFF layer over that same backend.

```sh
npm run lint
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests start an isolated API contract fixture and the Next.js dev server. They do not contact production. Actual NestJS authorization, tenant isolation, billing and webhook tests are included in the API patch and use an isolated PostgreSQL database. See the verification report for results and limits.

## Fleet monitoring

The Devices menu opens `/platform/devices`. All four platform roles can monitor devices across all organizations, filter by organization/status, search and page through results, and refresh manually or every 30 seconds. It includes heartbeat-based online/offline/warning status, unpaired devices, playback, health, player version and last seen. No device tokens or pairing secrets are returned, and the page does not issue device commands. Deploy the updated original dev API (`GET /api/platform/devices`) on Render along with this frontend update. No database migration is required.

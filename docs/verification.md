# Verification report — updated December 21, 2026

Initial verification used `/private/tmp/orion-platform-api-work`. Following authorization, both patches were applied to the original repository’s local `dev` branch and the additive billing migration was applied to its existing configured Supabase database. Existing customer tables and data were retained. `main`, AWS resources, DNS and production application deployments remain unchanged. The standalone app still contains no runtime imports or dependency links to the old project. See [dev connection](dev-connection.md) for the current connection and additional checks.

| Check | Result |
|---|---|
| New portal ESLint | Pass |
| New portal production build and TypeScript | Pass — Next.js 16.5.3 |
| BFF policy/body-limit unit checks | 5 passed |
| Playwright browser workflows | 5 passed |
| Actual NestJS/PostgreSQL integration suite | 14 scenarios passed (15 Node test entries including parent) |
| Existing player release/layout/location/scheduling regressions | 18 Node test entries passed; embedded location checks and 50 schedule assertions also passed |
| Existing customer frontend production build | Pass |
| Existing API production compilation | Pass |
| Existing worker compilation | Pass |
| CDK TypeScript check | Pass |
| Original 32 migrations plus additive billing migration | All 33 applied successfully to an isolated PostgreSQL 17 database |
| Patch application | Both patches applied to local `dev`; changes remain uncommitted and unpushed |

The new GitHub workflows use Node 22; local verification used the available Node 24 runtime. The original project remains on its existing framework/dependency versions. Prisma reports existing SetNull relation warnings outside the added billing models; these did not prevent migration or builds.

## Covered behavior

Browser tests exercise staff login/logout, HttpOnly/Lax session cookies, absence of bearer tokens from browser storage/session JSON, mutation-origin rejection, proxy allowlisting/header stripping, organization creation and customer invitation links, staff creation, plan/subscription assignment, restricted role navigation, unfinished reports and mobile navigation. The API contract fixture is local and contains only artificial users/data.

Separate integration tests boot the real compiled NestJS application and use PostgreSQL, exercising fresh API role/status checks, customer denial on staff routes, scoped-token rejection on customer endpoints, legacy SALES/SUPPORT header denial, nested tenant member ownership, organization onboarding/member permissions, invitation secret redaction, staff password protection, configured CORS, concurrent device creation/pairing quotas, manual billing changes and audit records, duplicate concurrent webhooks, retries after failure, reordered notifications, reconciliation, cross-customer and cross-invoice ownership, enrollment rollback below current device usage, and production disablement of the test provider.

A further real-browser smoke check connected the portal's BFF to the patched local NestJS API and isolated test DB. It successfully signed in, created/activated/updated an organization with blank optional contact fields, created a plan, assigned a manual subscription, loaded actual billing records/player release inventory, and checked that the mobile player release page did not overflow horizontally. The overview was visually inspected. Screenshots are local test artifacts and contain artificial staff/test records.

## External validation still required

- Review/commit/push the changes already applied on local `dev`, then deploy through the appropriate existing pipeline. The hosted API has not been redeployed; the local portal uses the original API running locally.
- Configure the new Amplify app/repository, runtime secret IAM access, staff DNS/TLS, and exact API/S3 origins. Runtime Secrets Manager retrieval and live hosting were not exercised without AWS credentials.
- Smoke-test a real signed APK upload/verification and direct S3 upload from the deployed staff origin; no production APK, Android signing tools or deployment credentials were supplied for this run.
- Select a payment provider and confirm country, currency, tax/self-service and delinquency requirements before a sandbox/live adapter is connected. Signature, retry and reconciliation behavior is implemented and tested with the development-only provider; no real payment was made or customer account restricted.

Support, reminders and real platform analytics intentionally remain unavailable, as agreed. Manual cancellation scheduling is a record only until automated billing policy/provider integration is selected. Invoice/payment/event/audit views show the latest 200 records; organization subscription history is complete.

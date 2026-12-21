# Original API dev connection

The standalone staff portal is connected to the existing NestJS API in `/Users/aman/Documents/Coding/Digital-Signage-Orion`. The API changes are applied to that repository's local `dev` branch at base commit `2ca6bd8c2afd2487e06263555fe101fa23a70028`. They are working-tree changes, not yet committed or pushed. The `main` branch remains at `4233f033fdc32f808ad17e360989f03efc049a23`; no hosted production app, AWS resource or DNS record was changed.

## Local apps

| Application | URL | Command and directory |
|---|---|---|
| Existing NestJS API | http://localhost:3001/api/ready | `npm run dev:api` in Digital-Signage-Orion |
| Existing customer dashboard | http://localhost:3000/login | `npm run start --workspace @orion/web -- --port 3000` in Digital-Signage-Orion, after `npm run build:web` |
| New staff portal | http://localhost:3005/login | `npm run dev` in cms-platform |

All three were started and checked. The staff app's private `.env.local` points to the local original API and customer dashboard; it contains a newly generated session encryption secret, not database credentials. Sign in with an existing active Orion platform account. No user's password was changed or a staff account created in the shared database for verification.

The original API retains the database/media configuration already in its environment files. Both its root and API-specific environment files point to the same existing Supabase database. The production documentation's AWS RDS deployment was not switched or redeployed. This application has no second business backend or production database.

## Database migration

Migration `20261219090000_platform_billing` was applied successfully to that existing configured database on December 19. It adds billing types, tables, indexes and foreign keys. It does not move customer data, enroll organizations, change device allowances, collect payments or revoke player tokens.

Counts immediately before and after migration were unchanged: 6 organizations, 8 users and 46 devices. The newly created plan and subscription tables contained zero rows. Historical rolled-back migration entries were inspected; none was unresolved, and no historical migration ledger entries were edited. Prisma reported one already-completed historical database migration absent from the dev source tree; the new migration deployed successfully without resetting or repairing that history.

Do not run a database reset or demo seed against this shared connection. The local test PostgreSQL database is only for automated integration tests and is not the API's development data source.

## Verification

On the actual dev working tree, API/customer dashboard/worker builds passed, the 14 new API scenarios passed (15 Node test entries with the parent), and the 18 existing player/layout/location/scheduling regression test entries passed. The staff app passed lint, five unit checks, production build and all five browser workflows. Automated data-writing tests used only the isolated test database/API fixture.

Final connection checks on December 21:

- API readiness returns 200 and the customer/staff login pages return 200.
- Existing customer identity/device endpoints and Android sync/app-update endpoints still reject missing authentication with 401, rather than disappearing or accepting unauthenticated requests.
- CORS accepts localhost:3000 and localhost:3005 and omits access permission for an unconfigured origin. Local-stack defaults also include the staff origin and validated local host variants.
- The staff session handler returns CSRF/session identity data without an API bearer token. A CSRF-protected staff login with deliberately invalid credentials reaches the original API and returns 401.

Existing valid customer/staff password login and a physical Android device were not exercised against the shared database; those flows were covered with isolated fixtures/regression tests. No real device heartbeat, pairing change, content assignment or shared customer data mutation was sent for the connection smoke check.

## Release state

Keep using local dev until these changes have been reviewed and committed/pushed on `dev`. A hosted staff app will need the updated API deployed at its intended hosted URL; `api.orion-spectra.com` was not redeployed by this task. Production Amplify/DNS/runtime-secret setup and real payment-provider integration remain separate from this local connection. Live collections stay disabled.

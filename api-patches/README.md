# Changes for the existing Orion repository

**Status:** both patches have been applied to the original repository’s local `dev` branch. The billing migration has been applied to that API’s existing configured database. Do not apply these patches again to the current working tree. The files and checksums below remain the original review/application artifacts. The dev changes have not been committed or pushed.

These exact patches target clean commit `2ca6bd8c2afd2487e06263555fe101fa23a70028`. They were developed in `/private/tmp/orion-platform-api-work`; that checkout is a validation workspace, not a second production backend. All production code belongs in the existing Orion API project. The original checkout was initially left unchanged; the user subsequently authorized applying these changes directly on `dev`, and that application is now complete.

1. **0001-platform-api-and-billing.patch**: scoped staff authentication/routes, role and invitation safeguards, CORS, transactional device quotas, additive billing schema/migration, provider-neutral billing/test provider, webhook receipt/retry/reconciliation processing, audit/metrics, focused real-database API tests and operational helpers.
2. **0002-deployment-and-portal-cutover.patch**: explicit staff API/S3 origins, billing dashboard metrics, a disposable database test gate in the existing deployment workflow, and an opt-in redirect from the old platform portal. It does not move the customer app or replace RDS.

Patch checksums are in manifest.json. From this new project:

```sh
node scripts/apply-api-patches.mjs /Users/aman/Documents/Coding/Digital-Signage-Orion --check
node scripts/apply-api-patches.mjs /Users/aman/Documents/Coding/Digital-Signage-Orion --apply
```

The first command only checks. The second requires filesystem write access to the original checkout. The helper refuses a different base revision, a dirty tree or mismatched patch contents. It applies both patches together and does not migrate or deploy anything. For another base revision, review/rebase the patches in a separate checkout rather than bypassing these checks blindly.

After application, in the API repository:

```sh
npm ci
npx prisma generate
npm run build:api
npm run build:web
npm run build:worker
```

For tests, provision an isolated localhost PostgreSQL database named `orion_platform_test`; set DATABASE_URL and ORION_TEST_DATABASE_URL to it. Apply migrations there, then run `npm run test:platform` and the existing focused player/layout/location/scheduling tests. The API integration runner rejects a non-local host or another database name. Production deployment uses the original migration pipeline and the same database. Do not use db push/reset or seed demo credentials against production.

Read docs/platform-billing.md added by the first patch for endpoint contracts, test signatures/fixtures, state semantics and reconciliation commands. Read this project's docs/deployment.md before production rollout. The staff portal requires the new /api/platform/auth, organization, user and billing routes; it will fail closed against the unpatched live API.

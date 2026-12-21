# Migration findings and checklist

Inspected source: `/Users/aman/Documents/Coding/Digital-Signage-Orion`, clean commit `2ca6bd8c2afd2487e06263555fe101fa23a70028`. This destination was empty and was not a Git repository.

## Verified architecture

- One Next.js 16.1.6 / React 19 application under apps/web originally hosted both customer /app and staff /platform.
- NestJS 11 under apps/api sets global /api prefix. Prisma 6.19.3 schema is prisma/schema.prisma, backed by PostgreSQL. Existing Organization.deviceLimit is already enforced on device creation/pairing.
- Roles: SUPER_ADMIN, PLATFORM_ADMIN, SALES, SUPPORT. User.platformRole is independent of customer memberships and feature permissions.
- Existing organization routes cover listing/creation/details/editing/activation, first-admin invitations, members, member permissions/roles and removal. Existing staff routes are GET/POST /api/platform-users. Player releases already use /api/platform/player-releases.
- Existing auth login/me/invitation routes use bearer tokens expiring in 12 hours. The old AuthProvider/api helper store/read orion.auth.token and active organization ID from localStorage.
- Existing deployment code and infra/aws/README.md specify Amplify WEB_COMPUTE SSR at orion-spectra.com, API at api.orion-spectra.com behind ALB/WAF, EC2 API/worker containers, RDS PostgreSQL, S3/CloudFront media and SQS. Production uses the existing Orion stack in ap-south-1. GitHub Actions migrates the existing DB before rolling application instances. Live AWS state was not audited.

## Frontend inventory

| Old staff route | Actual behavior | New app |
|---|---|---|
| /platform | Session-derived overview and navigation | Independent staff overview; no invented metrics |
| /platform/organizations | AccessManagementPanel | Organization directory/contact/allowance/activation plus tenant access |
| /platform/team | Same AccessManagementPanel | Separate internal staff directory and creation |
| /platform/settings | Profile, appearance and duplicate access-management tab | Staff profile/theme; team/org links live separately |
| /platform/player-releases | Live release upload/verification/activation and fleet status | Copied workflow using BFF, retaining direct S3 uploads |
| /platform/billing | Placeholder | Billing foundation implemented |
| /platform/reminders and /support | Placeholders | Clearly marked unavailable |
| /platform/reports | Hardcoded figures and simulated export toast | Clearly marked unavailable, no fabricated live data |

Copied local branding assets, theme/brand components and the player release page. Recreated the shared shell/access pages with independent local components/styles. The old shared shell also imported customer navigation, organization switching and client permissions; those concerns were removed from the staff app. There are no source imports, aliases or symlinks to the old repository.

## API corrections included in patches

CORS previously parsed a configured list but used origin:true. It now accepts only exact configured origins, supports native/server requests without Origin, and varies upload responses by allowed origin. CDK extends API and presigned S3 upload CORS with explicit staff origins.

All staff roles previously gained tenant ORG_ADMIN context by sending an organization header. Only administrators retain that legacy operational ability; SALES/SUPPORT must use staff endpoints or their genuine customer memberships. Staff-scoped tokens cannot access customer endpoints. Normal customer API paths and Android protocols remain unchanged.

Invitation directory responses no longer expose reusable tokens. Existing-account onboarding cannot reset a password or reactivate a suspended account merely by adding a membership or accepting an invitation. Staff accounts cannot be enrolled as customer members through these paths. These are intentional authorization corrections; existing users accepting a customer invitation must provide their existing password.

Device creation, pairing, administrative quota edits and subscription assignment use the same organization-row lock. Plan assignment and quota/audit changes are atomic. A tracked API TypeScript build cache could omit output files in a clean checkout, so API release builds disable incremental compilation.

## Cutover checklist

- [x] Inspect pages, dependencies, API routes, role checks, schema and deployment code.
- [x] Build independently in this project with cookie/BFF authentication.
- [x] Prepare exact API/schema/security/infrastructure patches and focused tests.
- [x] Validate additive migrations and unchanged customer/player builds/tests in a temporary checkout.
- [x] Apply patches to the original repository’s `dev` branch. Review/commit/push remains a separate step.
- [x] Apply the additive billing migration to the dev API’s existing configured database.
- [ ] Deploy reviewed API changes through the existing production pipeline.
- [ ] Configure staff hosting, runtime secret, exact origins, TLS and DNS.
- [ ] Validate all roles against the deployed API, then optionally set NEXT_PUBLIC_PLATFORM_URL on the old frontend and rebuild it.
- [ ] Obtain live-provider/country/currency/tax/self-service and delinquency decisions before connecting real collections.

## Current development connection

The portal’s private local configuration points to the original API at http://localhost:3001; customer pages remain at http://localhost:3000 and staff pages at http://localhost:3005. The API uses the existing Supabase connection already stored in its environment files. Production documentation describes AWS RDS, but no AWS configuration or production deployment was changed. See dev-connection.md for verification and startup commands.

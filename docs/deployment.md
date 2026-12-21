# Deploy the staff application

For the current testing setup, use [Netlify with the existing Render dev API](netlify-render.md). The Amplify/AWS instructions below remain an alternative production deployment path.

The new app defaults to `staff.orion-spectra.com`. No new API service or database is required. The API patches are already applied on the original repository’s local `dev` branch; they must be reviewed and deployed before connecting a hosted staff app. No AWS resources or DNS records were changed during implementation.

## Existing API

The local `dev` working tree already contains both patches; do not reapply them. Review the dev changes, generate Prisma and run checks in the original repository before any release. Its existing GitHub workflow deploys the Orion stack, runs additive migrations against the same RDS database, and rolls API/worker instances. The patch adds a disposable PostgreSQL test job before production deployment. Review the CloudFormation diff: it must not replace RDS or alter customer/player protocols.

Set production GitHub variable `PLATFORM_FRONTEND_ORIGINS=https://staff.orion-spectra.com`. Add any required Amplify branch origin explicitly; do not use wildcards. CDK includes these origins in API CORS and S3 upload CORS, retaining existing customer origins. Do not enable test billing in production.

## Separate Amplify application

1. Put this independent project in its own repository and connect a separate Amplify application/production branch. Use WEB_COMPUTE / Next.js SSR and the included amplify.yml. This is a root app, not the old apps/web monorepo.
2. Set `ORION_API_URL=https://api.orion-spectra.com`, `STAFF_APP_ORIGIN=https://staff.orion-spectra.com`, `CUSTOMER_APP_URL=https://orion-spectra.com`, `SESSION_SECRET_ARN=<secret ARN>`, and `SESSION_SECRET_REGION=ap-south-1`.
3. Store a plain cryptographically random string of at least 32 characters in Secrets Manager. Assign an Amplify SSR **compute runtime role** with only `secretsmanager:GetSecretValue` on that secret ARN and the needed KMS decrypt grant if using a customer-managed key. Do not put SESSION_PASSWORD in Amplify build variables. The SDK uses runtime IAM credentials; no AWS access keys are stored here.
4. The build script copies only the allowlisted non-secret configuration into `.env.production`; it refuses to bundle SESSION_PASSWORD. The session key is fetched at runtime and cached briefly. Missing/denied secrets fail closed with a session-unavailable response. Changing the key signs users out; coordinate rotation across instances.
5. Add staff.orion-spectra.com as the Amplify custom domain. Complete its certificate validation and add the CNAME/verification records supplied by Amplify at the current DNS provider. Preserve existing apex/www/api/media records.
6. Deploy and test over HTTPS. The production cookie is `__Host-orion_staff`, Secure/HttpOnly/SameSite=Lax with no Domain attribute. It must never be shared across customer/staff subdomains. Do not configure rewrites that turn /api/* BFF routes into a static SPA fallback.

If the Amplify branch preview needs login, configure its exact STAFF_APP_ORIGIN for that deployment and add that origin to the API/S3 configuration. Rebuild after configuration changes. A statically built layout includes the customer URL selected at build time.

## Smoke checks and rollback

Check login/logout, role-specific navigation and direct API denials, organizations/activation/invitations, tenant member permissions, staff creation, manual subscriptions, and presigned APK uploads. Check that browser storage/network JSON never contains an API bearer token. Confirm the existing customer dashboard and Android heartbeat/sync remain functional.

Billing metrics added to the existing CloudWatch namespace/dashboard: BillingWebhookProcessed, BillingWebhookFailure, BillingWebhookInvalid and BillingReconciliationSuccess. Investigate FAILED events and stale reconciliation timestamps from the portal; use the audited CLI/endpoint in the API billing guide. No live collection or automatic account restrictions are enabled.

After validation, optionally set `NEXT_PUBLIC_PLATFORM_URL=https://staff.orion-spectra.com` on the old Amplify app and rebuild. Its existing /platform layout then redirects staff to the same path on the new app, dropping query strings and requiring a separate login. Leaving the variable unset preserves the old portal during rollout.

Rollback by removing that cutover variable/redeploying the prior frontend and API images. Retain the additive billing tables and historical audit data; do not run destructive down migrations or restore a new database. Keep the old customer routes and frontend in place throughout.

Live-provider integration remains blocked on provider, billing country, currency, tax requirements, customer self-service, delinquency/grace-period policy, sandbox credentials, production credentials and webhook configuration. Production hosting also requires the new Git repository connection, Amplify/DNS access and runtime IAM/secret setup.

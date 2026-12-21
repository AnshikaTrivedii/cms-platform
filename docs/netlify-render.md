# Netlify staff portal with the existing Render dev API

Deploy this project as a Next.js application on Netlify. Keep the existing NestJS API on Render and its existing database. The included netlify.toml selects `npm run build`, `.next`, and Node 22. Netlify's automatically managed OpenNext adapter provides the server route handlers required by the authentication/BFF layer; this is not a static export. Do not add an SPA catch-all redirect or run the Amplify-only write-runtime-env script on Netlify.

## Netlify environment variables

Set these through the Netlify UI, CLI, or API for the deployment context you are testing:

| Variable | Value | Needed scope |
|---|---|---|
| ORION_API_URL | `https://your-existing-dev-api.onrender.com` | Functions; also Builds if using a single shared scope |
| STAFF_APP_ORIGIN | `https://your-staff-dev-site.netlify.app` | Functions; also Builds if using a single shared scope |
| CUSTOMER_APP_URL | The existing customer dashboard's HTTPS origin | Builds and Functions |
| SESSION_PASSWORD | A private random secret of at least 32 characters | Functions; mark as secret |

If your plan/UI does not expose separate scopes, make the variables available to all scopes. The session password is used by server code only and must never have a NEXT_PUBLIC_ prefix. SESSION_SECRET_ARN and AWS credentials are not needed when using SESSION_PASSWORD on Netlify. Do not copy local database credentials, the API JWT secret, or your local .env.local into the frontend deployment.

ORION_API_URL must contain only the API origin, with no `/api`, query, or credentials. Server code appends `/api/platform`. The rendered site remains a production Next.js build even when its API/deploy context is named dev: keep Netlify's default NODE_ENV rather than setting it to development. This preserves HTTPS enforcement and Secure/HttpOnly session cookies.

STAFF_APP_ORIGIN must exactly match the HTTPS address opened in the browser. A stable separate Netlify dev site is the simplest initial setup. For a branch deploy/preview, configure that deployment's exact origin rather than using a wildcard or disabling the origin/CSRF checks. Redeploy after changing variables. CUSTOMER_APP_URL is read during the build for customer-dashboard links and invitation acceptance links.

Netlify documentation: [Next.js/OpenNext](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [function environment variables](https://docs.netlify.com/build/functions/environment-variables/). Values declared only in netlify.toml are not function runtime variables.

## Existing Render API

The original repository's changes currently exist in the local dev working tree and have not been committed or pushed. Review/push those changes and deploy that dev revision on the existing Render API before connecting the hosted staff portal. An older Render deployment will not have the new `/api/platform/auth/*` routes. Do not create another backend or replace its database.

- Retain the API's existing DATABASE_URL, JWT_SECRET, media and player settings.
- Apply any pending additive billing migration against the database used by that Render deployment. It was already applied to the existing configured Supabase database during local integration; if Render uses that same database, do not reset, seed, or copy customer data. A different existing dev database needs its own migration status checked.
- Add the exact Netlify staff origin to the Render API's configured CORS_ORIGINS list, retaining every existing customer-dashboard origin. CORS is not a substitute for the API's role checks. Requests from the BFF are server-to-server; the explicit origin list continues to protect browser access.
- For direct presigned player APK uploads, include the same staff origin in the existing storage bucket's upload CORS rules. Large APKs should continue to upload directly to storage, not through Netlify functions.
- Keep the customer dashboard and Android endpoints on their current paths and keep test/live billing credentials disabled until separately configured. No customer portal redirect is required for this test deployment.

## Check after deployment

Confirm Render `/api/ready` returns 200, then open the Netlify `/login` page and sign in with an existing active platform account. Confirm session JSON and browser storage contain no API bearer token. Check organization/team permissions and billing reads, and verify the existing customer login/player workflows separately. A 404 from `/api/platform/auth/me` indicates an API deployment missing the patches; a 401 without a session is expected. A 403 during a mutation can indicate an incorrect STAFF_APP_ORIGIN or CSRF token. Session-unavailable responses also warrant checking Functions-scoped variables and Render connectivity.

This setup has been prepared locally; no Netlify site or Render deployment was created or changed by these configuration edits.

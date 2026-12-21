import { writeFileSync } from "node:fs";
// Only non-secret runtime configuration belongs in Amplify's SSR bundle.
const names = [
  "ORION_API_URL",
  "STAFF_APP_ORIGIN",
  "CUSTOMER_APP_URL",
  "SESSION_SECRET_ARN",
  "SESSION_SECRET_REGION",
];
for (const name of [
  "ORION_API_URL",
  "STAFF_APP_ORIGIN",
  "CUSTOMER_APP_URL",
  "SESSION_SECRET_ARN",
])
  if (!process.env[name])
    throw new Error(`${name} is required for Amplify deployment`);
if (process.env.SESSION_PASSWORD)
  throw new Error(
    "Use runtime SESSION_SECRET_ARN on Amplify; do not bundle SESSION_PASSWORD",
  );
writeFileSync(
  ".env.production",
  names
    .filter((name) => process.env[name])
    .map((name) => `${name}=${JSON.stringify(process.env[name])}`)
    .join("\n") + "\n",
  { mode: 0o600 },
);

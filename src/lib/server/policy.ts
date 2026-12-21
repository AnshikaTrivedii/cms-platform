// Deliberately independent of Next.js so the forwarding boundary can be tested.
const id = "[A-Za-z0-9_-]+";
const rules: Array<[RegExp, string[]]> = [
  [/^devices$/, ["GET"]],
  [/^organizations$/, ["GET", "POST"]],
  [new RegExp(`^organizations/${id}$`), ["GET", "PATCH"]],
  [new RegExp(`^organizations/${id}/activate$`), ["PATCH"]],
  [new RegExp(`^organizations/${id}/first-admin-invitations$`), ["POST"]],
  [new RegExp(`^organizations/${id}/members$`), ["GET", "POST"]],
  [new RegExp(`^organizations/${id}/members/invitations$`), ["POST"]],
  [new RegExp(`^organizations/${id}/members/${id}$`), ["DELETE"]],
  [
    new RegExp(`^organizations/${id}/members/${id}/(role|permissions)$`),
    ["PATCH"],
  ],
  [/^users$/, ["GET", "POST"]],
  [/^player-releases$/, ["GET", "POST"]],
  [new RegExp(`^player-releases/${id}/apk$`), ["PUT"]],
  [new RegExp(`^player-releases/${id}/confirm$`), ["POST"]],
  [new RegExp(`^player-releases/${id}/(activate|deactivate)$`), ["PATCH"]],
  [/^billing\/(plans|subscriptions)$/, ["GET", "POST"]],
  [/^billing\/(invoices|payments|events|audit)$/, ["GET"]],
  [new RegExp(`^billing/subscriptions/${id}$`), ["PATCH"]],
  [new RegExp(`^billing/subscriptions/${id}/reconcile$`), ["POST"]],
];
export function allowed(path: string, method: string) {
  return rules.some(
    ([pattern, methods]) => pattern.test(path) && methods.includes(method),
  );
}
export function trustedMutation(
  origin: string | null,
  expected: string,
  csrf: string | null,
  stored: string | undefined,
) {
  return (
    origin === new URL(expected).origin &&
    Boolean(stored && csrf && csrf === stored)
  );
}
export function apiOrigin(value: string | undefined, production: boolean) {
  if (!value && production) throw new Error("ORION_API_URL is required");
  const url = new URL(value || "http://localhost:3001");
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !["https:", "http:"].includes(url.protocol)
  )
    throw new Error("ORION_API_URL must be an HTTP(S) origin");
  if (production && url.protocol !== "https:")
    throw new Error("Production API requires HTTPS");
  return url.origin;
}

import "server-only";
import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { randomBytes } from "node:crypto";
import { isStaff } from "../roles";
import { apiOrigin, trustedMutation } from "./policy";
import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

let cachedSecret: { value: string; until: number } | undefined;
async function sessionPassword() {
  if (process.env.SESSION_PASSWORD) {
    if (process.env.SESSION_PASSWORD.length < 32)
      throw new Error("Session password is too short");
    return process.env.SESSION_PASSWORD;
  }
  if (!process.env.SESSION_SECRET_ARN)
    throw new Error("A session secret is required");
  if (cachedSecret && cachedSecret.until > Date.now())
    return cachedSecret.value;
  const client = new SecretsManagerClient({
    region:
      process.env.SESSION_SECRET_REGION ||
      process.env.AWS_REGION ||
      "ap-south-1",
  });
  const result = await client.send(
    new GetSecretValueCommand({ SecretId: process.env.SESSION_SECRET_ARN }),
  );
  if (!result.SecretString || result.SecretString.length < 32)
    throw new Error("Invalid session secret");
  cachedSecret = { value: result.SecretString, until: Date.now() + 60_000 };
  return cachedSecret.value;
}

type Session = { accessToken?: string; expiresAt?: number; csrf?: string };
export type StaffUser = {
  id: string;
  fullName: string;
  email: string;
  platformRole: import("../roles").PlatformRole;
};
export const privateHeaders = {
  "Cache-Control": "no-store, private",
  Vary: "Cookie",
};
export function config() {
  const production = process.env.NODE_ENV === "production";
  const origin =
    process.env.STAFF_APP_ORIGIN ||
    (!production ? "http://localhost:3005" : "");
  if (!origin || (production && new URL(origin).protocol !== "https:"))
    throw new Error("STAFF_APP_ORIGIN must be configured");
  return {
    origin: new URL(origin).origin,
    api: apiOrigin(process.env.ORION_API_URL, production),
    production,
  };
}
export async function session() {
  const { production } = config();
  const password = await sessionPassword();
  return getIronSession<Session>(await cookies(), {
    password,
    cookieName: production ? "__Host-orion_staff" : "orion_staff",
    ttl: 12 * 60 * 60,
    cookieOptions: {
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      path: "/",
      maxAge: 12 * 60 * 60,
    },
  });
}
export function csrfToken() {
  return randomBytes(32).toString("hex");
}
export function checkCsrf(request: Request, data: Session) {
  return trustedMutation(
    request.headers.get("origin"),
    config().origin,
    request.headers.get("x-csrf-token"),
    data.csrf,
  );
}
export async function upstream(path: string, init?: RequestInit) {
  return fetch(`${config().api}/api/platform/${path}`, {
    ...init,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(path.endsWith("/apk") ? 120_000 : 30_000),
  });
}
export async function identity(
  data: Session,
): Promise<{ user: StaffUser | null; status: number }> {
  if (!data.accessToken || !data.expiresAt || data.expiresAt <= Date.now())
    return { user: null, status: 401 };
  const response = await upstream("auth/me", {
    headers: { Authorization: `Bearer ${data.accessToken}` },
  });
  if (!response.ok) return { user: null, status: response.status };
  const user = await response.json();
  return isStaff(user.platformRole)
    ? { user, status: 200 }
    : { user: null, status: 403 };
}
export function clearAuth(data: Session) {
  delete data.accessToken;
  delete data.expiresAt;
}

import { readText, RequestTooLarge } from "@/lib/server/request-body";
import { NextResponse } from "next/server";
import {
  session,
  checkCsrf,
  upstream,
  csrfToken,
  privateHeaders,
} from "@/lib/server/session";
import { isStaff } from "@/lib/roles";
export async function POST(request: Request) {
  try {
    const data = await session();
    if (!checkCsrf(request, data))
      return NextResponse.json(
        { message: "Invalid request" },
        { status: 403, headers: privateHeaders },
      );
    const text = await readText(request, 8192);
    const body = JSON.parse(text);
    if (typeof body.email !== "string" || typeof body.password !== "string")
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 },
      );
    const response = await upstream("auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
    });
    if (!response.ok)
      return NextResponse.json(
        {
          message:
            response.status === 429
              ? "Too many attempts. Try again later."
              : response.status >= 500
                ? "The Orion API is unavailable"
                : "Unable to sign in with these credentials",
        },
        {
          status: response.status >= 500 ? 503 : response.status,
          headers: privateHeaders,
        },
      );
    const login = await response.json();
    const expiry = Date.parse(login.expiresAt);
    if (
      !isStaff(login.user?.platformRole) ||
      typeof login.accessToken !== "string" ||
      !Number.isFinite(expiry) ||
      expiry <= Date.now()
    )
      return NextResponse.json(
        { message: "Staff access is required" },
        { status: 403, headers: privateHeaders },
      );
    data.accessToken = login.accessToken;
    data.expiresAt = Math.min(expiry, Date.now() + 12 * 60 * 60 * 1000);
    data.csrf = csrfToken();
    await data.save();
    return NextResponse.json(
      {
        user: {
          id: login.user.id,
          fullName: login.user.fullName,
          email: login.user.email,
          platformRole: login.user.platformRole,
        },
        csrf: data.csrf,
      },
      { headers: privateHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof RequestTooLarge
            ? "Request too large"
            : error instanceof SyntaxError
              ? "Invalid JSON"
              : "Sign-in is unavailable",
      },
      {
        status:
          error instanceof RequestTooLarge
            ? 413
            : error instanceof SyntaxError
              ? 400
              : 503,
        headers: privateHeaders,
      },
    );
  }
}

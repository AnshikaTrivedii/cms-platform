import { NextResponse } from "next/server";
import { sessionFailure } from "@/lib/server/session-diagnostics";
import {
  session,
  identity,
  csrfToken,
  clearAuth,
  privateHeaders,
} from "@/lib/server/session";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const data = await session();
    if (!data.csrf) {
      data.csrf = csrfToken();
      await data.save();
    }
    const result = await identity(data);
    if (result.status >= 500)
      return NextResponse.json(
        { message: "The Orion API is unavailable. Try again shortly." },
        { status: 503, headers: privateHeaders },
      );
    if (!result.user) {
      clearAuth(data);
      await data.save();
    }
    return NextResponse.json(
      { user: result.user, csrf: data.csrf },
      { headers: privateHeaders },
    );
  } catch (error) {
    const failure = sessionFailure(error);
    console.error("Staff session unavailable", failure);
    return NextResponse.json(
      {
        message:
          "Session unavailable. Check server configuration and API connectivity.",
        code: failure.code,
      },
      { status: 503, headers: privateHeaders },
    );
  }
}

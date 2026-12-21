import { NextResponse } from "next/server";
import { allowed } from "@/lib/server/policy";
import {
  session,
  checkCsrf,
  identity,
  upstream,
  clearAuth,
  privateHeaders,
} from "@/lib/server/session";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
async function forward(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  if (!allowed(path, request.method))
    return NextResponse.json(
      { message: "Route not available" },
      { status: 404, headers: privateHeaders },
    );
  try {
    const data = await session();
    if (!["GET", "HEAD"].includes(request.method) && !checkCsrf(request, data))
      return NextResponse.json(
        { message: "Invalid request" },
        { status: 403, headers: privateHeaders },
      );
    const actor = await identity(data);
    if (!actor.user) {
      if (actor.status === 401 || actor.status === 403) {
        clearAuth(data);
        await data.save();
      }
      return NextResponse.json(
        {
          message:
            actor.status >= 500
              ? "The Orion API is unavailable"
              : "Staff session required",
        },
        {
          status: actor.status >= 500 ? 503 : actor.status,
          headers: privateHeaders,
        },
      );
    }
    const headers = new Headers({
      Authorization: `Bearer ${data.accessToken}`,
    });
    if (request.headers.get("content-type"))
      headers.set("Content-Type", request.headers.get("content-type")!);
    // Never forward caller Authorization, cookies, tenant headers or arbitrary hosts.
    const init: RequestInit & { duplex?: "half" } = {
      method: request.method,
      headers,
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
      init.duplex = "half";
    }
    const response = await upstream(
      `${path}${new URL(request.url).search}`,
      init,
    );
    if (response.status === 401) {
      clearAuth(data);
      await data.save();
    }
    // Upstream redirects and Set-Cookie headers must not cross the BFF boundary.
    if (response.status >= 300 && response.status < 400)
      return NextResponse.json(
        { message: "Unexpected API redirect" },
        { status: 502, headers: privateHeaders },
      );
    return new Response(response.body, {
      status: response.status,
      headers: {
        ...privateHeaders,
        "Content-Type":
          response.headers.get("content-type") || "application/json",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "The Orion API is unavailable. Try again shortly." },
      { status: 503, headers: privateHeaders },
    );
  }
}
export {
  forward as GET,
  forward as POST,
  forward as PATCH,
  forward as PUT,
  forward as DELETE,
};

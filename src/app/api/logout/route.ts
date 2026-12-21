import { NextResponse } from "next/server";
import { session, checkCsrf, privateHeaders } from "@/lib/server/session";
export async function POST(request: Request) {
  const data = await session();
  if (!checkCsrf(request, data))
    return NextResponse.json(
      { message: "Invalid request" },
      { status: 403, headers: privateHeaders },
    );
  data.destroy();
  return NextResponse.json({ ok: true }, { headers: privateHeaders });
}

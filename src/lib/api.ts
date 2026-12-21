let csrf: string | null = null;
export function setCsrf(value: string | null) {
  csrf = value;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public payload: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const url = path.startsWith("/api/platform/")
    ? path.replace("/api/platform/", "/api/gateway/")
    : path;
  if (!url.startsWith("/api/") || url.startsWith("//"))
    throw new Error("Only same-origin API requests are permitted");
  const headers = new Headers(options?.headers);
  if (options?.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  if (csrf) headers.set("x-csrf-token", csrf);
  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload =
    response.status === 204
      ? null
      : response.headers.get("content-type")?.includes("application/json")
        ? await response.json()
        : await response.text();
  if (!response.ok) {
    if (response.status === 401)
      window.dispatchEvent(new Event("orion:session-expired"));
    throw new ApiError(
      payload?.message
        ? String(payload.message)
        : `Request failed (${response.status})`,
      response.status,
      payload,
    );
  }
  return payload as T;
}

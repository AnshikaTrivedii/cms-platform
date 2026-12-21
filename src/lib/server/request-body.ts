export class RequestTooLarge extends Error {}
/** Bound memory use even when a caller omits or lies about Content-Length. */
export async function readText(request: Request, maximumBytes: number) {
  if (Number(request.headers.get("content-length")) > maximumBytes)
    throw new RequestTooLarge();
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maximumBytes) {
      await reader.cancel();
      throw new RequestTooLarge();
    }
    chunks.push(value);
  }
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(output);
}

import * as answer from "./answer.js";
import * as range from "./range.js";

export async function located(ctx, id) {
  const file = await ctx.entities.file.findOne({ id });
  if (file === null || !file.mode || (await ctx.entities.mode.findOne({ id: file.mode.id })) === null) return null;
  return file;
}

export async function bytes(ctx) {
  const file = await located(ctx, ctx.params.id);
  if (file === null) return answer.missing(`[vega] no file ${ctx.params.id} in this daemon`);
  const size = await Deno.stat(file.mount).then((stat) => stat.size, () => null);
  if (size === null) return answer.missing(`[vega] the bytes of "${file.path}" are gone from ${file.mount}`);
  const asked = range.parse(ctx.request.headers.get("range"), size);
  const headers = {
    "content-type": file.mime,
    "accept-ranges": "bytes",
    etag: `"${file.hash.slice(0, 16)}"`,
    "cache-control": "private, no-cache",
  };
  if (asked.status === 416) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}` } });
  if (size === 0) return new Response(null, { status: 200, headers: { ...headers, "content-length": "0" } });
  return new Response(await range.slice(file.mount, asked.start, asked.end), {
    status: asked.status,
    headers: {
      ...headers,
      "content-length": String(asked.end - asked.start + 1),
      ...(asked.status === 206 && { "content-range": `bytes ${asked.start}-${asked.end}/${size}` }),
    },
  });
}

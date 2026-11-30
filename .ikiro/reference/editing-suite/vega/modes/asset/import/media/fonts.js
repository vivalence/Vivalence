import { fromFileUrl, join } from "@std/path";
import * as answer from "./answer.js";

export function sheet(ctx) {
  const token = ctx.request.url.query.token;
  const query = token === undefined ? "" : `?token=${encodeURIComponent(token)}`;
  const css = ctx.domain.glyphs.sheet(ctx.request.url.nature, query);
  const headers = {
    "content-type": "text/css; charset=utf-8",
    "cache-control": "private, no-cache",
  };
  return new Response(css, { headers });
}

export async function file(ctx) {
  const wanted = `${ctx.params.family}/${ctx.params.file}`;
  const files = Object.values(ctx.domain.glyphs.FACES)
    .filter((face) => face.file)
    .map((face) => face.file);
  if (!files.includes(wanted)) {
    return answer.missing(
      `[vega] no font file ${wanted} — the faces with a file are ${files.join(", ")}`,
    );
  }
  const held = await Deno.open(join(fromFileUrl(ctx.domain.glyphs.FONTS), wanted), { read: true });
  const headers = { "content-type": "font/ttf", "cache-control": "private, max-age=86400" };
  return new Response(held.readable, { headers });
}

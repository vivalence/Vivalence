import { basename, dirname, join } from "@std/path";
import { FRAMES, PEAKS } from "../schematics.js";
import * as answer from "./answer.js";
import * as checked from "./checked.js";
import * as engine from "./engine.js";
import * as facts from "./facts.js";
import * as frames from "./frames.js";
import * as serve from "./serve.js";

export async function present(path) {
  return Deno.stat(path).then(() => true, () => false);
}

export async function keep(path, make) {
  await Deno.mkdir(dirname(path), { recursive: true });
  const partial = join(dirname(path), `.${crypto.randomUUID()}.${basename(path)}`);
  try {
    await make(partial);
    await Deno.rename(partial, path);
  } finally {
    await Deno.remove(partial).catch(() => {});
  }
  return path;
}

export async function picture(ctx, file, count, height) {
  const path = join(ctx.mode.mountpoint.absolute, "strips", `${file.hash.slice(0, 16)}.${count}x${height}.png`);
  if (await present(path)) return path;
  const read = await facts.read(ctx, file.mount, file.path);
  if (!read.pictures) throw new ctx.domain.Refusal(`[vega] "${file.path}" holds no picture — it has no frames to draw`);
  const held = engine.of(ctx);
  return keep(path, async (partial) => {
    if (read.still) return frames.still(held, file.mount, count, height, partial);
    const made = await held.strip(file.mount, { count, height });
    await Deno.copyFile(made, partial);
    await Deno.remove(made);
  });
}

export async function framed(ctx, id, count, height) {
  const file = await serve.located(ctx, id);
  if (file === null) return answer.missing(`[vega] no file ${id} in this daemon`);
  const wrong = [...FRAMES.errors({ count, height })];
  if (wrong.length) return answer.missing(`[vega] frames ask count and height: ${wrong.map((one) => `${one.instancePath} ${one.message}`).join("; ")}`, 400);
  try {
    const path = await picture(ctx, file, count, height);
    return new Response((await Deno.open(path, { read: true })).readable, {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=31536000, immutable" },
    });
  } catch (error) {
    if (error instanceof ctx.domain.Refusal) return answer.missing(error.message, 422);
    throw error;
  }
}

export function strip(ctx) {
  const asked = ctx.request.url.query;
  return framed(ctx, ctx.params.id, Number(asked.count), Number(asked.height));
}

export function poster(ctx) {
  return framed(ctx, ctx.params.id, 1, Number(ctx.request.url.query.height));
}

export async function peaks(ctx) {
  const asked = checked.checked(ctx, PEAKS, ctx.input, "peaks");
  const file = await serve.located(ctx, asked.id);
  if (file === null) throw new ctx.domain.Refusal(`[vega] no file ${asked.id} in this daemon`);
  const path = join(ctx.mode.mountpoint.absolute, "peaks", `${file.hash.slice(0, 16)}.${asked.buckets}.json`);
  if (await present(path)) return JSON.parse(await Deno.readTextFile(path));
  const read = await facts.read(ctx, file.mount, file.path);
  if (!read.sounds) throw new ctx.domain.Refusal(`[vega] "${file.path}" holds no sound — it has no wave to draw`);
  const numbers = (await engine.of(ctx).peaks(file.mount, { buckets: asked.buckets })).map((one) => Math.round(one * 10000) / 10000);
  await keep(path, (partial) => Deno.writeTextFile(partial, JSON.stringify(numbers)));
  return numbers;
}

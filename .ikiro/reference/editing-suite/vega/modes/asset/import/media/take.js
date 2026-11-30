import { COMMIT } from "../schematics.js";
import * as checked from "./checked.js";
import * as facts from "./facts.js";
import * as intake from "./intake.js";

export async function stamp(ctx, slug) {
  return (await ctx.entities.literal.plan({ asset: slug })).at(-1).stamp;
}

export async function* bring(ctx) {
  const slug = ctx.request.headers.get("x-viva-asset");
  if (slug === undefined) throw new ctx.domain.Refusal("[vega] a take is brought for an asset — name it in the x-viva-asset header");
  const asset = await ctx.entities.literal.named(slug);
  if (asset.ontology !== "asset") throw new ctx.domain.Refusal(`[vega] "${slug}" is a ${asset.ontology} — a take is kept for an asset`);
  if (asset.traits.includes("SOURCED")) {
    throw new ctx.domain.Refusal(`[vega] "${slug}" is sourced — its bytes are its take, commit them from the intake`);
  }
  const current = await stamp(ctx, slug);
  const held = await ctx.entities.note.taken(current);
  if (held !== null) throw new ctx.domain.Refusal(`[vega] "${slug}" keeps a take at ${current} already — change its recipe to bring another`);
  const name = intake.named(ctx);
  const landed = await intake.land(ctx, name);
  yield { stage: "received", name, asset: slug, path: landed.path, mime: landed.mime, bytes: landed.bytes };
  const { file, read } = await intake.settle(ctx, landed, name);
  yield { stage: "probed", name, asset: slug, ...facts.described(read, file) };
  await ctx.entities.note.take({ literal: asset, stamp: current, ...facts.taken(read, file) }, ctx.mode);
  yield { stage: "kept", asset: slug, stamp: current, mark: "kept", id: file.id, path: file.path };
}

export async function commit(ctx) {
  const asked = checked.checked(ctx, COMMIT, ctx.input, "a commit");
  const file = await ctx.entities.file.findOne({ path: asked.path, mode: ctx.mode.entity.id });
  if (file === null) throw new ctx.domain.Refusal(`[vega] "${asked.path}" is not in the intake — receive it first`);
  const read = await facts.read(ctx, file.mount, asked.path);
  const kind = facts.chosen(ctx, read, asked.kind, asked.path);
  const stem = file.path.split("/").pop().replace(/\.[^.]+$/, "").replace(/\.[0-9a-f]{8}$/, "");
  const slug = asked.slug ?? stem.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug === "") throw new ctx.domain.Refusal(`[vega] "${asked.path}" has no name to slug — give the asset a slug`);
  const held = await ctx.entities.literal.findOne({ slug });
  if (held !== null && !held.traits.includes("SOURCED")) {
    throw new ctx.domain.Refusal(`[vega] "${slug}" stands as a ${held.ontology} that is not sourced — a commit would replace it; give another slug`);
  }
  const literal = await ctx.call["/asset"]({
    user: ctx.user,
    mode: ctx.mode,
    input: {
      slug,
      name: asked.name ?? stem,
      sourced: { file: file.path, hash: file.hash.slice(0, 16) },
      symbols: [`kind.${kind}`, "source.camera"],
    },
  });
  await ctx.entities.note.take(
    { literal: await ctx.entities.literal.named(slug), stamp: await stamp(ctx, slug), ...facts.taken(read, file) },
    ctx.mode,
  );
  return literal;
}

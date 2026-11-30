import paladin from "@vivalence/paladin";
import * as facts from "./facts.js";
import * as types from "./types.js";

export function named(ctx) {
  const header = ctx.request.headers.get("x-viva-name");
  const name = (header === undefined ? "" : decodeURIComponent(header)).split("/").pop();
  if (!name) throw new ctx.domain.Refusal("[vega] a file comes with its name in the x-viva-name header");
  return name;
}

export async function land(ctx, name) {
  const body = ctx.request.stream();
  if (body === null) throw new ctx.domain.Refusal(`[vega] "${name}" came with no bytes — the request body is the file`);
  const declared = ctx.request.headers.get("content-type");
  const type = types.of(name, declared === undefined ? "" : declared);
  if (type === null) {
    throw new ctx.domain.Refusal(`[vega] "${name}" is no picture, no movie and no sound the intake takes — ${Object.keys(types.EXTENSIONS).join(", ")}`);
  }
  return paladin.write.stream(ctx.mode.mountpoint, { path: `intake/${name}`, mime: type }, body);
}

export async function settle(ctx, landed, name) {
  const read = await facts.read(ctx, landed.mount, name).catch(async (error) => {
    await paladin.remove.file(landed.mount);
    throw error;
  });
  const file = await ctx.entities.file.upload({
    ...landed,
    mime: types.playable(landed.mime, read),
    mode: ctx.mode.entity.id,
  });
  return { file, read };
}

export async function* receive(ctx) {
  const name = named(ctx);
  const landed = await land(ctx, name);
  yield { stage: "received", name, path: landed.path, mime: landed.mime, bytes: landed.bytes };
  const { file, read } = await settle(ctx, landed, name);
  yield { stage: "probed", name, ...facts.described(read, file) };
}

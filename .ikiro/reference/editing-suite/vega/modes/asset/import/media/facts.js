import * as engine from "./engine.js";
import * as frames from "./frames.js";
import * as types from "./types.js";

export const KINDS = [
  [(facts) => !facts.pictures, ["music", "voice"]],
  [(facts) => facts.still && facts.alpha, ["sticker", "still"]],
  [(facts) => facts.still, ["still", "sticker"]],
  [() => true, ["shot"]],
];

export async function read(ctx, mount, name) {
  const held = engine.of(ctx);
  const probed = await held.probe(mount).catch((error) => {
    throw new ctx.domain.Refusal(`[vega] "${name}" is no picture, no movie and no sound the intake can read — ${error.message.replaceAll(mount, name)}`);
  });
  if (!probed.pictures && !probed.sounds) throw new ctx.domain.Refusal(`[vega] "${name}" holds neither a picture nor a sound`);
  const still = probed.pictures && !probed.sounds && (probed.seconds === 0 || types.STILLS.includes(probed.codecs.picture));
  return { ...probed, seconds: still ? 0 : probed.seconds, still, alpha: still && (await frames.alpha(held, mount)) };
}

export function allowed(facts) {
  return KINDS.find(([holds]) => holds(facts))[1];
}

export function chosen(ctx, facts, asked, name) {
  const kinds = allowed(facts);
  if (asked === undefined) return kinds[0];
  if (!kinds.includes(asked)) throw new ctx.domain.Refusal(`[vega] "${name}" cannot be a ${asked} — its streams allow ${kinds.join(" or ")}`);
  return asked;
}

export function described(facts, file) {
  return {
    id: file.id,
    path: file.path,
    mime: file.mime,
    bytes: file.bytes,
    kind: allowed(facts)[0],
    kinds: allowed(facts),
    seconds: facts.seconds,
    ...(facts.rate !== null && { rate: facts.rate }),
    ...(facts.width !== null && { width: facts.width, height: facts.height }),
    pictures: facts.pictures,
    sounds: facts.sounds,
    alpha: facts.alpha,
  };
}

export function taken(facts, file) {
  return {
    file: file.path,
    id: file.id,
    seconds: facts.seconds,
    ...(facts.rate !== null && { rate: facts.rate }),
    ...(facts.width !== null && { width: facts.width, height: facts.height }),
    sounds: facts.sounds,
  };
}

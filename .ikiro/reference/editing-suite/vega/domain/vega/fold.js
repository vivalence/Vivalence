import { sort } from "@vivalence/typology";
import { LANES, PLACED_ABSENT, RECIPES } from "./schematics.js";

export const NAMES = {
  HALLUCINATED: (held) => held.references.map((reference) => reference.asset),
  GRAPHED: (held) => Object.values(held.nodes).filter((node) => node.type === "node.asset").map((node) => node.values.asset),
  PLACED: (held) => [held.layer, held.ref, ...(held.from ? [`${held.layer}.${held.from.use}`] : [])],
  DECIDED: (held) => [held.target],
  SEQUENCED: (held) => [held.subject, ...held.sections.flatMap((section) => section.decisions)],
};

export const references = (literal) =>
  Object.keys(NAMES).filter((trait) => literal.traits.includes(trait)).flatMap((trait) => NAMES[trait](literal.trait[trait]));

export const recipe = (literal) => literal.traits.find((trait) => RECIPES.includes(trait));

export const STAMPED = {
  SOURCED: (held) => held,
  HALLUCINATED: (held) => held,
  PARAMETRIC: (held) => held,
  GRAPHED: (held) => ({ ...held, nodes: Object.fromEntries(Object.entries(held.nodes).map(([id, { at, ...node }]) => [id, node])) }),
  FRAMED: (held) => held,
};

export const stamped = (literal) => STAMPED[recipe(literal)](literal.trait[recipe(literal)]);

export const order = (cut) => cut.trait.SEQUENCED.sections.flatMap((section) => section.decisions);

export const taken = (literals, lens) => {
  if (!lens.cut) return [];
  const cut = literals[lens.cut];
  return order(cut).slice(0, lens.upto).filter((slug) => !cut.trait.SEQUENCED.off.includes(slug));
};

export const fold = (literals, lens) =>
  taken(literals, lens).reduce((world, slug) => {
    const decided = literals[slug].trait.DECIDED;
    const target = world[decided.target];
    const replaced = Object.entries(decided.trait).map(([trait, fields]) => [trait, { ...target.trait[trait], ...fields }]);
    return { ...world, [decided.target]: { ...target, trait: { ...target.trait, ...Object.fromEntries(replaced) } } };
  }, literals);

export const owner = (literals, lens, target, trait, field) =>
  taken(literals, lens).findLast((slug) => {
    const decided = literals[slug].trait.DECIDED;
    return decided.target === target && Object.hasOwn(decided.trait, trait) && Object.hasOwn(decided.trait[trait], field);
  });

export const owned = (literals, lens, target, changes) => {
  const fields = Object.entries(changes).flatMap(([trait, held]) => Object.entries(held).map(([field, value]) => ({ trait, field, value })));
  const owners = Object.groupBy(fields, (one) => owner(literals, lens, target, one.trait, one.field) ?? target);
  return Object.entries(owners).map(([slug, held]) => [
    slug,
    Object.fromEntries(Object.entries(Object.groupBy(held, (one) => one.trait)).map(([trait, group]) => [trait, Object.fromEntries(group.map((one) => [one.field, one.value]))])),
  ]);
};

export const LAYERS = new WeakMap();

export const layers = (world) => {
  if (!LAYERS.has(world)) {
    const placed = Object.values(world).filter((literal) => literal.traits.includes("PLACED")).toSorted((one, other) => (one.slug < other.slug ? -1 : 1));
    LAYERS.set(world, Object.groupBy(placed, (use) => use.trait.PLACED.layer));
  }
  return LAYERS.get(world);
};

export const uses = (world, slug) => layers(world)[slug] ?? [];

export const interior = (world, slug) => uses(world, slug).filter((use) => use.trait.PLACED.active);

export const clips = (world, slug) => interior(world, slug).filter((use) => !use.traits.includes("JOINED"));

export const ops = (world, slug) => interior(world, slug).filter((use) => use.traits.includes("JOINED"));

export const inputs = (world, slug) => [...references(world[slug]), ...clips(world, slug).map((use) => use.trait.PLACED.ref)];

export function* reach(world, slug, seen = new Set()) {
  if (seen.has(slug)) return;
  seen.add(slug);
  for (const input of inputs(world, slug)) yield* reach(world, input, seen);
  yield slug;
}

export const digest = async (value) => {
  const bytes = new TextEncoder().encode(JSON.stringify(sort.deep(value)));
  const hashed = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...hashed.subarray(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const stamps = async (world, slug) => {
  const held = new Map();
  for (const asset of reach(world, slug)) {
    held.set(
      asset,
      await digest({
        recipe: stamped(world[asset]),
        clips: clips(world, asset).map((use) => use.trait.PLACED),
        ops: ops(world, asset).map((use) => [use.trait.PLACED, use.trait.JOINED]),
        applied: [...new Set(ops(world, asset).map((use) => use.trait.PLACED.ref))].map((op) => [op, world[op].trait.PARAMETRIC]),
        inputs: inputs(world, asset).map((input) => held.get(input)),
      }),
    );
  }
  return held;
};

export const plan = async (world, takes, slug) => {
  const kept = new Map(takes.map((take) => [take.stamp, take.file]));
  const last = new Map(takes.map((take) => [take.asset, take.file]));
  return [...(await stamps(world, slug))].map(([asset, stamp]) => {
    if (kept.has(stamp)) return { asset, stamp, mark: "kept", file: kept.get(stamp) };
    if (last.has(asset)) return { asset, stamp, mark: "stale", file: last.get(asset) };
    return { asset, stamp, mark: "never" };
  });
};

export const touches = async (literals, lens, slug) => {
  const folded = order(literals[lens.cut]).slice(0, lens.upto).length;
  if (!folded) return [];
  const before = await stamps(fold(literals, { cut: lens.cut, upto: folded - 1 }), slug);
  const after = await stamps(fold(literals, lens), slug);
  return [...after].filter(([asset, stamp]) => before.get(asset) !== stamp).map(([asset]) => asset);
};

export const tree = (world) => {
  const used = new Set(Object.values(world).filter((literal) => literal.traits.includes("PLACED")).map((use) => use.trait.PLACED.ref));
  const walk = (slug, depth, seen) =>
    uses(world, slug).flatMap((use) => [
      { depth, use: use.slug, asset: use.trait.PLACED.ref },
      ...(seen.includes(use.trait.PLACED.ref) ? [] : walk(use.trait.PLACED.ref, depth + 1, [...seen, use.trait.PLACED.ref])),
    ]);
  return Object.values(world)
    .filter((literal) => literal.ontology === "asset" && !used.has(literal.slug))
    .map((literal) => literal.slug)
    .sort()
    .flatMap((slug) => [{ depth: 0, asset: slug }, ...walk(slug, 1, [slug])]);
};

export const placed = (use) => ({ ...structuredClone(PLACED_ABSENT), ...structuredClone(use.trait.PLACED) });

export const bare = (held) =>
  Object.fromEntries(
    Object.entries(held).filter(([field, value]) =>
      !Object.hasOwn(PLACED_ABSENT, field) || JSON.stringify(sort.deep(value)) !== JSON.stringify(sort.deep(PLACED_ABSENT[field]))
    ),
  );

export const even = (size) => Math.max(2, 2 * Math.round(size / 2));

export const lane = (track) => LANES.find(([pattern]) => new RegExp(`^${pattern}$`).test(track))[1];

export const EDGES = {
  start: (sibling) => sibling.at,
  end: (sibling) => sibling.at + (sibling.live ? sibling.duration : 0),
};

export const timed = (world, layer) => {
  const named = new Map(uses(world, layer).map((use) => [use.trait.PLACED.name, use]));
  const resolved = new Map();
  const resolve = (use, path) => {
    if (resolved.has(use.slug)) return resolved.get(use.slug);
    if (path.includes(use.slug)) throw new Error(`[vega] "${layer}" counts ${[...path, use.slug].join(" from ")} in a circle`);
    const held = placed(use);
    const duration = Math.round(held.span.duration / held.speed);
    const sibling = held.from && named.get(held.from.use);
    if (held.from && !sibling) throw new Error(`[vega] "${use.slug}" is counted from "${held.from.use}", which "${layer}" does not hold`);
    const counted = sibling && resolve(sibling, [...path, use.slug]);
    const origin = counted ? EDGES[held.from.edge](counted) : 0;
    const live = held.active && (!counted || held.from.edge === "end" || counted.live);
    const one = { use: use.slug, name: held.name, at: origin + held.at, duration, live };
    resolved.set(use.slug, one);
    return one;
  };
  return uses(world, layer).map((use) => resolve(use, []));
};

export const keyed = (keys, name, frame, absent) => {
  if (!Object.hasOwn(keys, name) || !keys[name].length) return absent;
  const sorted = keys[name].toSorted((one, other) => one.at - other.at);
  const after = sorted.findIndex((key) => key.at > frame);
  if (after === 0) return sorted[0].value;
  if (after === -1) return sorted.at(-1).value;
  const before = sorted[after - 1];
  return before.value + ((sorted[after].value - before.value) * (frame - before.at)) / (sorted[after].at - before.at);
};

export const windows = async (world, takes, slug) => {
  const laid = [];
  for (const one of timed(world, slug)) {
    const use = world[one.use];
    if (use.traits.includes("JOINED")) continue;
    const ref = use.trait.PLACED.ref;
    const marked = (await plan(world, takes, ref)).at(-1);
    const inside = world[ref].traits.includes("FRAMED") ? await windows(world, takes, ref) : [];
    laid.push({ ...one, ref, track: use.trait.PLACED.track, mark: marked.mark, windows: inside });
  }
  return laid;
};

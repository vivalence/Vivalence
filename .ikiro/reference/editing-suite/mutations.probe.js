import { dirname, fromFileUrl, join } from "@std/path";

const here = dirname(fromFileUrl(import.meta.url));
const repository = join(here, "../../..");
const scratch = await Deno.makeTempDir({ prefix: "vega-mutations-" });
const fold = join(scratch, "vega/domain/vega/fold.js");
const suites = ["harbour", "timing", "capabilities"].map((name) => join(scratch, `vega/domain/vega/tests/${name}.test.js`));

const MUTATIONS = [
  ["taken holds nothing off", ".filter((slug) => !cut.trait.SEQUENCED.off.includes(slug))", ""],
  ["taken folds past upto", "return order(cut).slice(0, lens.upto)", "return order(cut)"],
  ["fold replaces a trait whole", "{ ...target.trait[trait], ...fields }", "fields"],
  ["owner is the first decision that replaces the field", "taken(literals, lens).findLast(", "taken(literals, lens).find("],
  ["owned writes every field at the literal", "owner(literals, lens, target, one.trait, one.field) ?? target", "target"],
  ["interior counts a use held inactive", ".filter((use) => use.trait.PLACED.active)", ""],
  ["an op's ref is an input", "...clips(world, slug).map((use) => use.trait.PLACED.ref)", "...interior(world, slug).map((use) => use.trait.PLACED.ref)"],
  [
    "reach yields an asset before its inputs",
    "for (const input of inputs(world, slug)) yield* reach(world, input, seen);\n  yield slug;",
    "yield slug;\n  for (const input of inputs(world, slug)) yield* reach(world, input, seen);",
  ],
  ["a stamp forgets its recipe", "recipe: stamped(world[asset]),", "recipe: null,"],
  ["a stamp hashes a node's position", "([id, { at, ...node }]) => [id, node]", "([id, node]) => [id, node]"],
  ["a stamp forgets its clips", "clips: clips(world, asset).map((use) => use.trait.PLACED),", "clips: [],"],
  ["a stamp forgets its ops", "ops: ops(world, asset).map((use) => [use.trait.PLACED, use.trait.JOINED]),", "ops: [],"],
  [
    "a stamp forgets the recipe of an op it applies",
    "applied: [...new Set(ops(world, asset).map((use) => use.trait.PLACED.ref))].map((op) => [op, world[op].trait.PARAMETRIC]),",
    "applied: [],",
  ],
  ["a stamp forgets its inputs' stamps", "inputs: inputs(world, asset).map((input) => held.get(input)),", "inputs: [],"],
  ["plan marks a stale take never", 'if (last.has(asset)) return { asset, stamp, mark: "stale", file: last.get(asset) };', ""],
  ["touches compares with the literals, not with one decision earlier", "upto: folded - 1", "upto: 0"],
  ["tree lists a used asset as a root", " && !used.has(literal.slug)", ""],
  ["a from is no reference", ", ...(held.from ? [`${held.layer}.${held.from.use}`] : [])]", "]"],
  ["a layer's uses keep the store's order", '.filter((literal) => literal.traits.includes("PLACED")).toSorted((one, other) => (one.slug < other.slug ? -1 : 1));', '.filter((literal) => literal.traits.includes("PLACED"));'],
  ["placed forgets the absent values", "({ ...structuredClone(PLACED_ABSENT), ...structuredClone(use.trait.PLACED) })", "structuredClone(use.trait.PLACED)"],
  ["placed lets an absent value hide a stored one", "({ ...structuredClone(PLACED_ABSENT), ...structuredClone(use.trait.PLACED) })", "({ ...structuredClone(use.trait.PLACED), ...structuredClone(PLACED_ABSENT) })"],
  ["placed shares the absent table", "({ ...structuredClone(PLACED_ABSENT),", "({ ...PLACED_ABSENT,"],
  ["bare keeps a field equal to its absent value", "!Object.hasOwn(PLACED_ABSENT, field) ||", "true ||"],
  ["timed forgets speed", "Math.round(held.span.duration / held.speed)", "held.span.duration"],
  ["timed forgets from", "const origin = counted ? EDGES[held.from.edge](counted) : 0;", "const origin = 0;"],
  ["a follower counts a held sibling's length", "sibling.at + (sibling.live ? sibling.duration : 0)", "sibling.at + sibling.duration"],
  ["a follower rides", "end: (sibling) => sibling.at + (sibling.live ? sibling.duration : 0),", "end: (sibling) => sibling.at,"],
  ["a rider of a held use stays live", "held.active && (!counted || held.from.edge === \"end\" || counted.live)", "held.active"],
  ["a held use is live", "const live = held.active &&", "const live = true &&"],
  ["keyed holds the earlier key between two", "before.value + ((sorted[after].value - before.value) * (frame - before.at)) / (sorted[after].at - before.at)", "before.value"],
  ["keyed reads keys in the order given", "keys[name].toSorted((one, other) => one.at - other.at)", "keys[name]"],
  ["windows lays an op", "    if (use.traits.includes(\"JOINED\")) continue;\n", ""],
  ["windows opens no nested frame", "world[ref].traits.includes(\"FRAMED\") ? await windows(world, takes, ref) : []", "[]"],
];

const green = async () => {
  const args = ["test", "-A", "--no-check", "--no-lock", "--config", join(repository, "deno.jsonc"), ...suites];
  return (await new Deno.Command("deno", { args, stdout: "null", stderr: "null" }).output()).success;
};

try {
  await new Deno.Command("cp", { args: ["-R", join(here, "vega"), scratch] }).output();
  const source = await Deno.readTextFile(fold);
  if (!(await green())) throw new Error("the suite is red on the copy before any mutation");
  const survived = [];
  for (const [what, from, to] of MUTATIONS) {
    if (source.split(from).length !== 2) throw new Error(`"${from}" does not stand once in fold.js`);
    await Deno.writeTextFile(fold, source.replace(from, to));
    const red = !(await green());
    console.log(`${red ? "red     " : "SURVIVED"}  ${what}`);
    if (!red) survived.push(what);
  }
  console.log(`${MUTATIONS.length - survived.length} of ${MUTATIONS.length} mutations of fold.js turn the suite red`);
  if (survived.length) Deno.exitCode = 1;
} finally {
  await Deno.remove(scratch, { recursive: true });
}

import { Path, shape, steer } from "@vivalence/typology";

const reached = (vector) =>
  steer.trie.leaves(vector).map((leaf) => ({
    path: `/${leaf.steps.map((step) => String(step.nature).replace(/^\//, "")).join("/")}`,
    valence: leaf.steps.at(-1).valence,
  }));

const named = (vector) => Object.keys(shape.strip(vector).branches);

const counted = (held, key) =>
  held.reduce((counts, entity) => ({ ...counts, [entity[key]]: (counts[entity[key]] ?? 0) + 1 }), {});

const fact = () => true;

export const PRESENT = [
  ["HARNESS", (ctx, mode) => Object.keys(mode.harness)],
  ["TOOLING", (ctx, mode) => reached(mode.tools)],
  ["EMBEDDING", (ctx, mode) => named(mode.embedding)],
  ["PRIMER", (ctx, mode) => shape.primer.nodes(mode.primer).map((node) => ({ path: `/${node.nature}`, valence: node.valence }))],
  ["REPLING", (ctx, mode) => reached(mode.repl)],
  ["EXPOSED", (ctx, mode) => named(mode.aperture)],
  ["EMITTER", (ctx, mode) => named(mode.module.emitter)],
  ["SURFACED", (ctx, mode) => mode.surfaces.map((surface) => surface.slug)],
  [
    "FILESET",
    async (ctx, mode) => {
      const held = await ctx.entities.file.find({ mode: mode.id });
      return { directory: mode.files.directory, files: held.length, types: counted(held, "mime") };
    },
  ],
  [
    "DATASET",
    async (ctx, mode) => {
      const literals = await ctx.entities.literal.find({ mode: mode.id });
      return {
        literals: literals.length,
        symbols: await ctx.entities.symbol.count({ mode: mode.id }),
        ontologies: counted(literals, "ontology"),
      };
    },
  ],
  ["DATASINK", (ctx, mode) => ({ directory: mode.module.source.dirname, types: mode.datasink.types })],
  ["FILESINK", (ctx, mode) => ({ directory: new Path(mode.mountpoint).absolute })],
  ["TWITCHY", (ctx, mode) => reached(mode.module.twitch).map((route) => route.path)],
  ["CONVERSATION", fact],
  ["INTENTED", fact],
  ["BOOTED", fact],
  ["LOOPING", fact],
  ["SURFACING", fact],
  ["ATTACHED", fact],
];

export const present = async (ctx, mode) => {
  const body = {};
  for (const trait of mode.manifest.traits) {
    const found = PRESENT.find(([name]) => name === trait);
    if (!found) throw new Error(`[present] no detail for the trait '${trait}' of ${mode.manifest.type}/${mode.manifest.slug}`);
    body[trait] = await found[1](ctx, mode);
  }
  return body;
};

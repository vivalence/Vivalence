import { belt, Cortex, Path, shape, steer } from "@vivalence/typology";
import { mountMode } from "@vivalence/runtime/scenarios";

const MODULES = {
  oracle: "../../../commons/playground/chaosmonkey/oracle/oracle.viva.js",
  root: "../../../commons/harnesses/runtime/runtime-harness.viva.js",
};

const reached = (vector) =>
  steer.trie.leaves(vector).map((leaf) => ({
    path: `/${leaf.steps.map((step) => String(step.nature).replace(/^\//, "")).join("/")}`,
    valence: leaf.steps.at(-1).valence,
  }));

const named = (vector) => Object.keys(shape.strip(vector).branches);

const counted = (held, key) =>
  held.reduce((counts, entity) => ({ ...counts, [entity[key]]: (counts[entity[key]] ?? 0) + 1 }), {});

const fact = () => true;

const PRESENT = [
  ["HARNESS", (ctx, mode) => Object.keys(mode.harness)],
  ["TOOLING", (ctx, mode) => reached(mode.tools)],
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

const scenario = await mountMode(await import(MODULES[Deno.args[0]]), { cortex: new Cortex() });
try {
  const mode = scenario.mode;
  const ctx = { entities: scenario.daemon.entities };
  const body = {};
  for (const trait of mode.manifest.traits) {
    const found = PRESENT.find(([name]) => name === trait);
    try {
      body[trait] = await found[1](ctx, mode);
    } catch (fault) {
      console.log(`UNPROVEN ${trait}: ${fault.message}`);
    }
  }
  const text = belt.envelope.enclosed(
    "mode",
    {
      id: mode.entity.id,
      type: mode.manifest.type,
      slug: mode.manifest.slug,
      name: mode.manifest.name,
      version: mode.manifest.version,
      description: mode.manifest.description,
    },
    body,
  );
  console.log(`CHARS ${text.length}`);
  for (const [trait, detail] of Object.entries(body)) console.log(`SIZE ${trait} ${JSON.stringify(detail).length}`);
  console.log(text);
} finally {
  await scenario.orm.close();
}

import { assert, assertEquals } from "@std/assert";
import { encodeHex } from "@std/hex";
import { dirname, fromFileUrl, join } from "@std/path";
import * as shapes from "../../../../domain/vega/schematics.js";
import * as pure from "../../../../domain/vega/fold.js";
import * as graph from "../../../../domain/vega/graph.js";
import { store } from "../../../../domain/vega/tests/store.js";

const root = join(dirname(fromFileUrl(import.meta.url)), "../../../..");
const reel = join(root, "tests/topographies/reel");

const dataset = async () => {
  const literals = [];
  for (const name of ["assets", "uses", "decisions", "cuts"]) literals.push(...(await import(join(reel, `dataset/literals/${name}.js`))).default);
  return literals;
};

const vocabulary = async () => {
  const symbols = [];
  for (const name of ["asset", "use", "decision", "cut"]) symbols.push(...(await import(join(root, `topologies/${name}/dataset/symbols/ontological.js`))).default);
  for (const name of ["ported", "ours", "comfy"]) symbols.push(...(await import(join(root, `topologies/node/dataset/symbols/${name}.js`))).default);
  return symbols;
};

const ontology = (literal) => literal.symbols.map((symbol) => symbol.slug).find((slug) => Object.hasOwn(shapes.ONTOLOGIES, slug));

const faults = (literals) =>
  literals.flatMap((one) => [
    ...one.traits.filter((trait) => !shapes.ONTOLOGIES[ontology(one)].traits.includes(trait)).map((trait) => `${one.slug} carries no ${trait}`),
    ...(one.traits.filter((trait) => shapes.RECIPES.includes(trait)).length > 1 ? [`${one.slug} has two recipes`] : []),
    ...one.traits
      .filter((trait) => Object.hasOwn(shapes.TRAITS, trait))
      .flatMap((trait) => [...shapes.TRAITS[trait].errors(one.trait[trait])].map((error) => `${one.slug} ${trait}${error.instancePath} ${error.message}`)),
  ]);

const laid = (world, layer) => Object.fromEntries(pure.timed(world, layer).map((one) => [one.name, [one.at, one.duration, one.live]]));

const pictured = (world, layer) =>
  Math.max(
    0,
    ...pure.timed(world, layer)
      .filter((one) => one.live && pure.lane(world[one.use].trait.PLACED.track) === "picture")
      .map((one) => one.at + one.duration),
  );

Deno.test("reel", async (t) => {
  const literals = await dataset();
  const before = structuredClone(literals);
  const symbols = await vocabulary();
  const held = store(symbols);
  held.seed(literals);
  const world = await held.entities.literal.world();

  await t.step("every literal holds its ontology's traits, one recipe, valid payloads, and a symbol the topologies ship", () => {
    assertEquals(faults(literals), []);
    const shipped = new Set(symbols.map((symbol) => symbol.slug));
    assertEquals(literals.flatMap((one) => one.symbols.map((symbol) => symbol.slug)).filter((slug) => !shipped.has(slug)), []);
    assert(Object.values(world).filter((one) => one.ontology === "asset").every((asset) => pure.recipe(asset)));
  });

  await t.step("no slug of the reel is a slug of harbour", async () => {
    const harbour = [];
    for (const name of ["assets", "uses", "decisions", "cuts"]) {
      harbour.push(...(await import(join(root, `tests/topographies/harbour/dataset/literals/${name}.js`))).default.map((one) => one.slug));
    }
    assertEquals(literals.map((one) => one.slug).filter((slug) => harbour.includes(slug)), []);
    assertEquals(new Set(literals.map((one) => one.slug)).size, literals.length);
  });

  await t.step("the freight is the bytes each SOURCED names and hashes, and ffmpeg's own kinds", async () => {
    for (const asset of Object.values(world).filter((one) => one.traits.includes("SOURCED"))) {
      const bytes = await Deno.readFile(join(reel, "freight", asset.trait.SOURCED.file));
      assertEquals(encodeHex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 16), asset.trait.SOURCED.hash, asset.slug);
      assert([".mp4", ".png", ".mp3"].some((end) => asset.trait.SOURCED.file.endsWith(end)), asset.trait.SOURCED.file);
    }
  });

  await t.step("every use is placeable where it stands", () => {
    for (const use of Object.values(world).filter((one) => one.ontology === "use")) held.entities.literal.placeable(world, use);
  });

  await t.step("the dusk is a graph of ours over the plate, every wire legal", () => {
    const dusk = world["reel-dusk"].trait.GRAPHED;
    const ported = Object.fromEntries(symbols.filter((symbol) => symbol.slug.startsWith("node.")).map((symbol) => [symbol.slug, symbol.trait.PORTED]));
    const kinds = { "reel-plate": "movie" };
    assertEquals(graph.wires(dusk).map((wire) => graph.legal(dusk, ported, kinds, wire)), [null, null]);
    assertEquals(graph.order(dusk), ["plate", "trim", "look"]);
    assertEquals(Object.values(dusk.nodes).filter((node) => node.type !== "node.asset").map((node) => graph.engine(ported[node.type])), ["ours", "ours"]);
    assertEquals(pure.references(world["reel-dusk"]), ["reel-plate"]);
  });

  await t.step("the base: 8 + 9 + 10 seconds at 30, the dusk one second over the dawn, the crossfade on the overlap", () => {
    assertEquals(laid(world, "reel"), {
      "crossfade.0": [210, 30, true],
      "dawn.0": [0, 240, true],
      "dusk.0": [210, 270, true],
      "grade.0": [210, 270, true],
      "gull.0": [510, 180, true],
      "pier.0": [480, 300, true],
      "recast.0": [600, 150, true],
      "score.0": [0, 780, true],
      "shot-once.0": [15, 105, true],
      "voice.0": [0, 330, true],
    });
    assertEquals(pictured(world, "reel"), 780);
    assertEquals(world.reel.trait.FRAMED, { rate: 30, width: 1080, height: 1920 });
    const lanes = Object.fromEntries(pure.uses(world, "reel").map((use) => [use.trait.PLACED.name, pure.lane(use.trait.PLACED.track)]));
    assertEquals([lanes["shot-once.0"], lanes["recast.0"], lanes["grade.0"], lanes["gull.0"], lanes["voice.0"], lanes["score.0"]], ["text", "text", "effect", "effect", "sound", "sound"]);
  });

  await t.step("square and wide decide the frame alone", () => {
    for (const [cut, width, height] of [["square", 1080, 1080], ["wide", 1920, 1080]]) {
      const folded = pure.fold(world, { cut });
      assertEquals(folded.reel.trait.FRAMED, { rate: 30, width, height });
      assertEquals(laid(folded, "reel"), laid(world, "reel"));
    }
  });

  await t.step("short holds the dusk: the pier closes up, what rides the dusk goes with it", () => {
    const folded = pure.fold(world, { cut: "short" });
    const timed = laid(folded, "reel");
    assertEquals(timed["dusk.0"], [210, 270, false]);
    assertEquals(timed["pier.0"], [210, 300, true]);
    assertEquals([timed["crossfade.0"][2], timed["grade.0"][2]], [false, false]);
    assertEquals([timed["recast.0"], timed["gull.0"]], [[330, 150, true], [240, 180, true]]);
    assertEquals(pictured(folded, "reel"), 510);
    assert(!pure.inputs(folded, "reel").includes("reel-dusk"));
  });

  await t.step("the film is three sequences of the same shots, each followed by the next", () => {
    assertEquals(laid(world, "reel-cold-open"), { "dawn.0": [0, 240, true], "dusk.0": [240, 270, true] });
    assertEquals(laid(world, "reel-crossing"), { "dawn.0": [300, 240, true], "pier.0": [0, 300, true] });
    assertEquals(laid(world, "reel-storm"), { "dusk.0": [0, 270, true], "pier.0": [270, 300, true] });
    assertEquals(laid(world, "reel-film"), { "cold-open.0": [0, 510, true], "crossing.0": [510, 540, true], "storm.0": [1050, 570, true] });
    for (const use of pure.uses(world, "reel-film")) assertEquals(use.trait.PLACED.span.duration, pictured(world, use.trait.PLACED.ref));
    assertEquals(pure.tree(world).filter((one) => one.depth === 0).map((one) => one.asset), ["reel", "reel-film", "reel-plate"]);
  });

  await t.step("every asset the reel and the film reach is made by ffmpeg alone: sourced, ours, a title or a frame", async () => {
    const reached = new Set([...pure.reach(world, "reel"), ...pure.reach(world, "reel-film")]);
    for (const slug of reached) {
      const literal = world[slug];
      const recipe = pure.recipe(literal);
      if (recipe === "GRAPHED") {
        for (const node of Object.values(literal.trait.GRAPHED.nodes)) assert(["node.asset", "node.text"].includes(node.type) || node.type.startsWith("node.ours."), `${slug} ${node.type}`);
      } else if (recipe === "PARAMETRIC") assertEquals(literal.trait.PARAMETRIC.generator, "title", slug);
      else assert(["SOURCED", "FRAMED"].includes(recipe), `${slug} ${recipe}`);
    }
    const plan = await pure.plan(world, [], "reel");
    assertEquals(plan.at(-1).asset, "reel");
  });

  await t.step("every graph of the reel stands where graph.arranged lays it", () => {
    for (const literal of Object.values(world).filter((one) => pure.recipe(one) === "GRAPHED")) {
      const laid = graph.arranged(literal.trait.GRAPHED).at;
      const standing = Object.entries(literal.trait.GRAPHED.nodes).map(([id, node]) => [id, node.at]);
      assertEquals(Object.fromEntries(standing), laid, literal.slug);
    }
  });

  await t.step("source is not mutated", () => {
    assertEquals(literals, before);
  });
});

Deno.test("the recipe names only modules that stand", async () => {
  const recipe = JSON.parse(await Deno.readTextFile(join(root, "instances/vega/instance.viva.json")));
  const named = JSON.stringify(recipe).match(/@vega\/[a-z-]+\/[a-z-]+/g);
  const standing = [];
  const walk = async (folder) => {
    for await (const entry of Deno.readDir(folder)) {
      if (entry.isDirectory && !["tests", "buffer", "freight", "fonts", "dataset"].includes(entry.name)) await walk(join(folder, entry.name));
      if (entry.isFile && entry.name.endsWith(".viva.js")) {
        const source = await Deno.readTextFile(join(folder, entry.name));
        const manifest = source.slice(source.indexOf("export const manifest = {"));
        standing.push(`@vega/${manifest.match(/type: "([a-z-]+)"/)[1]}/${manifest.match(/slug: "([a-z-]+)"/)[1]}`);
      }
    }
  };
  await walk(root);
  assertEquals(named.filter((name) => !standing.includes(name)), []);
  assert(named.includes("@vega/service/ffmpeg"));
  assertEquals(Object.keys(recipe).filter((key) => !["manifest", "environment", "clients", "daemons"].includes(key)), []);
  const modes = recipe.daemons[0].modes;
  assertEquals(modes[0], "@vega/domain/vega");
});

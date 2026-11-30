import { assert, assertEquals, assertThrows } from "@std/assert";
import { dirname, fromFileUrl, join } from "@std/path";
import * as shapes from "../schematics.js";
import * as pure from "../fold.js";

const harbour = join(dirname(fromFileUrl(import.meta.url)), "../../../tests/topographies/harbour");

const load = async () => {
  const literals = [];
  for (const name of ["assets", "uses", "decisions", "cuts"]) literals.push(...(await import(join(harbour, `dataset/literals/${name}.js`))).default);
  return Object.fromEntries(literals.map((literal) => [
    literal.slug,
    { ...structuredClone(literal), ontology: literal.symbols.map((symbol) => symbol.slug).find((slug) => Object.hasOwn(shapes.ONTOLOGIES, slug)) },
  ]));
};

const at = (world, layer) => Object.fromEntries(pure.timed(world, layer).map((one) => [one.name, [one.at, one.duration, one.live]]));

Deno.test("timing", async (t) => {
  const world = await load();
  const before = structuredClone(world);
  const film = "harbour";
  const [dawn, dusk, pier, fade] = ["dawn.0", "dusk.0", "pier.0", "crossfade.0"].map((name) => world[`${film}.${name}`].trait.PLACED);
  const end = (held) => held.at + held.span.duration;
  const replaced = (literals, slug, fields) => ({
    ...literals,
    [slug]: { ...literals[slug], trait: { ...literals[slug].trait, PLACED: { ...structuredClone(literals[slug].trait.PLACED), ...fields } } },
  });
  const added = (literals, name, fields) => ({
    ...literals,
    [`${film}.${name}`]: {
      slug: `${film}.${name}`,
      ontology: "use",
      symbols: [{ slug: "use" }],
      traits: ["LABELED", "PLACED"],
      trait: { LABELED: { name }, PLACED: { layer: film, name, ref: "pier", track: "V2", at: 0, span: { start: 0, duration: 24 }, active: true, ...fields } },
    },
  });

  await t.step("timed answers each use of the layer in order: a use with no from sits at its at", () => {
    assertEquals(pure.timed(world, film).map((one) => one.use), pure.uses(world, film).map((use) => use.slug));
    assertEquals(at(world, film), Object.fromEntries([dawn, dusk, pier, fade].map((held) => [held.name, [held.at, held.span.duration, true]])));
  });

  await t.step("a follower starts at its sibling's end plus its at, which may be negative", () => {
    assertEquals(at(replaced(world, "harbour.pier.0", { from: { use: "dusk.0", edge: "end" }, at: 0 }), film)["pier.0"], [end(dusk), pier.span.duration, true]);
    const overlap = dusk.at - end(dawn);
    assert(overlap < 0);
    assertEquals(at(replaced(world, "harbour.dusk.0", { from: { use: "dawn.0", edge: "end" }, at: overlap }), film)["dusk.0"], [dusk.at, dusk.span.duration, true]);
  });

  await t.step("a rider starts at its sibling's start plus its at, and an op is timed the same way", () => {
    const ridden = added(world, "gull.0", { from: { use: "dawn.0", edge: "start" }, at: 24 });
    assertEquals(at(ridden, film)["gull.0"], [dawn.at + 24, 24, true]);
    const riding = replaced(world, "harbour.crossfade.0", { from: { use: "dusk.0", edge: "start" }, at: 0 });
    assertEquals(at(replaced(riding, "harbour.dusk.0", { at: dusk.at + 6 }), film)["crossfade.0"], [dusk.at + 6, fade.span.duration, true]);
  });

  await t.step("a held use is not live and has no length: its follower closes up, its rider leaves with it", () => {
    const chained = replaced(added(world, "gull.0", { from: { use: "dusk.0", edge: "start" }, at: 6 }), "harbour.pier.0", { from: { use: "dusk.0", edge: "end" }, at: 0 });
    const held = replaced(chained, "harbour.dusk.0", { active: false });
    assertEquals(at(held, film)["dusk.0"], [dusk.at, dusk.span.duration, false]);
    assertEquals(at(held, film)["pier.0"], [dusk.at, pier.span.duration, true]);
    assertEquals(at(held, film)["gull.0"], [dusk.at + 6, 24, false]);
    assertEquals(at(chained, film)["gull.0"], [dusk.at + 6, 24, true]);
  });

  await t.step("a sped use lasts span over speed, rounded, and moves its follower", () => {
    const chained = replaced(world, "harbour.pier.0", { from: { use: "dusk.0", edge: "end" }, at: 0 });
    assertEquals(at(replaced(chained, "harbour.dusk.0", { speed: 2 }), film)["pier.0"], [dusk.at + dusk.span.duration / 2, pier.span.duration, true]);
    assertEquals(at(replaced(chained, "harbour.dusk.0", { speed: 0.5 }), film)["dusk.0"], [dusk.at, dusk.span.duration * 2, true]);
    assertEquals(at(replaced(chained, "harbour.dusk.0", { speed: 0.7 }), film)["dusk.0"], [dusk.at, Math.round(dusk.span.duration / 0.7), true]);
  });

  await t.step("timed is loud on a circle and on a sibling the layer does not hold", () => {
    const circle = replaced(replaced(world, "harbour.dawn.0", { from: { use: "dusk.0", edge: "end" } }), "harbour.dusk.0", { from: { use: "dawn.0", edge: "end" } });
    assertThrows(() => pure.timed(circle, film), Error, "in a circle");
    assertThrows(() => pure.timed(replaced(world, "harbour.dawn.0", { from: { use: "nobody.0", edge: "end" } }), film), Error, "does not hold");
  });

  await t.step("placed answers a use's PLACED whole over the absent values, and shares no object", () => {
    const use = world["harbour.dawn.0"];
    assertEquals(pure.placed(use), { ...shapes.PLACED_ABSENT, ...dawn });
    assertEquals([...shapes.PLACED.errors(pure.placed(use))], []);
    const posed = replaced(world, use.slug, { pose: { x: 0.2, y: 0.8, scale: 0.5, turn: 12, opacity: 0.9, blend: "screen" }, speed: 2 })[use.slug];
    assertEquals(pure.placed(posed).pose.blend, "screen");
    assertEquals(pure.placed(posed).speed, 2);
    assertEquals(pure.placed(posed).volume, 1);
    pure.placed(use).pose.x = 0.9;
    assertEquals(shapes.PLACED_ABSENT.pose.x, 0.5);
    assert(pure.placed(use).span !== dawn.span);
  });

  await t.step("bare drops a field equal to its absent value and keeps the rest, so placed and bare are a pair", () => {
    assertEquals(pure.bare({ ...dawn, speed: 1, reversed: false, keys: {}, pose: { ...shapes.PLACED_ABSENT.pose } }), dawn);
    assertEquals(pure.bare({ ...dawn, speed: 2, volume: 1 }), { ...dawn, speed: 2 });
    assertEquals(pure.bare(pure.placed(world["harbour.dawn.0"])), dawn);
  });

  await t.step("keyed reads a number linearly between keys, holds it past the ends, and answers the absent value with no keys", () => {
    const keys = { volume: [{ at: 12, value: 1 }, { at: 0, value: 0 }], "pose.x": [] };
    assertEquals(pure.keyed(keys, "volume", 6, 1), 0.5);
    assertEquals(pure.keyed(keys, "volume", 3, 1), 0.25);
    assertEquals(pure.keyed(keys, "volume", -4, 1), 0);
    assertEquals(pure.keyed(keys, "volume", 40, 1), 1);
    assertEquals(pure.keyed(keys, "pose.x", 6, 0.5), 0.5);
    assertEquals(pure.keyed(keys, "pose.turn", 6, 0), 0);
  });

  await t.step("a lane is named by the one table: V pictures, T texts, fx effects, A sound", () => {
    assertEquals(["V1", "V12", "T", "fx", "A2"].map(pure.lane), ["picture", "picture", "text", "effect", "sound"]);
    assertEquals([...shapes.PLACED.errors({ ...world["harbour.dawn.0"].trait.PLACED, track: "V0" })].length, 1);
  });

  await t.step("a node's position leaves the stamp; its bypass and every new PLACED field move it", async () => {
    const stamps = async (literals) => pure.stamps(literals, film);
    const was = await stamps(world);
    const graphed = world.dusk.trait.GRAPHED;
    const node = (fields) => ({
      ...world,
      dusk: { ...world.dusk, trait: { ...world.dusk.trait, GRAPHED: { ...graphed, nodes: { ...graphed.nodes, 3: { ...graphed.nodes[3], ...fields } } } } },
    });
    assertEquals((await stamps(node({ at: [900, 900] }))).get("dusk"), was.get("dusk"));
    assertEquals(await stamps(node({ at: [900, 900] })), was);
    assert((await stamps(node({ bypass: true }))).get("dusk") !== was.get("dusk"));
    const fields = {
      from: { use: "dawn.0", edge: "end" },
      speed: 2,
      reversed: true,
      volume: 0.5,
      crop: { x: 0.1, y: 0, width: 0.8, height: 1 },
      pose: { x: 0.4, y: 0.5, scale: 1, turn: 0, opacity: 1, blend: "normal" },
      keys: { volume: [{ at: 0, value: 0 }] },
    };
    for (const [field, value] of Object.entries(fields)) {
      const moved = await stamps(replaced(world, "harbour.dusk.0", { [field]: value }));
      assert(moved.get(film) !== was.get(film), `${field} moves the frame`);
      assertEquals([...moved].filter(([asset, stamp]) => was.get(asset) !== stamp).map(([asset]) => asset), [film], `${field} moves only the frame`);
    }
  });

  await t.step("windows lays a frame's clips on its time with their marks, leaves its ops, opens a nested frame", async () => {
    const takes = [];
    const laid = await pure.windows(world, takes, film);
    assertEquals(laid.map((one) => [one.name, one.ref, one.at, one.duration, one.live, one.mark]), [dawn, dusk, pier].map((held) => [held.name, held.ref, held.at, held.span.duration, true, "never"]));
    for (const one of await pure.plan(world, takes, film)) takes.push({ asset: one.asset, stamp: one.stamp, file: `takes/${one.asset}.mp4` });
    assertEquals((await pure.windows(world, takes, film)).map((one) => one.mark), ["kept", "kept", "kept"]);
    const held = replaced(world, "harbour.pier.0", { active: false, from: { use: "dusk.0", edge: "end" }, at: -12 });
    const last = { use: "harbour.pier.0", name: pier.name, ref: pier.ref, track: pier.track, at: end(dusk) - 12, duration: pier.span.duration, live: false, mark: "kept", windows: [] };
    assertEquals((await pure.windows(held, takes, film)).at(-1), last);
    const reel = {
      ...world,
      reel: { slug: "reel", ontology: "asset", traits: ["LABELED", "FRAMED"], trait: { LABELED: { name: "Reel" }, FRAMED: structuredClone(world[film].trait.FRAMED) } },
      "reel.film.0": {
        slug: "reel.film.0",
        ontology: "use",
        traits: ["LABELED", "PLACED"],
        trait: { LABELED: { name: "film.0" }, PLACED: { layer: "reel", name: "film.0", ref: film, track: "V1", at: 24, span: { start: 0, duration: end(pier) }, active: true } },
      },
    };
    const [opened] = await pure.windows(reel, takes, "reel");
    assertEquals([opened.ref, opened.at, opened.mark], [film, 24, "kept"]);
    assertEquals(opened.windows, await pure.windows(world, takes, film));
  });

  await t.step("source is not mutated", () => {
    assertEquals(world, before);
  });
});

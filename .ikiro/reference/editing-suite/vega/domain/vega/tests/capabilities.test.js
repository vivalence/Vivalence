import { assert, assertEquals, assertInstanceOf } from "@std/assert";
import { dirname, fromFileUrl, join } from "@std/path";
import { steer } from "@vivalence/typology";
import * as shapes from "../schematics.js";
import * as pure from "../fold.js";
import { Refusal } from "../refusal.js";
import { aperture } from "../aperture/index.js";
import { tools } from "../tools/index.js";
import { store } from "./store.js";

const root = join(dirname(fromFileUrl(import.meta.url)), "../../..");
const harbour = join(root, "tests/topographies/harbour");

const load = async () => {
  const literals = [];
  for (const name of ["assets", "uses", "decisions", "cuts"]) literals.push(...(await import(join(harbour, `dataset/literals/${name}.js`))).default);
  return Object.fromEntries(literals.map((literal) => [
    literal.slug,
    { ...structuredClone(literal), ontology: literal.symbols.map((symbol) => symbol.slug).find((slug) => Object.hasOwn(shapes.ONTOLOGIES, slug)) },
  ]));
};

const minted = async (world, mode) => {
  const symbols = [];
  for (const name of ["asset", "use", "decision", "cut"]) symbols.push(...(await import(join(root, `topologies/${name}/dataset/symbols/ontological.js`))).default);
  const { entities } = store(symbols);
  const marks = (literal) => literal.symbols.filter((symbol) => symbol.slug !== literal.ontology).map((symbol) => symbol.slug);
  for (const one of Object.values(world).filter((one) => one.ontology === "asset")) {
    const recipe = pure.recipe(one);
    await entities.literal.asset({ slug: one.slug, name: one.trait.LABELED.name, [recipe.toLowerCase()]: one.trait[recipe], symbols: marks(one) }, mode);
  }
  for (const one of Object.values(world).filter((one) => one.ontology === "use")) {
    await entities.literal.use({ ...one.trait.PLACED, ...(one.traits.includes("JOINED") && { joins: one.trait.JOINED.joins }), symbols: marks(one) }, mode);
  }
  for (const one of Object.values(world).filter((one) => one.ontology === "decision")) {
    await entities.literal.decision({ slug: one.slug, name: one.trait.LABELED.name, ...one.trait.DECIDED, ...(one.traits.includes("ANNOTATED") && one.trait.ANNOTATED) }, mode);
  }
  for (const one of Object.values(world).filter((one) => one.ontology === "cut")) {
    await entities.literal.cut({ slug: one.slug, name: one.trait.LABELED.name, ...one.trait.SEQUENCED }, mode);
  }
  return entities;
};

const refusal = async (run) => {
  const error = await run().then(() => null, (error) => error);
  assertInstanceOf(error, Refusal, "a refusal, not a TypeError");
  return error.message;
};

Deno.test("capabilities", async (t) => {
  const world = await load();
  const before = structuredClone(world);
  const film = "harbour";
  const mode = { id: "mode" };
  const entities = await minted(world, mode);
  const placedOf = async (slug) => (await entities.literal.world())[slug].trait.PLACED;
  const timed = async () => Object.fromEntries(pure.timed(await entities.literal.world(), film).map((one) => [one.use, one]));
  const stamps = async () => pure.stamps(await entities.literal.world(), film);
  const original = await stamps();
  const split = {};

  await t.step("the mint reads mode.id and is total over an absent mode; the four new kinds are symbols of the vocabulary", async () => {
    assertEquals((await entities.literal.find({ slug: "dawn" })).map((one) => one.mode), ["mode"]);
    const bare = await entities.literal.asset({ slug: "mara-still", hallucinated: structuredClone(world.mara.trait.HALLUCINATED) });
    assertEquals(bare.mode, undefined);
    for (const kind of ["kind.reel", "kind.meme", "kind.sticker", "kind.text"]) {
      await entities.literal.asset({ slug: "mara-still", symbols: [kind] });
      assertEquals(bare.symbols.getItems().map((symbol) => symbol.slug), ["asset", kind]);
    }
    await entities.literal.retract({ slugs: ["mara-still"] });
  });

  await t.step("use and move take the new fields; a field written at its absent value is dropped, so one picture has one stamp", async () => {
    const dusk = await placedOf("harbour.dusk.0");
    await entities.literal.move({ slug: "harbour.dusk.0", speed: 1, volume: 1, reversed: false, keys: {}, pose: { ...shapes.PLACED_ABSENT.pose } });
    assertEquals(await placedOf("harbour.dusk.0"), dusk);
    assertEquals(await stamps(), original);
    await entities.literal.move({ slug: "harbour.dusk.0", speed: 2, crop: { x: 0.1, y: 0, width: 0.8, height: 1 } });
    assertEquals((await placedOf("harbour.dusk.0")).speed, 2);
    assert((await stamps()).get(film) !== original.get(film));
    await entities.literal.move({ slug: "harbour.dusk.0", speed: 1, crop: { ...shapes.PLACED_ABSENT.crop } });
    assertEquals(await placedOf("harbour.dusk.0"), dusk);
    assertEquals(await stamps(), original);
    await entities.literal.use({ layer: film, name: "gull.0", ref: "pier", track: "V2", at: 12, span: { start: 0, duration: 24 }, active: true, volume: 1, symbols: [] }, mode);
    assert(!Object.hasOwn(await placedOf("harbour.gull.0"), "volume"));
    await entities.literal.retract({ slugs: ["harbour.gull.0"] });
  });

  await t.step("move counts a use from a sibling, and from null counts it from the layer's first frame again", async () => {
    const pier = await placedOf("harbour.pier.0");
    const was = (await timed())["harbour.pier.0"].at;
    const dusk = (await timed())["harbour.dusk.0"];
    await entities.literal.move({ slug: "harbour.pier.0", from: { use: "dusk.0", edge: "end" }, at: was - dusk.at - dusk.duration });
    assertEquals((await timed())["harbour.pier.0"].at, was);
    assert((await entities.literal.world())["harbour.pier.0"].trait.PLACED.from);
    await entities.literal.move({ slug: "harbour.pier.0", from: null, at: pier.at });
    assertEquals(await placedOf("harbour.pier.0"), pier);
    assertEquals(await stamps(), original);
  });

  await t.step("split shortens the use at a frame and a second use follows it; a rider of the second half rides it, a rider of the first stays", async () => {
    const snapshot = await entities.literal.world();
    const dawn = snapshot["harbour.dawn.0"].trait.PLACED;
    const keys = { volume: [{ at: 0, value: 0 }, { at: dawn.span.duration, value: 1 }] };
    await entities.literal.move({ slug: "harbour.dawn.0", keys });
    await entities.literal.move({ slug: "harbour.dusk.0", from: { use: "dawn.0", edge: "end" }, at: snapshot["harbour.dusk.0"].trait.PLACED.at - dawn.at - dawn.span.duration });
    for (const [name, at] of [["early.0", 12], ["late.0", 60]]) {
      await entities.literal.use({ layer: film, name, ref: "pier", track: "V2", at, from: { use: "dawn.0", edge: "start" }, span: { start: 0, duration: 12 }, active: true, symbols: [] }, mode);
    }
    const joined = await entities.literal.world();
    const was = await timed();
    const cut = dawn.at + 48;
    const made = await entities.literal.split({ slug: "harbour.dawn.0", at: cut }, mode);
    const after = await entities.literal.world();
    const now = await timed();
    assertEquals(made.slug, "harbour.dawn.1");
    assertEquals(after["harbour.dawn.0"].trait.PLACED.span, { start: dawn.span.start, duration: 48 });
    assertEquals(after["harbour.dawn.1"].trait.PLACED.span, { start: dawn.span.start + 48, duration: dawn.span.duration - 48 });
    assertEquals(after["harbour.dawn.1"].trait.PLACED.from, { use: "dawn.0", edge: "end" });
    assertEquals([now["harbour.dawn.1"].at, now["harbour.dawn.1"].duration], [cut, dawn.span.duration - 48]);
    for (const slug of Object.keys(was).filter((slug) => slug !== "harbour.dawn.0")) assertEquals([now[slug].at, now[slug].live], [was[slug].at, was[slug].live], slug);
    assertEquals(after["harbour.early.0"].trait.PLACED.from.use, "dawn.0");
    assertEquals(after["harbour.late.0"].trait.PLACED.from, { use: "dawn.1", edge: "start" });
    assertEquals(after["harbour.dusk.0"].trait.PLACED.from.use, "dawn.1");
    assertEquals(after["harbour.crossfade.0"].trait.JOINED.joins, ["dawn.1", "dusk.0"]);
    assertEquals(pure.keyed(pure.placed(after["harbour.dawn.0"]).keys, "volume", 24, 1), pure.keyed(keys, "volume", 24, 1));
    assertEquals(pure.keyed(pure.placed(after["harbour.dawn.1"]).keys, "volume", 12, 1), pure.keyed(keys, "volume", 60, 1));
    assertEquals(pure.references(after["harbour.dusk.0"]).at(-1), "harbour.dawn.1");
    Object.assign(split, { snapshot, dawn, keys, joined });
  });

  await t.step("the writes that put a split back restore every stamp", async () => {
    const { snapshot, dawn, keys, joined } = split;
      await entities.literal.move({ slug: "harbour.dawn.0", span: dawn.span, keys });
      await entities.literal.move({ slug: "harbour.late.0", from: { use: "dawn.0", edge: "start" }, at: 60 });
      await entities.literal.move({ slug: "harbour.dusk.0", from: { use: "dawn.0", edge: "end" }, at: joined["harbour.dusk.0"].trait.PLACED.at });
      await entities.literal.save({ target: "harbour.crossfade.0", trait: { JOINED: { joins: joined["harbour.crossfade.0"].trait.JOINED.joins } } }, mode);
      assertEquals(await entities.literal.retract({ slugs: ["harbour.dawn.1"] }), { retracted: ["harbour.dawn.1"], joined: [] });
      assertEquals(await stamps(), await pure.stamps(joined, film));
      await entities.literal.retract({ slugs: ["harbour.early.0", "harbour.late.0"] });
      await entities.literal.move({ slug: "harbour.dusk.0", from: null, at: snapshot["harbour.dusk.0"].trait.PLACED.at });
      await entities.literal.move({ slug: "harbour.dawn.0", keys: {} });
      assertEquals(await stamps(), original);
  });

  await t.step("retime re-counts every use's at, span and keys with the rate in one write, and back again is the same world", async () => {
    const snapshot = await entities.literal.world();
    await entities.literal.move({ slug: "harbour.dawn.0", keys: { volume: [{ at: 24, value: 0.5 }] } });
    const keyed = await entities.literal.world();
    const rate = snapshot[film].trait.FRAMED.rate;
    const layer = await entities.literal.retime({ layer: film, rate: rate * 1.25 });
    assertEquals(layer.trait.FRAMED.rate, rate * 1.25);
    const after = await entities.literal.world();
    for (const use of pure.uses(keyed, film)) {
      const was = use.trait.PLACED;
      const now = after[use.slug].trait.PLACED;
      assertEquals([now.at, now.span.start, now.span.duration], [was.at, was.span.start, was.span.duration].map((frames) => Math.round(frames * 1.25)), use.slug);
    }
    assertEquals(after["harbour.dawn.0"].trait.PLACED.keys.volume, [{ at: 30, value: 0.5 }]);
    await entities.literal.retime({ layer: film, rate });
    assertEquals(await entities.literal.world(), keyed);
    await entities.literal.move({ slug: "harbour.dawn.0", keys: {} });
    assertEquals(await entities.literal.world(), snapshot);
  });

  await t.step("retime re-counts the at, span and keys a decision replaces over a use of the layer", async () => {
    const snapshot = await entities.literal.world();
    const rate = snapshot[film].trait.FRAMED.rate;
    const at = snapshot["harbour.dusk.0"].trait.PLACED.at + 8;
    const PLACED = { at, span: { start: 0, duration: 48 }, keys: { volume: [{ at: 24, value: 0.5 }] } };
    const decision = { slug: "dusk-later", target: "harbour.dusk.0", trait: { PLACED } };
    await entities.literal.decision(decision, mode);
    const decided = await entities.literal.world();
    await entities.literal.retime({ layer: film, rate: rate * 1.25 });
    assertEquals((await entities.literal.world())["dusk-later"].trait.DECIDED.trait.PLACED, {
      at: Math.round(at * 1.25),
      span: { start: 0, duration: Math.round(48 * 1.25) },
      keys: { volume: [{ at: Math.round(24 * 1.25), value: 0.5 }] },
    });
    await entities.literal.retime({ layer: film, rate });
    assertEquals(await entities.literal.world(), decided);
    await entities.literal.retract({ slugs: ["dusk-later"] });
    assertEquals(await entities.literal.world(), snapshot);
  });

  await t.step("a split at a use's first frame is refused with where a use splits", async () => {
    const dusk = (await timed())["harbour.dusk.0"];
    assertEquals(
      await refusal(() => entities.literal.split({ slug: "harbour.dusk.0", at: dusk.at }, mode)),
      `[vega] "harbour.dusk.0" splits only after its first frame and before its last — ` +
        `between ${dusk.at + 1} and ${dusk.at + dusk.duration - 1}`,
    );
    assertEquals(await stamps(), original);
  });

  await t.step("an op across a split joins both halves; one that holds two refuses, writing nothing", async () => {
    const params = { saturation: 1, contrast: 1, brightness: 0 };
    const parametric = { generator: "op.grade", params };
    await entities.literal.asset({ slug: "grade", parametric }, mode);
    const span = { start: 0, duration: 48 };
    const grade = { layer: film, name: "grade.0", ref: "grade", track: "fx", at: 24, span };
    await entities.literal.use({ ...grade, active: true, joins: ["dawn.0"], symbols: ["op.grade"] }, mode);
    const graded = await entities.literal.world();
    const dawn = graded["harbour.dawn.0"].trait.PLACED;
    const said = await refusal(() => entities.literal.split({ slug: "harbour.dawn.0", at: 90 }, mode));
    assert(said.includes(`"harbour.crossfade.0" plays across frame 90 and holds "dawn.0"`), said);
    assertEquals(await entities.literal.world(), graded);
    await entities.literal.split({ slug: "harbour.dawn.0", at: 48 }, mode);
    const after = await entities.literal.world();
    assertEquals(after["harbour.grade.0"].trait.JOINED.joins, ["dawn.0", "dawn.1"]);
    assertEquals(after["harbour.crossfade.0"].trait.JOINED.joins, ["dawn.1", "dusk.0"]);
    await entities.literal.move({ slug: "harbour.dawn.0", span: dawn.span });
    for (const slug of ["harbour.grade.0", "harbour.crossfade.0"]) {
      const JOINED = graded[slug].trait.JOINED;
      await entities.literal.save({ target: slug, trait: { JOINED } }, mode);
    }
    await entities.literal.retract({ slugs: ["harbour.dawn.1"] });
    assertEquals(await stamps(), await pure.stamps(graded, film));
    await entities.literal.retract({ slugs: ["harbour.grade.0", "grade"] });
    assertEquals(await stamps(), original);
  });

  await t.step("mark writes a note on an asset at a frame, the same frame again rewrites it, unmark removes it, and no stamp moves", async () => {
    const note = await entities.note.mark({ asset: "dawn", at: 48, text: "the gull crosses" }, mode);
    assertEquals([note.slug, note.trait.MARKED, note.mode], ["mark.dawn.48", { at: 48, text: "the gull crosses" }, "mode"]);
    await entities.note.mark({ asset: "dawn", at: 48, text: "the gull crosses late" }, mode);
    assertEquals((await entities.note.find({ trait: { MARKED: { $ne: null } } })).map((one) => one.trait.MARKED.text), ["the gull crosses late"]);
    assertEquals(await stamps(), original);
    assertEquals(await entities.note.unmark({ slug: "mark.dawn.48" }), { unmarked: "mark.dawn.48" });
    assertEquals(await entities.note.find({ trait: { MARKED: { $ne: null } } }), []);
  });

  await t.step("a take keeps what its bytes are; a fact of the wrong kind is refused", async () => {
    const literal = await entities.literal.named("pier");
    const stamp = original.get("pier");
    await entities.note.take({ literal, stamp, file: "takes/pier.mp4", id: "file-1", seconds: 4, rate: 24, width: 640, height: 360, sounds: false }, mode);
    assertEquals(await entities.note.takes(), [{ asset: "pier", stamp, file: "takes/pier.mp4", id: "file-1", seconds: 4, rate: 24, width: 640, height: 360, sounds: false }]);
    assert((await refusal(() => entities.note.take({ literal, stamp: "0", file: "x", width: "wide" }, mode))).includes("/width"));
  });

  await t.step("search answers the literals whose slug or name holds the text (the store's $like is a substring: its green only)", async () => {
    const held = Object.values(await entities.literal.world()).filter((one) => one.slug.includes("pier") || (one.trait.LABELED && one.trait.LABELED.name.includes("pier")));
    assertEquals((await entities.literal.matching({ text: "pier" })).map((one) => one.slug).sort(), held.map((one) => one.slug).sort());
    assert(held.some((one) => !one.slug.includes("pier")), "a name alone finds one");
    assertEquals((await entities.literal.matching({ text: "Empty" })).map((one) => one.slug), ["pier"]);
  });

  await t.step("retract takes an op that joins a retracted clip with it and names it in joined", async () => {
    const snapshot = await entities.literal.world();
    assertEquals(await entities.literal.retract({ slugs: ["harbour.dusk.0"] }), { retracted: ["harbour.dusk.0", "harbour.crossfade.0"], joined: ["harbour.crossfade.0"] });
    assert(!Object.hasOwn(await entities.literal.world(), "harbour.crossfade.0"));
    for (const slug of ["harbour.dusk.0", "harbour.crossfade.0"]) {
      const one = snapshot[slug];
      await entities.literal.use({ ...one.trait.PLACED, ...(one.traits.includes("JOINED") && { joins: one.trait.JOINED.joins }), symbols: slug.includes("crossfade") ? ["op.crossfade"] : [] }, mode);
    }
    assertEquals(await stamps(), original);
  });

  await t.step("every rule of a write is a refusal with its sentence", async () => {
    const dusk = await placedOf("harbour.dusk.0");
    const refused = {
      "from names another use": () => entities.literal.move({ slug: "harbour.dusk.0", from: { use: "nobody.0", edge: "end" } }),
      "is counted from \"dusk.0\" — from": () => entities.literal.move({ slug: "harbour.dusk.0", from: { use: "dusk.0", edge: "end" } }),
      "is counted from itself": async () => {
        await entities.literal.move({ slug: "harbour.dawn.0", from: { use: "pier.0", edge: "start" }, at: 0 });
        return entities.literal.move({ slug: "harbour.pier.0", from: { use: "dawn.0", edge: "end" }, at: 0 });
      },
      "a use with no from starts at frame 0 or later": () => entities.literal.move({ slug: "harbour.pier.0", at: -1 }),
      "would start before the first frame": () => entities.literal.move({ slug: "harbour.pier.0", from: { use: "dusk.0", edge: "start" }, at: -dusk.at - 1 }),
      "a key names one of": () => entities.literal.move({ slug: "harbour.dusk.0", keys: { loudness: [{ at: 0, value: 1 }] } }),
      "only an op's use takes params": () => entities.literal.use({ ...dusk, name: "dusk.9", params: { curve: "exp" }, symbols: [] }, mode),
      "an op joins other uses": () => entities.literal.use({ ...dusk, name: "fade.9", ref: "crossfade", joins: ["dawn.0", "nobody.0"], symbols: [] }, mode),
      "a move: / must not have additional properties": () => entities.literal.move({ slug: "harbour.dusk.0", ref: "pier" }),
      "no literal named \"nobody\"": () => entities.literal.move({ slug: "nobody", at: 1 }),
      "a plan: / required properties asset": () => entities.literal.plan({}),
      "\"harbour.dusk.0\" is no asset": () => entities.literal.plan({ asset: "harbour.dusk.0" }),
      "a cut: /sections/0": () => entities.literal.cut({ slug: "harbour-cut", subject: film, sections: [{ name: "casting" }] }, mode),
      "a use keeps its layer, its name and its ref": () => entities.literal.decision({ slug: "elsewhere", target: "harbour.dusk.0", trait: { PLACED: { layer: "dawn" } } }, mode),
      "a save over \"harbour.dusk.0\" replaces its ref": () => entities.literal.save({ target: "harbour.dusk.0", trait: { PLACED: { ref: "pier" } } }, mode),
      "an asset is made one way": () => entities.literal.asset({ slug: "two", sourced: world.pier.trait.SOURCED, framed: world[film].trait.FRAMED }, mode),
      "names no recipe": () => entities.literal.asset({ slug: "none" }, mode),
      "/references/0/role": () => entities.literal.asset({ slug: "voiced", hallucinated: { ...world.mara.trait.HALLUCINATED, references: [{ asset: "pier", role: "voice" }] } }, mode),
      "splits only after its first frame": () => entities.literal.split({ slug: "harbour.dusk.0", at: dusk.at }, mode),
      "an op is placed again, never split": () => entities.literal.split({ slug: "harbour.crossfade.0", at: 90 }, mode),
      "only a frame has a rate": () => entities.literal.retime({ layer: "pier", rate: 30 }),
      "a retime: /rate": () => entities.literal.retime({ layer: film, rate: 7 }),
      "an asset: /framed/width must be multiple of 2": () => entities.literal.asset({ slug: "odd", framed: { rate: 24, width: 641, height: 360 } }, mode),
      "a mark is a note on an asset": () => entities.note.mark({ asset: "harbour.dusk.0", at: 0, text: "x" }, mode),
      "no mark \"mark.dawn.1\"": () => entities.note.unmark({ slug: "mark.dawn.1" }),
      "a search: /text": () => entities.literal.matching({ text: "" }),
      "a retract: /slugs": () => entities.literal.retract({ slugs: [] }),
      "a touches: / required properties cut": () => entities.literal.touches({ asset: film }),
    };
    for (const [sentence, run] of Object.entries(refused)) {
      const said = await refusal(run);
      assert(sentence.split(" / ").every((part) => said.includes(part)), `${sentence} in ${said}`);
    }
    await entities.literal.move({ slug: "harbour.dawn.0", from: null, at: world["harbour.dawn.0"].trait.PLACED.at });
    assertEquals(await stamps(), original);
  });

  await t.step("an op's use takes params checked against the op's input and keys of its params", async () => {
    await entities.literal.asset({ slug: "grade", parametric: { generator: "op.grade", params: { saturation: 1, contrast: 1, brightness: 0 } } }, mode);
    const grade = { layer: film, name: "grade.0", ref: "grade", track: "fx", at: 0, span: { start: 0, duration: 24 }, active: true, joins: ["dawn.0"], symbols: ["op.grade"] };
    assert((await refusal(() => entities.literal.use({ ...grade, params: { saturation: "high" } }, mode))).includes("params of \"harbour.grade.0\""));
    assert((await refusal(() => entities.literal.use({ ...grade, keys: { "params.hue": [{ at: 0, value: 1 }] } }, mode))).includes("params.saturation"));
    await entities.literal.use({ ...grade, params: { saturation: 1.2 }, keys: { "params.saturation": [{ at: 0, value: 1 }, { at: 24, value: 1.4 }] } }, mode);
    assertEquals((await placedOf("harbour.grade.0")).params, { saturation: 1.2 });
    await entities.literal.retract({ slugs: ["harbour.grade.0", "grade"] });
    assertEquals(await stamps(), original);
  });

  await t.step("a save writes null to take a field away at its owner, so an undo removes what a change added", async () => {
    const target = "harbour.crossfade.0";
    await entities.literal.save({ target, trait: { PLACED: { params: { curve: "exp" }, volume: 0.5 } } }, mode);
    assertEquals([(await placedOf(target)).params, (await placedOf(target)).volume], [{ curve: "exp" }, 0.5]);
    await entities.literal.save({ target, trait: { PLACED: { params: null, volume: null } } }, mode);
    assertEquals(Object.hasOwn(await placedOf(target), "params"), false);
    assertEquals(Object.hasOwn(await placedOf(target), "volume"), false);
    assertEquals(await stamps(), original);
  });

  await t.step("a new frame of the home's /new is taken as a reel, as a film, or as any kind it names", async () => {
    for (const kind of ["reel", "film", "meme"]) {
      const framed = { rate: 30, width: 1080, height: 1920 };
      const made = await entities.literal.asset({ slug: `${kind}-0`, framed, symbols: [`kind.${kind}`] }, mode);
      assertEquals(made.symbols.getItems().map((symbol) => symbol.slug), ["asset", `kind.${kind}`]);
      await entities.literal.retract({ slugs: [`${kind}-0`] });
    }
  });

  await t.step("a save judges the folded world at every owner before it writes any", async () => {
    const dusk = await placedOf("harbour.dusk.0");
    await entities.literal.decision({ slug: "dusk-later", target: "harbour.dusk.0", trait: { PLACED: { at: dusk.at + 1 } } }, mode);
    await entities.literal.cut({ slug: "later", subject: film, sections: [{ name: "time", decisions: ["dusk-later"] }], off: [] }, mode);
    const lens = { cut: "later" };
    const early = -(dusk.at + 1000);
    assert((await refusal(() => entities.literal.save({ target: "harbour.dusk.0", trait: { PLACED: { at: early, volume: 0.5 } }, ...lens }, mode))).includes("harbour.dusk.0"));
    const literals = await entities.literal.world();
    assertEquals(literals["dusk-later"].trait.DECIDED.trait.PLACED, { at: dusk.at + 1 });
    assertEquals(Object.hasOwn(literals["harbour.dusk.0"].trait.PLACED, "volume"), false);
    assertEquals(pure.timed(pure.fold(literals, lens), film).find((one) => one.use === "harbour.dusk.0").at, dusk.at + 1);
    assert((await refusal(() => entities.literal.decision({ slug: "dusk-lost", target: "harbour.dusk.0", trait: { PLACED: { from: { use: "nobody.0", edge: "end" } } } }, mode))).includes("from names another use"));
    await entities.literal.save({ target: "harbour.dusk.0", trait: { PLACED: { at: dusk.at + 2 } }, ...lens }, mode);
    assertEquals((await entities.literal.world())["dusk-later"].trait.DECIDED.trait.PLACED, { at: dusk.at + 2 });
    await entities.literal.retract({ slugs: ["later", "dusk-later"] });
    assertEquals(await stamps(), original);
  });

  await t.step("/render hands mode.call the plan's input with who asked beside it; the routes and tools hold the new natures", async () => {
    const input = { asset: film, cut: "harbour-cut", upto: 1 };
    const handed = [];
    const context = { input, user: { id: "u" }, mode: { id: "m" }, thread: { id: "t" }, modes: { asset: { render: { call: { "/enqueue": (given) => handed.push(given) } } } } };
    await steer.dispatch.execute(aperture, context, "/render");
    assertEquals(handed, [{ ...input, user: "u", thread: "t" }]);
    const natures = (vector) => [...vector.trie].map(([pattern]) => `/${pattern.nature}`);
    for (const nature of ["/split", "/retime", "/mark", "/unmark", "/search"]) assert(natures(aperture).includes(nature), nature);
    for (const nature of ["/split", "/retime", "/move", "/use"]) assert(natures(tools).includes(nature), nature);
  });

  await t.step("source is not mutated", () => {
    assertEquals(world, before);
  });
});

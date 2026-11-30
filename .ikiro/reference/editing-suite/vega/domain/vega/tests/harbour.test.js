import { assert, assertEquals } from "@std/assert";
import { encodeHex } from "@std/hex";
import { dirname, fromFileUrl, join } from "@std/path";
import paladin from "@vivalence/paladin";
import { v } from "@vivalence/typology";
import * as shapes from "../schematics.js";
import * as pure from "../fold.js";
import { OPS } from "../generators/index.js";
import { lift, lower } from "../executors/graphed.js";
import { framed, graph, laid } from "../executors/framed.js";
import { provider } from "../../../services/ffmpeg/provider/index.js";
import nodes from "../../../topologies/node/dataset/symbols/ported.js";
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

const faults = (literals) =>
  Object.values(literals).flatMap((one) => [
    ...one.traits.filter((trait) => !shapes.ONTOLOGIES[one.ontology].traits.includes(trait)).map((trait) => `${one.slug} carries no ${trait}`),
    ...(one.traits.filter((trait) => shapes.RECIPES.includes(trait)).length > 1 ? [`${one.slug} has two recipes`] : []),
    ...one.traits
      .filter((trait) => Object.hasOwn(shapes.TRAITS, trait))
      .flatMap((trait) => [...shapes.TRAITS[trait].errors(one.trait[trait])].map((error) => `${one.slug} ${trait}${error.instancePath} ${error.message}`)),
  ]);

const marked = (plan, mark) => plan.filter((one) => one.mark === mark).map((one) => one.asset);

Deno.test("harbour", async (t) => {
  const world = await load();
  const before = structuredClone(world);
  const cut = "harbour-cut";
  const film = world[cut].trait.SEQUENCED.subject;
  const [recast, warmer] = pure.order(world[cut]);
  const reachers = (literals, target) => [...pure.reach(literals, film)].filter((asset) => [...pure.reach(literals, asset)].includes(target));
  const restamped = async (literals) => {
    const was = await pure.stamps(world, film);
    return [...(await pure.stamps(literals, film))].filter(([asset, stamp]) => was.get(asset) !== stamp).map(([asset]) => asset);
  };
  const takes = [];
  const render = async (lens) => {
    for (const one of (await pure.plan(pure.fold(world, lens), takes, film)).filter((one) => one.mark !== "kept")) {
      takes.push({ asset: one.asset, stamp: one.stamp, file: `takes/${one.asset}-${one.stamp}.mp4` });
    }
  };

  await t.step("every literal holds its ontology's traits, one recipe, valid payloads", () => {
    assertEquals(faults(world), []);
    assert(Object.values(world).filter((one) => one.ontology === "asset").every((asset) => pure.recipe(asset)));
  });

  await t.step("the freight is the bytes SOURCED hashes", async () => {
    const bytes = await Deno.readFile(join(harbour, "freight", world.pier.trait.SOURCED.file));
    assertEquals(encodeHex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 16), world.pier.trait.SOURCED.hash);
  });

  await t.step("references are what the twitch writes into uses", () => {
    const fade = world["harbour.crossfade.0"];
    assertEquals(pure.references(world.dusk), [world.dusk.trait.GRAPHED.nodes[1].values.asset]);
    assertEquals(pure.references(fade), [fade.trait.PLACED.layer, fade.trait.PLACED.ref]);
    assertEquals(pure.references(world[recast]), [world[recast].trait.DECIDED.target]);
    assertEquals(pure.references(world[cut]), [film, recast, warmer]);
  });

  await t.step("reach walks inputs first, once each, and never an op", () => {
    const reached = [...pure.reach(world, film)];
    assertEquals(reached.at(-1), film);
    assertEquals(new Set(reached).size, reached.length);
    for (const asset of reached) for (const input of pure.inputs(world, asset)) assert(reached.indexOf(input) < reached.indexOf(asset), `${input} before ${asset}`);
    for (const op of pure.ops(world, film)) assert(!reached.includes(op.trait.PLACED.ref), `${op.trait.PLACED.ref} has no take`);
    assert(![...pure.reach(world, "mara")].includes(film));
  });

  await t.step("a plan asks an asset and needs no cut", async () => {
    assertEquals(marked(await pure.plan(world, takes, film), "never"), [...pure.reach(world, film)]);
    await render({});
    assertEquals(marked(await pure.plan(world, takes, film), "kept"), [...pure.reach(world, film)]);
    assertEquals((await pure.plan(world, takes, "dawn")).map((one) => one.asset), [...pure.reach(world, "dawn")]);
  });

  await t.step("a recast makes stale what reaches its target, and nothing else; toggled back, every take is kept", async () => {
    const moved = reachers(world, world[recast].trait.DECIDED.target);
    assertEquals(marked(await pure.plan(pure.fold(world, { cut, upto: 1 }), takes, film), "stale"), moved);
    await render({ cut, upto: 1 });
    assertEquals(marked(await pure.plan(pure.fold(world, { cut, upto: 1 }), takes, film), "kept"), [...pure.reach(world, film)]);
    assertEquals(marked(await pure.plan(pure.fold(world, { cut, upto: 0 }), takes, film), "kept"), [...pure.reach(world, film)]);
    const held = { ...world, [cut]: { ...world[cut], trait: { ...world[cut].trait, SEQUENCED: { ...world[cut].trait.SEQUENCED, off: [recast] } } } };
    assertEquals(marked(await pure.plan(pure.fold(held, { cut }), takes, film), "stale"), reachers(world, world[warmer].trait.DECIDED.target));
    const target = world[recast].trait.DECIDED.target;
    assertEquals((await pure.stamps(pure.fold(held, { cut }), film)).get(target), (await pure.stamps(world, film)).get(target));
    assert((await pure.stamps(pure.fold(world, { cut }), film)).get(target) !== (await pure.stamps(world, film)).get(target));
    assertEquals(new Set(takes.map((take) => take.stamp)).size, takes.length);
    assertEquals(takes.flatMap((take) => [...shapes.TAKEN.errors({ stamp: take.stamp, file: take.file })]), []);
  });

  await t.step("touches is what the last decision folded moves", async () => {
    assertEquals(await pure.touches(world, { cut, upto: 0 }, film), []);
    assertEquals(await pure.touches(world, { cut, upto: 1 }, film), reachers(world, world[recast].trait.DECIDED.target));
    assertEquals(await pure.touches(world, { cut, upto: 2 }, film), reachers(world, world[warmer].trait.DECIDED.target));
    assertEquals(await pure.touches(world, { cut }, film), await pure.touches(world, { cut, upto: 2 }, film));
  });

  await t.step("an op has no take: its recipe moves the frame that applies it, and only that", async () => {
    const [fade] = pure.ops(world, film);
    const op = fade.trait.PLACED.ref;
    const longer = { ...world, [op]: { ...world[op], trait: { ...world[op].trait, PARAMETRIC: { ...world[op].trait.PARAMETRIC, params: { curve: "exp" } } } } };
    assert(!(await pure.stamps(world, film)).has(op));
    assertEquals(await restamped(longer), [film]);
    assertEquals([...OPS[world[op].trait.PARAMETRIC.generator].joins.errors(fade.trait.JOINED.joins)], []);
  });

  await t.step("a clip moved, an op retimed, a use held inactive: each moves its frame, and only that", async () => {
    const [clip] = pure.clips(world, film);
    const [fade] = pure.ops(world, film);
    const placed = (use, fields) => ({ ...world, [use.slug]: { ...use, trait: { ...use.trait, PLACED: { ...use.trait.PLACED, ...fields } } } });
    assertEquals(await restamped(placed(clip, { at: clip.trait.PLACED.at + 1 })), [film]);
    assertEquals(await restamped(placed(fade, { at: fade.trait.PLACED.at + 1 })), [film]);
    const held = placed(clip, { active: false });
    assertEquals(await restamped(held), [film]);
    assert(!pure.inputs(held, film).includes(clip.trait.PLACED.ref));
  });

  await t.step("the tree lists the assets no use names, each opened into its uses", () => {
    const named = Object.values(world).filter((one) => one.ontology === "use").map((use) => use.trait.PLACED.ref);
    const roots = Object.values(world).filter((one) => one.ontology === "asset" && !named.includes(one.slug)).map((one) => one.slug).sort();
    const inside = pure.uses(world, film).map((use) => ({ depth: 1, use: use.slug, asset: use.trait.PLACED.ref }));
    const listed = pure.tree(world);
    const at = listed.findIndex((one) => one.depth === 0 && one.asset === film);
    assertEquals(listed.filter((one) => one.depth === 0).map((one) => one.asset), roots);
    assertEquals(listed.slice(at + 1, at + 1 + inside.length), inside);
  });

  await t.step("a field under a lens has an owner: the last decision folded that replaces it, else the literal", async () => {
    const target = world[recast].trait.DECIDED.target;
    const [[trait, fields]] = Object.entries(world[recast].trait.DECIDED.trait);
    const [field] = Object.keys(fields);
    assertEquals(pure.owner(world, { cut, upto: 2 }, target, trait, field), recast);
    assertEquals(pure.owner(world, { cut, upto: 0 }, target, trait, field), undefined);
    assertEquals(pure.owner(world, {}, target, trait, field), undefined);
    assertEquals(pure.owner(world, { cut, upto: 2 }, target, trait, "faculty"), undefined);
    const sequenced = world[cut].trait.SEQUENCED;
    const twice = {
      ...world,
      again: { ...world[recast], slug: "again" },
      [cut]: { ...world[cut], trait: { ...world[cut].trait, SEQUENCED: { ...sequenced, sections: [...sequenced.sections, { name: "again", decisions: ["again"] }] } } },
    };
    assertEquals(pure.owner(twice, { cut }, target, trait, field), "again");
    assertEquals(pure.owner(twice, { cut, upto: 2 }, target, trait, field), recast);

    const lens = { cut, upto: 2 };
    const seen = async (literals) => (await pure.stamps(pure.fold(literals, lens), film)).get(target);
    const onLiteral = { ...world, [target]: { ...world[target], trait: { ...world[target].trait, [trait]: { ...world[target].trait[trait], [field]: "mara, 50s" } } } };
    assertEquals(await seen(onLiteral), await seen(world));
    const decided = world[recast].trait.DECIDED;
    const atOwner = { ...world, [recast]: { ...world[recast], trait: { ...world[recast].trait, DECIDED: { ...decided, trait: { [trait]: { ...fields, [field]: "mara, 50s" } } } } } };
    assert((await seen(atOwner)) !== (await seen(world)));
    assertEquals((await pure.stamps(atOwner, film)).get(target), (await pure.stamps(world, film)).get(target));
  });

  await t.step("the capabilities mint the harbour world over a store in memory, save at the owner, move, refuse and retract", async () => {
    const symbols = [];
    for (const name of ["asset", "use", "decision", "cut"]) symbols.push(...(await import(join(root, `topologies/${name}/dataset/symbols/ontological.js`))).default);
    const { entities } = store(symbols);
    const mode = { entity: { id: "mode" } };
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
    await entities.literal.cut({ slug: cut, name: world[cut].trait.LABELED.name, ...world[cut].trait.SEQUENCED }, mode);

    const minted = await entities.literal.world();
    for (const one of Object.values(world)) {
      assertEquals(minted[one.slug].ontology, one.ontology);
      assertEquals(new Set(minted[one.slug].traits), new Set(one.traits));
      assertEquals(minted[one.slug].trait, one.trait.LABELED.name === one.trait.PLACED?.name ? { ...one.trait, LABELED: { name: one.slug } } : one.trait);
    }
    assertEquals(await pure.stamps(minted, film), await pure.stamps(world, film));

    const [clip] = pure.clips(world, film);
    const [fade] = pure.ops(world, film);
    const refused = async (run) => (await run().then(() => "accepted", (error) => error.message));
    assert((await refused(() => entities.literal.use({ ...clip.trait.PLACED, layer: "dawn" }, mode))).includes("only a FRAMED asset has an interior"));
    assert((await refused(() => entities.literal.use({ ...fade.trait.PLACED, name: "bare.0" }, mode))).includes("is an op"));
    assert((await refused(() => entities.literal.use({ ...clip.trait.PLACED, name: "joined.0", joins: fade.trait.JOINED.joins }, mode))).includes("is no op"));
    assert((await refused(() => entities.literal.retract({ slugs: [clip.trait.PLACED.ref] }))).includes("is still named by"));
    assert((await refused(() => entities.literal.decision({ slug: "bad", target: film, trait: { HALLUCINATED: { prompt: "x" } } }, mode))).includes("carries no HALLUCINATED"));
    assert((await refused(() => entities.literal.cut({ slug: cut, subject: film, off: ["nobody"] }, mode))).includes("held off but not sequenced"));

    const target = world[recast].trait.DECIDED.target;
    const [[trait, fields]] = Object.entries(world[recast].trait.DECIDED.trait);
    const [field] = Object.keys(fields);
    const free = Object.keys(world[target].trait[trait]).find((one) => one !== field && typeof world[target].trait[trait][one] === "string");
    const saved = await entities.literal.save({ target, trait: { [trait]: { [field]: "mara, 50s", [free]: "another/faculty" } }, cut, upto: 2 }, mode);
    assertEquals(saved.map((literal) => literal.slug).sort(), [target, recast].sort());
    const after = await entities.literal.world();
    assertEquals(after[recast].trait.DECIDED.trait[trait][field], "mara, 50s");
    assertEquals(after[target].trait[trait][field], world[target].trait[trait][field]);
    assertEquals(after[target].trait[trait][free], "another/faculty");
    assertEquals(after[recast].trait.ANNOTATED, world[recast].trait.ANNOTATED);
    assertEquals((await entities.literal.save({ target, trait: { [trait]: { [field]: "mara, 20s" } } }, mode)).map((literal) => literal.slug), [target]);
    assertEquals((await entities.literal.world())[target].trait[trait][field], "mara, 20s");
    assert((await refused(() => entities.literal.save({ target, trait: { FRAMED: { rate: 25 } } }, mode))).includes("carries no FRAMED"));
    await entities.literal.save({ target, trait: { [trait]: { [field]: world[target].trait[trait][field], [free]: world[target].trait[trait][free] } } }, mode);
    await entities.literal.save({ target, trait: { [trait]: fields }, cut, upto: 2 }, mode);
    assertEquals(await pure.stamps(await entities.literal.world(), film), await pure.stamps(world, film));

    await entities.literal.asset({ slug: "reel", framed: world[film].trait.FRAMED }, mode);
    await entities.literal.use({ ...clip.trait.PLACED, layer: "reel", name: "film.0", ref: film }, mode);
    assert((await refused(() => entities.literal.use({ ...clip.trait.PLACED, name: "reel.0", ref: "reel" }, mode))).includes("would eat itself"));
    await entities.literal.move({ slug: "reel.film.0", at: 24 });
    assertEquals((await entities.literal.world())["reel.film.0"].trait.PLACED.at, 24);
    assertEquals((await entities.literal.plan({ asset: "reel" })).map((one) => one.asset), [...pure.reach(world, film), "reel"]);
    for (const one of await entities.literal.plan({ asset: film })) await entities.note.take({ literal: await entities.literal.named(one.asset), stamp: one.stamp, file: `takes/${one.asset}-${one.stamp}.mp4` }, mode);
    assertEquals(marked(await entities.literal.plan({ asset: "reel" }), "never"), ["reel"]);
    assertEquals(marked(await entities.literal.plan({ asset: film, cut, upto: 1 }), "stale"), reachers(world, world[recast].trait.DECIDED.target));
    assertEquals(await entities.literal.touches({ asset: film, cut, upto: 1 }), reachers(world, world[recast].trait.DECIDED.target));
    assertEquals(await entities.literal.retract({ slugs: ["reel.film.0", "reel"] }), { retracted: ["reel", "reel.film.0"], joined: [] });
  });

  await t.step("lower is ComfyUI's prompt, lift its output", () => {
    const ported = Object.fromEntries(nodes.map((symbol) => [symbol.slug, symbol.trait.PORTED]));
    const graphed = world.dusk.trait.GRAPHED;
    assertEquals(nodes.flatMap((symbol) => [...shapes.PORTED.errors(symbol.trait.PORTED)]), []);
    assertEquals(lower(graphed, { mara: "takes/mara-1.png" }, ported), {
      1: { class_type: "LoadImage", inputs: { image: "takes/mara-1.png" } },
      3: { class_type: "wan", inputs: { ...graphed.nodes[3].values, subject: ["1", 0], prompt: graphed.nodes[2].values.text } },
    });
    assertEquals(lift({ outputs: { 3: { videos: [{ filename: "dusk.mp4" }] } } }, graphed.output), { filename: "dusk.mp4" });
  });

  await t.step("FRAMED renders its interior through the ffmpeg service, the crossfade on the overlap", async () => {
    const scratch = await Deno.makeTempDir({ prefix: "vega-test-" });
    const ffmpeg = provider({ manifest: { slug: "ffmpeg" }, statics: {} });
    try {
      const takes = {};
      for (const [slug, source] of [["dawn", "testsrc2"], ["dusk", "smptebars"]]) {
        const path = join(scratch, `${slug}.mp4`);
        await ffmpeg.run({ inputs: [], graph: `${source}=s=640x360:r=24:d=4[out]`, maps: ["[out]"], output: { path, options: ["-c:v", "libx264", "-pix_fmt", "yuv420p"] }, seconds: 4 });
        takes[slug] = { path, ...(await ffmpeg.probe(path)) };
      }
      takes.pier = { path: join(harbour, "freight/pier.mp4"), ...(await ffmpeg.probe(join(harbour, "freight/pier.mp4"))) };
      const frame = { ...world[film].trait.FRAMED, width: 640, height: 360 };
      const small = { ...world, [film]: { ...world[film], trait: { ...world[film].trait, FRAMED: frame } } };
      const [fade] = pure.ops(world, film);
      const later = pure.timed(world, film).find((one) => one.name === fade.trait.JOINED.joins.at(-1));
      const built = graph(frame, laid(small, film), takes, {}, {});
      assert(built.graph.includes(`xfade=transition=fade:duration=${fade.trait.PLACED.span.duration / frame.rate}:offset=${later.at / frame.rate}`));
      const fractions = [];
      const answer = await framed({
        literal: small[film], world: small, stamp: "s", takes, providers: { ffmpeg },
        scratch: (name) => join(scratch, name), progress: (fraction) => fractions.push(fraction), signal: new AbortController().signal,
      });
      const end = Math.max(...pure.timed(world, film).filter((one) => one.live).map((one) => one.at + one.duration));
      assertEquals([answer.type, (await ffmpeg.probe(answer.path)).seconds.toFixed(1), fractions.at(-1)], ["video/mp4", (end / frame.rate).toFixed(1), 1]);
    } finally {
      await ffmpeg.close();
      await Deno.remove(scratch, { recursive: true });
    }
  });

  await t.step("every module of the package loads; every mode's buffer is a schema", async () => {
    const failed = [];
    const loaded = [];
    const walked = await paladin.find.walk(/\.js$/)(root);
    const daemon = walked.filter((file) => !["/tests/", "/buffer/"].some((part) => file.absolute.includes(part)));
    for (const entry of daemon) {
      try {
        const module = await import(entry.absolute);
        if (module.buffer) assertEquals(typeof module.buffer.check, "function");
        loaded.push(entry.absolute);
      } catch (error) {
        failed.push(`${entry.absolute.slice(root.length + 1)}: ${error.message}`);
      }
    }
    assertEquals(failed, []);
    assert(loaded.some((file) => file.endsWith("vega.viva.js")));
    assertEquals(typeof v.buffer, "function");
  });

  await t.step("a stray trait, two recipes, a bad payload and an unknown role are refused", () => {
    const refused = faults({
      bad: { slug: "bad", ontology: "asset", traits: ["SOURCED", "FRAMED", "PLACED"], trait: { SOURCED: { file: "a", hash: "b" }, FRAMED: { rate: 24, width: 16, height: 16 }, PLACED: {} } },
      role: { slug: "role", ontology: "asset", traits: ["HALLUCINATED"], trait: { HALLUCINATED: { faculty: "x", prompt: "y", references: [{ asset: "mara", role: "hero" }], settings: {} } } },
    });
    for (const fault of ["bad carries no PLACED", "bad has two recipes", "bad PLACED", "role HALLUCINATED/references/0/role"]) {
      assert(refused.some((one) => one.startsWith(fault)), `${fault} in ${refused.join(" | ")}`);
    }
  });

  await t.step("source is not mutated", () => {
    assertEquals(world, before);
  });
});

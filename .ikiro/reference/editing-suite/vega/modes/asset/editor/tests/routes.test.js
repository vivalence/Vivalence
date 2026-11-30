import { assert, assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join } from "@std/path";
import { steer } from "@vivalence/typology";
import * as fold from "../../../../domain/vega/fold.js";
import * as schematics from "../../../../domain/vega/schematics.js";
import { Refusal } from "../../../../domain/vega/refusal.js";
import { aperture as domainAperture } from "../../../../domain/vega/aperture/index.js";
import { store } from "../../../../domain/vega/tests/store.js";
import { aperture as editor } from "../aperture/index.js";
import { tools } from "../tools/index.js";
import { aperture as cutEditor } from "../../../cut/editor/aperture/index.js";
import { aperture as cutPlayer } from "../../../cut/player/aperture/index.js";
import { shown } from "../../../cut/editor/harness.js";

const root = join(dirname(fromFileUrl(import.meta.url)), "../../../..");

const domain = { fold, schematics, Refusal, aperture: domainAperture };

const natures = (vector) => [...vector.trie].map(([pattern]) => `/${pattern.nature}`);

Deno.test("the editor modes' routes", async (t) => {
  const literals = [];
  for (const name of ["assets", "uses", "decisions", "cuts"]) {
    literals.push(...(await import(join(root, `tests/topographies/reel/dataset/literals/${name}.js`))).default);
  }
  const before = structuredClone(literals);
  const symbols = [];
  for (const name of ["asset", "use", "decision", "cut"]) symbols.push(...(await import(join(root, `topologies/${name}/dataset/symbols/ontological.js`))).default);
  for (const name of ["ported", "ours", "comfy"]) symbols.push(...(await import(join(root, `topologies/node/dataset/symbols/${name}.js`))).default);
  const held = store(symbols);
  held.seed(literals);
  const entities = held.entities;
  const handed = [];
  const call = new Proxy({}, {
    get: (target, nature) => (caller) => {
      handed.push({ nature, caller });
      return steer.dispatch.execute(domain.aperture, { ...caller, entities, domain }, nature);
    },
  });
  const mode = { id: "m", cortex: { faculties: new Map() } };
  const context = (input) => ({ input, user: { id: "u" }, mode, thread: { id: "t" }, entities, domain, call });
  const route = (aperture, nature, input) => steer.dispatch.execute(aperture, context(input), nature);

  await t.step("each editor mode opens every route of the domain, its own read routes beside them", () => {
    const every = natures(domain.aperture);
    for (const aperture of [editor, cutEditor, cutPlayer]) assertEquals(every.filter((nature) => !natures(aperture).includes(nature)), []);
    assertEquals(natures(editor).filter((nature) => !every.includes(nature)), ["/schematics", "/vocabulary", "/versions", "/takes", "/palette", "/faculties"]);
  });

  await t.step("a hand-on route hands the call on whole and answers a Refusal as a value", async () => {
    const input = { layer: "nobody", name: "x.0", ref: "reel-dawn", track: "V1", at: 0, span: { start: 0, duration: 1 }, active: true };
    assertEquals(await route(editor, "/use", input), { refused: '[vega] no literal named "nobody"' });
    assertEquals(handed.at(-1), { nature: "/use", caller: { user: { id: "u" }, mode, input } });
    const found = await route(cutPlayer, "/search", { text: "reel-pi" });
    assertEquals(found.refused, null);
    assertEquals(found.answer.map((one) => one.slug), ["reel-pier"]);
    const moved = await route(cutEditor, "/move", { slug: "reel.score.0", at: 30 });
    assertEquals([moved.refused, moved.answer.trait.PLACED.at], [null, 30]);
    assertEquals((await route(editor, "/move", { slug: "reel.score.0", at: 0 })).answer.trait.PLACED.at, 0);
    assert((await route(editor, "/move", { slug: "reel.dawn.0", at: -1 })).refused.includes("starts at -1"));
  });

  await t.step("/tree answers each entry's name, kinds, recipe and mark, a FRAMED one its frame, length and cuts", async () => {
    const { refused, answer } = await route(editor, "/tree", {});
    assertEquals(refused, null);
    const reel = answer.find((entry) => entry.depth === 0 && entry.asset === "reel");
    assertEquals(reel, {
      depth: 0, asset: "reel", name: "Harbour, the reel", kinds: ["kind.reel"], recipe: "FRAMED", mark: "never",
      frame: { rate: 30, width: 1080, height: 1920 }, length: 780, cuts: 3,
    });
    const dawn = answer.find((entry) => entry.use === "reel.dawn.0");
    assertEquals(dawn, { depth: 1, use: "reel.dawn.0", asset: "reel-dawn", name: "Dawn", kinds: ["kind.shot"], recipe: "SOURCED", mark: "never" });
    assertEquals(answer.find((entry) => entry.use === "reel.crossfade.0").mark, null);
    assertEquals(answer.find((entry) => entry.asset === "reel-film").length, 1620);
    assertEquals(answer.find((entry) => entry.asset === "reel-film").cuts, 0);
    assertEquals(answer.find((entry) => entry.use === "reel-film.storm.0").length, 570);
    const short = await route(editor, "/tree", { cut: "short" });
    assertEquals(short.answer.find((entry) => entry.depth === 0 && entry.asset === "reel").length, 510);
    const square = await route(editor, "/tree", { cut: "square" });
    assertEquals(square.answer.find((entry) => entry.depth === 0 && entry.asset === "reel").frame, { rate: 30, width: 1080, height: 1080 });
    assertEquals(await route(editor, "/tree", { cut: "reel" }), { refused: '[vega] "reel" is no cut — a lens is a cut' });
    assertEquals(await route(editor, "/tree", null), { refused: "[vega] the input:  must be object" });
  });

  await t.step("/versions answers the cuts over an asset, each with its frame and its holds", async () => {
    assertEquals((await route(editor, "/versions", { asset: "reel" })).answer, [
      { slug: "short", name: "short", frame: { rate: 30, width: 1080, height: 1920 }, holds: ["reel.dusk.0"] },
      { slug: "square", name: "square", frame: { rate: 30, width: 1080, height: 1080 }, holds: [] },
      { slug: "wide", name: "wide", frame: { rate: 30, width: 1920, height: 1080 }, holds: [] },
    ]);
    assertEquals((await route(editor, "/versions", { asset: "reel-film" })).answer, []);
    assertEquals(await route(editor, "/versions", { asset: "short" }), { refused: '[vega] "short" is no asset — a version is a cut over an asset' });
  });

  await t.step("/takes answers an asset's TAKEN notes with their facts, newest last, kept under the lens", async () => {
    const dawn = await entities.literal.named("reel-dawn");
    const [stamp] = (await domain.fold.plan(await entities.literal.world(), [], "reel-dawn")).map((one) => one.stamp);
    await entities.note.take({ literal: dawn, stamp: "0000000000000000", file: "takes/old.mp4" }, mode);
    await entities.note.take({ literal: dawn, stamp, file: "reel/dawn.mp4", seconds: 8, rate: 30, width: 540, height: 960, sounds: false }, mode);
    assertEquals((await route(editor, "/takes", { asset: "reel-dawn" })).answer, [
      { stamp: "0000000000000000", file: "takes/old.mp4", kept: false },
      { stamp, file: "reel/dawn.mp4", seconds: 8, rate: 30, width: 540, height: 960, sounds: false, kept: true },
    ]);
    assertEquals((await route(editor, "/takes", { asset: "reel-pier" })).answer, []);
    assertEquals((await route(editor, "/tree", {})).answer.find((entry) => entry.use === "reel.dawn.0").mark, "kept");
    assertEquals(await route(editor, "/takes", {}), { refused: "[vega] the input:  must have required properties asset" });
  });

  await t.step("/palette answers the node symbols by family, with their ports and values", async () => {
    const { answer } = await route(editor, "/palette", {});
    const trim = answer.find((one) => one.slug === "node.ours.trim");
    assertEquals([trim.family, trim.inputs, trim.outputs, Object.keys(trim.values)], ["ours", { movie: "movie" }, { movie: "movie" }, ["start", "length"]]);
    assertEquals(answer.find((one) => one.slug === "node.asset").family, "asset");
    assertEquals(new Set(answer.map((one) => one.family)), new Set(["asset", "text", "ours", "comfy"]));
  });

  await t.step("/faculties answers what a make box can pick, or none with a sentence", async () => {
    assertEquals((await route(editor, "/faculties", {})).answer, {
      faculties: [],
      sentence: "no picture or speech faculty reaches this mode — the recipe's hallucinators name none",
    });
    const picture = { type: "picture", id: "openai/gpt-image-2.6-sunburst", tune: [0.8, 0.4, 0.4], context: 0, channels: {} };
    const dialogue = { type: "dialogue", id: "claude", tune: [1, 1, 1], context: 0, channels: {} };
    mode.cortex = { faculties: new Map([["picture", [picture]], ["dialogue", [dialogue]]]) };
    assertEquals((await route(editor, "/faculties", {})).answer, { faculties: [{ type: "picture", id: picture.id, tune: picture.tune }], sentence: null });
  });

  await t.step("the cut modes' own routes check the cut before they read it", async () => {
    const decisions = await route(cutEditor, "/decisions", { cut: "short" });
    assertEquals(decisions.answer, [{ section: "hold", slug: "reel-short", upto: 1, name: "Hold the dusk", target: "reel.dusk.0", off: false }]);
    assertEquals(await route(cutEditor, "/decisions", { cut: "reel" }), { refused: '[vega] "reel" is a asset, not a cut' });
    assertEquals(await route(cutEditor, "/decisions", { cut: "nobody" }), { refused: '[vega] no literal named "nobody"' });
    assertEquals((await route(cutEditor, "/touches", { cut: "square" })).answer, { assets: ["reel"], recipes: { FRAMED: 1 } });
    assertEquals((await route(cutPlayer, "/chapters", { cut: "wide" })).answer.map((one) => one.name), ["base", "Wide, for the screen"]);
    const playable = await route(cutPlayer, "/playable", { cut: "short", upto: 1 });
    assertEquals([playable.answer.asset, playable.answer.mark, playable.answer.missing.includes("reel-dusk")], ["reel", "never", false]);
    assertEquals(await route(cutPlayer, "/playable", { cut: "reel-short" }), { refused: '[vega] "reel-short" is a decision, not a cut' });
  });

  await t.step("the cut editor's screen calls its mode with the input alone", async () => {
    const buffer = { data: { cut: "short" } };
    const given = [];
    const screen = await shown({
      thread: { id: "t" },
      mode: {
        entity: { id: "m" },
        call: new Proxy({}, {
          get: (target, nature) => (input) => {
            given.push(input);
            return steer.dispatch.execute(cutEditor, { input, entities, domain }, nature);
          },
        }),
      },
      entities: { ...entities, buffer: { findOne: async () => buffer } },
    });
    assertEquals(given, [{ cut: "short" }, { cut: "short", upto: 1 }]);
    assert(screen.includes("☑ 1. reel-short → reel.dusk.0 (hold)") && screen.includes("touches reel"), screen);
  });

  await t.step("a screen tool answers its message, the buffer and the object", async () => {
    const buffer = { id: "b", data: {} };
    const screen = { ...context({}), entities: { ...entities, buffer: { findOne: async () => buffer }, em: { flush: async () => {} } } };
    const tool = (nature, input) => steer.dispatch.execute(tools, { ...screen, mode: { ...mode, entity: { id: "m" } }, input }, nature);
    await assertRejects(() => tool("/descend", { use: "reel.dawn.0" }), "nothing is on the operator's screen");
    const opened = await tool("/open", { slug: "reel" });
    assertEquals([opened.buffer, opened.object], [[buffer], { subject: "reel", trail: [], selected: [] }]);
    assert(opened.message.startsWith("On the operator's screen: reel"));
    const descended = await tool("/descend", { use: "reel.dusk.0" });
    assertEquals([descended.object.subject, buffer.data.trail], ["reel-dusk", ["reel"]]);
    await assertRejects(() => tool("/descend", { use: "reel.pier.0" }), "is no use of \"reel-dusk\"");
    await assertRejects(() => tool("/lens", { cut: "reel" }), "is no cut");
  });

  await t.step("source is not mutated", () => {
    assertEquals(literals, before);
  });
});

const assertRejects = async (run, words) => {
  const error = await run().then(() => null, (thrown) => thrown);
  assert(error && error.message.includes(words), `${error && error.message} wants ${words}`);
};

import { assert, assertEquals, assertRejects } from "@std/assert";
import { encodeBase64 } from "@std/encoding/base64";
import { join } from "@std/path";
import { GENERATORS, OPS } from "../generators/index.js";
import { EXECUTORS } from "../executors/index.js";
import { Refusal } from "../refusal.js";
import { filter, LOOKS } from "../looks.js";
import symbols from "../../../topologies/use/dataset/symbols/ontological.js";
import { provider } from "../../../services/ffmpeg/provider/index.js";

const FREIGHT = new URL("../../../tests/topographies/harbour/freight/", import.meta.url).pathname;
const ffmpeg = provider({ manifest: { slug: "ffmpeg" }, statics: {} });
const folder = await Deno.makeTempDir({ prefix: "vega-generators-suite-" });
const job = (literal, extra = {}) => ({
  literal,
  world: { [literal.slug]: literal },
  stamp: "s",
  takes: {},
  thread: "thread-1",
  providers: { ffmpeg },
  scratch: (name) => join(folder, name),
  progress: () => {},
  signal: new AbortController().signal,
  ...extra,
});

Deno.test("generators, ops and the executors that are not framed", async (t) => {
  const before = structuredClone({ GENERATORS: Object.keys(GENERATORS), OPS: Object.keys(OPS), symbols });

  await t.step("every op has its op.* symbol, and its params fill to the forms the render reads", () => {
    assertEquals(Object.keys(OPS).filter((name) => !symbols.some((symbol) => symbol.slug === name)), []);
    assertEquals(OPS["op.crossfade"].input.fill({}), { kind: "fade", curve: "linear" });
    assertEquals(OPS["op.crossfade"].crossed({ kind: "dissolve" }, 3.5, 0.5), "xfade=transition=dissolve:duration=0.5:offset=3.5");
    assertEquals(OPS["op.grade"].input.fill({ filter: "warm", amount: 0 }), { filter: "warm", amount: 0, saturation: 1, contrast: 1, brightness: 0 });
    assertEquals(filter(OPS["op.grade"].graded(OPS["op.grade"].input.fill({ filter: "warm", amount: 0 }))), filter(LOOKS.none));
    assertEquals(OPS["op.duck"].ducked(OPS["op.duck"].input.fill({})), "sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400");
    assert(OPS["op.mask"].drawn(OPS["op.mask"].input.fill({ shape: "rect", invert: true }), { width: 100, height: 50 }).includes('height="40" fill="black" filter="url(#feather)"'));
    assertEquals([...OPS["op.mask"].joins.errors(["a", "b"])].length > 0, true);
    assertEquals([...GENERATORS.title.input.errors({ text: "x", style: "shout" })].length > 0, true);
  });

  await t.step("PARAMETRIC draws a still title as a PNG with alpha, a moving one as a movie with alpha", async () => {
    const still = await EXECUTORS.PARAMETRIC(job({ slug: "hello", traits: ["PARAMETRIC"], trait: { PARAMETRIC: { generator: "title", params: { text: "Shot once", style: "meme" } } } }));
    const picture = await ffmpeg.probe(still.path);
    assertEquals([still.type, picture.seconds, picture.pictures], ["image/png", 0, true]);
    assertEquals(new TextDecoder().decode((await Deno.readFile(still.path)).slice(12, 16)), "IHDR");
    assertEquals((await Deno.readFile(still.path))[25], 6);
    const moving = await EXECUTORS.PARAMETRIC(job({ slug: "sung", traits: ["PARAMETRIC"], trait: { PARAMETRIC: { generator: "title", params: { text: "one two three", style: "karaoke" } } } }));
    const movie = await ffmpeg.probe(moving.path);
    assertEquals([moving.type, movie.seconds, movie.rate, movie.codecs.picture], ["video/quicktime", 3, 30, "png"]);
    await assertRejects(() => EXECUTORS.PARAMETRIC(job({ slug: "fade", traits: ["PARAMETRIC"], trait: { PARAMETRIC: { generator: "op.crossfade", params: {} } } })));
  });

  await t.step("HALLUCINATED asks the harness for a picture under the job's thread, and refuses a movie", async () => {
    const asked = [];
    const png = await Deno.readFile(`${FREIGHT}gull.png`);
    const mode = { harness: { picture: { render: async (request) => (asked.push(request), { images: [{ type: "image", mime: "image/png", data: encodeBase64(png) }] }) } } };
    const literal = {
      slug: "mara",
      traits: ["HALLUCINATED"],
      trait: { HALLUCINATED: { faculty: "scripted-picture", prompt: "mara", references: [{ asset: "gull", role: "style" }], settings: { aspect: "2:3" }, seed: 7 } },
    };
    const answer = await EXECUTORS.HALLUCINATED(job(literal, { mode, takes: { gull: { path: `${FREIGHT}gull.png`, seconds: 0 } } }));
    assertEquals(asked.map((request) => [request.thread, request.id, request.images[0].role, request.images[0].image.mime, request.settings]), [
      ["thread-1", "scripted-picture", "style", "image/png", { aspect: "2:3", count: 1, seed: 7 }],
    ]);
    assertEquals([answer.type, (await Deno.readFile(answer.path)).length], ["image/png", png.length]);
    const movie = { ...literal, trait: { HALLUCINATED: { ...literal.trait.HALLUCINATED, settings: { seconds: 4 } } } };
    const refusal = await assertRejects(() => EXECUTORS.HALLUCINATED(job(movie, { mode })), Refusal);
    assert(refusal.message.includes("no movie faculty exists"));
    const shot = { ...literal, trait: { HALLUCINATED: { ...literal.trait.HALLUCINATED, references: [{ asset: "pier", role: "subject" }] } } };
    await assertRejects(() => EXECUTORS.HALLUCINATED(job(shot, { mode, takes: { pier: { path: `${FREIGHT}pier.mp4` } } })), Refusal);
    assertEquals(asked.length, 1);
  });

  await t.step("SOURCED answers the id of the File its path and its bytes name", async () => {
    const found = [];
    const entities = { file: { findOneOrFail: async (where) => (found.push(where), { id: "file-1" }) } };
    const literal = { slug: "pier", traits: ["SOURCED"], trait: { SOURCED: { file: "pier.mp4", hash: "d10ff661696e165d" } } };
    assertEquals(await EXECUTORS.SOURCED(job(literal, { entities })), { file: "file-1" });
    assertEquals(found, [{ path: "pier.mp4", hash: { $like: "d10ff661696e165d%" } }]);
  });

  await t.step("source is not mutated", () => {
    assertEquals({ GENERATORS: Object.keys(GENERATORS), OPS: Object.keys(OPS), symbols }, before);
  });

  await ffmpeg.close();
  await Deno.remove(folder, { recursive: true });
});

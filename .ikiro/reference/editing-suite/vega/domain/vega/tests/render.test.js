import { assert, assertEquals } from "@std/assert";
import { join } from "@std/path";
import * as pure from "../fold.js";
import { framed } from "../executors/framed.js";
import { provider } from "../../../services/ffmpeg/provider/index.js";

const FREIGHT = new URL("../../../tests/topographies/harbour/freight/", import.meta.url).pathname;
const kept = Deno.env.get("PICTURES");
const ffmpeg = provider({ manifest: { slug: "ffmpeg" }, statics: {} });
const folder = await Deno.makeTempDir({ prefix: "vega-render-suite-" });
const timings = {};

const made = async (name, graph, seconds, options = ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"]) => {
  const path = join(folder, name);
  await ffmpeg.run({ inputs: [], graph, maps: ["[out]"], output: { path, options }, seconds });
  return path;
};
const taken = async (path) => ({ path, ...(await ffmpeg.probe(path)) });
const frame = async (path, seconds, width, height) => {
  const raw = join(folder, `frame-${crypto.randomUUID()}.raw`);
  await ffmpeg.run({
    inputs: [{ path, options: ["-ss", `${seconds}`] }],
    graph: null,
    maps: ["0:v"],
    output: { path: raw, options: ["-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24"] },
    seconds: 0.1,
  });
  if (kept) {
    await ffmpeg.run({
      inputs: [{ path, options: ["-ss", `${seconds}`] }],
      graph: null,
      maps: ["0:v"],
      output: { path: join(kept, `${path.split("/").pop()}-${seconds}.png`), options: ["-frames:v", "1"] },
      seconds: 0.1,
    });
  }
  const bytes = await Deno.readFile(raw);
  return { at: (x, y) => [...bytes.slice((y * width + x) * 3, (y * width + x) * 3 + 3)], bytes, width, height };
};
const loudness = async (path, from, to) => {
  const raw = join(folder, `sound-${crypto.randomUUID()}.raw`);
  await ffmpeg.run({
    inputs: [{ path, options: ["-ss", `${from}`, "-t", `${to - from}`] }],
    graph: null,
    maps: ["0:a"],
    output: { path: raw, options: ["-f", "s16le", "-ac", "1", "-ar", "8000"] },
    seconds: to - from,
  });
  const samples = new Int16Array((await Deno.readFile(raw)).buffer);
  return Math.sqrt(samples.reduce((sum, sample) => sum + (sample / 32768) ** 2, 0) / samples.length);
};

const SIZE = { rate: 24, width: 320, height: 240 };
const asset = (slug, trait) => ({ slug, ontology: "asset", traits: Object.keys(trait), trait });
const use = (layer, name, ref, track, at, duration, extra = {}) => ({
  slug: `${layer}.${name}`,
  ontology: "use",
  traits: ["PLACED"],
  trait: { PLACED: { layer, name, ref, track, at, span: { start: 0, duration }, active: true, ...extra } },
});
const op = (layer, name, ref, at, duration, joins, extra = {}) => ({
  ...use(layer, name, ref, "fx", at, duration, extra),
  traits: ["PLACED", "JOINED"],
  trait: { ...use(layer, name, ref, "fx", at, duration, extra).trait, JOINED: { joins } },
});
const world = (frame, literals) => Object.fromEntries([asset("film", { FRAMED: frame }), ...literals].map((one) => [one.slug, one]));
const rendered = async (name, literals, takes, frame = SIZE) => {
  const held = world(frame, [
    ...Object.keys(takes).map((slug) => asset(slug, { SOURCED: { file: `${slug}.mp4`, hash: "0000000000000000" } })),
    ...literals,
  ]);
  const before = structuredClone(held);
  const fractions = [];
  const started = performance.now();
  const answer = await framed({
    literal: held.film,
    world: held,
    stamp: name,
    takes,
    providers: { ffmpeg },
    scratch: (file) => join(folder, `${name}-${file}`),
    progress: (fraction) => fractions.push(fraction),
    signal: new AbortController().signal,
  });
  timings[name] = Math.round(performance.now() - started);
  assertEquals(held, before);
  assertEquals(fractions.at(-1), 1);
  return { ...answer, world: held, probed: await ffmpeg.probe(answer.path) };
};
const length = (held) => Math.max(...pure.timed(held, "film").filter((one) => one.live).map((one) => one.at + one.duration));

Deno.test("framed renders through the ffmpeg service", async (t) => {
  const red = await taken(await made("red.mp4", "color=c=red:s=320x240:r=24:d=2[out]", 2));
  const blue = await taken(await made("blue.mp4", "color=c=blue:s=320x240:r=24:d=2[out]", 2));
  const grey = await taken(await made("grey.mp4", "color=c=0x808080:s=320x240:r=24:d=2[out]", 2));
  const turning = await taken(await made("turning.mp4", "color=c=red:s=320x240:r=24:d=1[a];color=c=blue:s=320x240:r=24:d=1[b];[a][b]concat=n=2:v=1:a=0[out]", 2));
  const halves = await taken(await made("halves.mp4", "color=c=red:s=320x240:r=24:d=2[a];color=c=blue:s=160x240:r=24:d=2[b];[a][b]overlay=x=160[out]", 2));
  const tone = (frequency) => `sine=f=${frequency}:d=2:r=48000[out]`;
  const voice = await taken(await made("voice.m4a", tone(1000), 2, ["-c:a", "aac"]));
  const score = await taken(await made("score.m4a", tone(220), 2, ["-c:a", "aac"]));
  const gull = await taken(`${FREIGHT}gull.png`);
  const source = structuredClone({ red, blue, grey, turning, halves, voice, score, gull });

  await t.step("a clip at speed 2 lasts half its span, and the take lasts fold.timed's length", async () => {
    const { probed, world: held } = await rendered("speed", [use("film", "red.0", "red", "V1", 0, 48, { speed: 2 })], { red });
    assertEquals(length(held), 24);
    assertEquals(probed.seconds, 1);
  });

  await t.step("a reversed clip's first frame is its span's last", async () => {
    const plain = await rendered("forward", [use("film", "turning.0", "turning", "V1", 0, 48)], { turning });
    const back = await rendered("reversed", [use("film", "turning.0", "turning", "V1", 0, 48, { reversed: true })], { turning });
    const [forward, backward] = [await frame(plain.path, 0, 320, 240), await frame(back.path, 0, 320, 240)];
    assert(forward.at(160, 120)[0] > 200 && forward.at(160, 120)[2] < 60, `${forward.at(160, 120)}`);
    assert(backward.at(160, 120)[2] > 200 && backward.at(160, 120)[0] < 60, `${backward.at(160, 120)}`);
  });

  await t.step("a crop and a pose put a known colour where they say", async () => {
    const cropped = await rendered("crop", [
      use("film", "halves.0", "halves", "V1", 0, 24, { crop: { x: 0.5, y: 0, width: 0.5, height: 1 } }),
    ], { halves });
    const seen = await frame(cropped.path, 0.5, 320, 240);
    assert(seen.at(160, 120)[2] > 200 && seen.at(160, 120)[0] < 60, `${seen.at(160, 120)}`);
    assert(seen.at(20, 120).every((value) => value < 30), `${seen.at(20, 120)}`);
    const posed = await rendered("pose", [
      use("film", "red.0", "red", "V1", 0, 24, { pose: { x: 0.25, y: 0.5, scale: 0.5, turn: 0, opacity: 1, blend: "normal" } }),
    ], { red });
    const shown = await frame(posed.path, 0.5, 320, 240);
    assert(shown.at(80, 120)[0] > 200, `${shown.at(80, 120)}`);
    assert(shown.at(240, 120).every((value) => value < 30), `${shown.at(240, 120)}`);
    assert(shown.at(80, 20).every((value) => value < 30), `${shown.at(80, 20)}`);
    const turned = await rendered("turn", [
      use("film", "red.0", "red", "V1", 0, 24, { pose: { x: 0.5, y: 0.5, scale: 0.5, turn: 45, opacity: 1, blend: "normal" } }),
    ], { red });
    const corner = await frame(turned.path, 0.5, 320, 240);
    assert(corner.at(160, 120)[0] > 200 && corner.at(95, 65).every((value) => value < 30), `${corner.at(95, 65)}`);
  });

  await t.step("keyed pose numbers and opacity move between frames; a mask keeps its shape; a blend mixes", async () => {
    const pose = { x: 0.25, y: 0.5, scale: 0.3, turn: 0, opacity: 1, blend: "normal" };
    const keys = { "pose.x": [{ at: 0, value: 0.25 }, { at: 47, value: 0.75 }], "pose.opacity": [{ at: 0, value: 0 }, { at: 24, value: 1 }] };
    const moving = await rendered("keyed-pose", [use("film", "red.0", "red", "V1", 0, 48, { pose, keys })], { red });
    const [first, last] = [await frame(moving.path, 0, 320, 240), await frame(moving.path, 47 / 24, 320, 240)];
    assert(first.at(80, 120).every((value) => value < 30), `${first.at(80, 120)}`);
    assert(last.at(240, 120)[0] > 200 && last.at(80, 120).every((value) => value < 30), `${last.at(240, 120)}`);
    const masked = await rendered("mask", [
      asset("oval", { PARAMETRIC: { generator: "op.mask", params: { feather: 0 } } }),
      use("film", "red.0", "red", "V1", 0, 24),
      op("film", "oval.0", "oval", 0, 24, ["red.0"]),
    ], { red });
    const oval = await frame(masked.path, 0.5, 320, 240);
    assert(oval.at(160, 120)[0] > 200 && oval.at(5, 5).every((value) => value < 30), `${oval.at(5, 5)}`);
    const mixed = await rendered("blend", [
      use("film", "red.0", "red", "V1", 0, 24),
      use("film", "grey.0", "grey", "V2", 0, 24, { pose: { ...pose, x: 0.5, scale: 1, blend: "multiply" } }),
    ], { red, grey });
    const multiplied = await frame(mixed.path, 0.5, 320, 240);
    assert(Math.abs(multiplied.at(160, 120)[0] - 128) < 12 && multiplied.at(160, 120)[2] < 20, `${multiplied.at(160, 120)}`);
  });

  await t.step("a look at amount 0 leaves the frame, at 1 moves it, and a keyed amount differs between two frames", async () => {
    const looks = (amount, keys) => [
      asset("warm", { PARAMETRIC: { generator: "op.grade", params: { filter: "warm" } } }),
      use("film", "grey.0", "grey", "V1", 0, 48),
      op("film", "warm.0", "warm", 0, 48, ["grey.0"], { params: { amount }, ...(keys && { keys }) }),
    ];
    const bare = await frame((await rendered("look-bare", [use("film", "grey.0", "grey", "V1", 0, 48)], { grey })).path, 0.5, 320, 240);
    const none = await frame((await rendered("look-0", looks(0), { grey })).path, 0.5, 320, 240);
    const whole = await frame((await rendered("look-1", looks(1), { grey })).path, 0.5, 320, 240);
    assertEquals(none.at(160, 120), bare.at(160, 120));
    assert(whole.at(160, 120)[0] - whole.at(160, 120)[2] > 30, `${whole.at(160, 120)}`);
    const keyed = await rendered("look-keyed", looks(1, { "params.amount": [{ at: 0, value: 0 }, { at: 40, value: 1 }] }), { grey });
    const [early, late] = [await frame(keyed.path, 0, 320, 240), await frame(keyed.path, 1.75, 320, 240)];
    assert(Math.abs(early.at(160, 120)[0] - early.at(160, 120)[2]) < 6, `${early.at(160, 120)}`);
    assert(late.at(160, 120)[0] - late.at(160, 120)[2] > 30, `${late.at(160, 120)}`);
  });

  await t.step("a text is in the picture inside its window and absent outside", async () => {
    const lettered = await rendered("text", [
      asset("hello", { PARAMETRIC: { generator: "title", params: { text: "Shot once", style: "meme" } } }),
      use("film", "blue.0", "blue", "V1", 0, 48),
      use("film", "hello.0", "hello", "T", 12, 24),
    ], { blue });
    const white = (seen) => [...Array(320 * 60).keys()].filter((index) => seen.bytes[index * 3] > 220 && seen.bytes[index * 3 + 2] > 220).length;
    const [before, inside, after] = [
      await frame(lettered.path, 0.25, 320, 240),
      await frame(lettered.path, 1, 320, 240),
      await frame(lettered.path, 1.75, 320, 240),
    ];
    assertEquals([white(before), white(after)], [0, 0]);
    assert(white(inside) > 100, `${white(inside)}`);
    const sung = await rendered("karaoke", [
      asset("sung", { PARAMETRIC: { generator: "title", params: { text: "one two", style: "karaoke" } } }),
      use("film", "blue.0", "blue", "V1", 0, 48),
      use("film", "sung.0", "sung", "T", 0, 48),
    ], { blue });
    const gold = (seen) => [...Array(320 * 240).keys()].filter((index) => seen.bytes[index * 3] > 200 && seen.bytes[index * 3 + 1] > 150 && seen.bytes[index * 3 + 2] < 90).length;
    const [opening, closing] = [await frame(sung.path, 0.2, 320, 240), await frame(sung.path, 1.8, 320, 240)];
    assert(gold(closing) > gold(opening) * 1.5, `${gold(opening)} ${gold(closing)}`);
  });

  await t.step("a sticker's alpha shows the clip under it", async () => {
    const stuck = await rendered("sticker", [
      use("film", "red.0", "red", "V1", 0, 24),
      use("film", "gull.0", "gull", "fx", 0, 24),
    ], { red, gull });
    const seen = await frame(stuck.path, 0.5, 320, 240);
    assert(seen.at(45, 5)[0] > 200 && seen.at(45, 5)[2] < 60, `${seen.at(45, 5)}`);
    assert(seen.bytes.some((value, index) => index % 3 === 2 && value > 150), "the gull shows somewhere");
  });

  await t.step("a crossfade's middle frame holds both clips", async () => {
    const crossed = await rendered("crossfade", [
      asset("fade", { PARAMETRIC: { generator: "op.crossfade", params: {} } }),
      use("film", "red.0", "red", "V1", 0, 36),
      use("film", "blue.0", "blue", "V1", 24, 36),
      op("film", "fade.0", "fade", 24, 12, ["red.0", "blue.0"]),
    ], { red, blue });
    assertEquals(crossed.probed.seconds, 2.5);
    const [start, middle, end] = [
      await frame(crossed.path, 0.5, 320, 240),
      await frame(crossed.path, 1.25, 320, 240),
      await frame(crossed.path, 2, 320, 240),
    ];
    assert(start.at(160, 120)[0] > 200 && end.at(160, 120)[2] > 200);
    assert(middle.at(160, 120)[0] > 70 && middle.at(160, 120)[2] > 70, `${middle.at(160, 120)}`);
  });

  await t.step("a use at volume 0 is silent, two uses mix, a duck lowers the score under the voice", async () => {
    const quiet = await rendered("silent", [use("film", "voice.0", "voice", "A1", 0, 48, { volume: 0 })], { voice });
    assert(quiet.probed.sounds, JSON.stringify(quiet.probed));
    const hush = await loudness(quiet.path, 0.2, 1.8);
    assert(hush < 0.001, `${hush}`);
    const alone = await rendered("alone", [use("film", "score.0", "score", "A2", 0, 48)], { score });
    const both = [use("film", "voice.0", "voice", "A1", 0, 24), use("film", "score.0", "score", "A2", 0, 48)];
    const mixed = await rendered("mixed", both, { voice, score });
    const ducked = await rendered("ducked", [
      ...both,
      asset("duck", { PARAMETRIC: { generator: "op.duck", params: { release: 50 } } }),
      op("film", "duck.0", "duck", 0, 48, ["voice.0", "score.0"]),
    ], { voice, score });
    const [lone, together, pressed] = [await loudness(alone.path, 0.2, 0.8), await loudness(mixed.path, 0.2, 0.8), await loudness(ducked.path, 0.2, 0.8)];
    assert(together > lone * 1.2, `${together} ${lone}`);
    assert(pressed < together * 0.9, `${pressed} ${together}`);
    const [recovered, untouched] = [await loudness(ducked.path, 1.4, 1.9), await loudness(alone.path, 1.4, 1.9)];
    assert(Math.abs(recovered - untouched) < 0.02, `${recovered} ${untouched}`);
    assertEquals(mixed.probed.seconds, 2);
    const rising = await rendered("keyed-volume", [
      use("film", "score.0", "score", "A1", 0, 48, { keys: { volume: [{ at: 0, value: 0 }, { at: 47, value: 1 }] } }),
    ], { score });
    const [low, high] = [await loudness(rising.path, 0.1, 0.4), await loudness(rising.path, 1.5, 1.9)];
    assert(high > low * 3 && Math.abs(high - lone * 0.85) < lone * 0.2, `${low} ${high} ${lone}`);
  });

  await t.step("each codec lands a file the probe names", async () => {
    for (const codec of ["h264", "hevc", "prores"]) {
      const landed = await rendered(`codec-${codec}`, [use("film", "red.0", "red", "V1", 0, 24)], { red }, { ...SIZE, codec });
      assertEquals([landed.probed.codecs.picture, landed.probed.width, landed.probed.height, landed.probed.rate], [codec, 320, 240, 24]);
    }
    const bytes = await Deno.readFile((await rendered("faststart", [use("film", "red.0", "red", "V1", 0, 24)], { red })).path);
    const text = new TextDecoder("latin1").decode(bytes);
    assert(text.indexOf("moov") < text.indexOf("mdat"), "the index is in front");
  });

  await t.step("the reel renders whole under its base and under the cut that holds the dusk", async () => {
    const reel = new URL("../../../tests/topographies/reel/", import.meta.url).pathname;
    const literals = [];
    for (const name of ["assets", "uses", "decisions", "cuts"]) literals.push(...(await import(`${reel}dataset/literals/${name}.js`)).default);
    const held = Object.fromEntries(literals.map((one) => [one.slug, { ...structuredClone(one), ontology: one.symbols[0].slug }]));
    const takes = {};
    for (const one of literals.filter((literal) => literal.traits.includes("SOURCED"))) {
      takes[one.slug] = await taken(`${reel}freight/${one.trait.SOURCED.file}`);
    }
    takes["reel-dusk"] = await taken(`${reel}freight/reel/dusk.mp4`);
    for (const [name, lens] of [["reel-base", {}], ["reel-short", { cut: "short" }]]) {
      const world = pure.fold(held, lens);
      const fractions = [];
      const started = performance.now();
      const answer = await framed({
        literal: world.reel, world, stamp: name, takes, providers: { ffmpeg },
        scratch: (file) => join(folder, `${name}-${file}`), progress: (fraction) => fractions.push(fraction), signal: new AbortController().signal,
      });
      timings[name] = Math.round(performance.now() - started);
      const probed = await ffmpeg.probe(answer.path);
      const end = Math.max(...pure.timed(world, "reel").filter((one) => one.live).map((one) => one.at + one.duration));
      assertEquals([probed.width, probed.height, probed.rate, probed.sounds, probed.seconds.toFixed(1)], [1080, 1920, 30, true, (end / 30).toFixed(1)]);
      assert(fractions.length > 3 && fractions.at(-1) === 1);
      await frame(answer.path, 2, 1080, 1920);
      const pier = pure.timed(world, "reel").find((one) => one.name === "pier.0");
      const late = await frame(answer.path, (pier.at + pier.duration / 2) / 30, 1080, 1920);
      assert(late.bytes.some((value) => value > 200), "the late frame shows the pier");
    }
  });

  await t.step("source is not mutated", () => {
    assertEquals({ red, blue, grey, turning, halves, voice, score, gull }, source);
    console.log(JSON.stringify(timings));
  });

  await ffmpeg.close();
  await Deno.remove(folder, { recursive: true });
});

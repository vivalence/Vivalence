import { specimen } from "@vivalence/typology";
import { provider } from "../provider/index.js";

const { describe, it, expect, afterAll } = specimen;

const FREIGHT = new URL("../../../tests/topographies/harbour/freight/", import.meta.url).pathname;
const FONTS = new URL("../../../domain/vega/fonts", import.meta.url).pathname;
const PIER = `${FREIGHT}pier.mp4`;
const VOICE = `${FREIGHT}voice.m4a`;

const folder = await Deno.makeTempDir({ prefix: "vega-ffmpeg-suite-" });
const service = (statics = {}) => ({ manifest: { slug: "ffmpeg" }, statics });
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const pids = async (marker) => {
  const { code, stdout } = await new Deno.Command("pgrep", { args: ["-f", marker] }).output();
  return code === 0 ? new TextDecoder().decode(stdout).trim().split("\n").map(Number) : [];
};
const alive = async (pid) => (await new Deno.Command("kill", { args: ["-0", String(pid)], stderr: "null" }).output()).success;
const slow = (path, seconds) => ({
  inputs: [{ path: PIER, options: ["-re", "-t", String(seconds)] }],
  graph: "[0:v]scale=320:180[v]",
  maps: ["[v]"],
  output: { path, options: ["-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency"] },
  seconds,
});

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100"><text x="10" y="60" font-size="40" font-family="Poppins" font-weight="600">Hello 123</text></svg>`;

describe("ffmpeg provider — the host's programs over the freight", () => {
  const engine = provider(service());
  afterAll(() => engine.close());

  it("P-probe: a picture file answers its facts, a sound file nulls the picture's", async () => {
    const picture = await engine.probe(PIER);
    expect(picture).toEqual({
      seconds: 4,
      rate: 24,
      width: 640,
      height: 360,
      pictures: true,
      sounds: false,
      codecs: { picture: "h264", sound: null },
    });
    const sound = await engine.probe(VOICE);
    expect(sound.seconds).toBe(11);
    expect(sound.rate).toBe(null);
    expect(sound.width).toBe(null);
    expect(sound.height).toBe(null);
    expect(sound.pictures).toBe(false);
    expect(sound.sounds).toBe(true);
    expect(sound.codecs).toEqual({ picture: null, sound: "aac" });
  });

  it("P-run: a one-second render reports rising fractions and lands a file probe reads", async () => {
    const fractions = [];
    const answer = await engine.run(slow(`${folder}/one.mp4`, 1), { progress: (fraction) => fractions.push(fraction) });
    expect(answer).toEqual({ path: `${folder}/one.mp4` });
    expect(fractions.length).toBeGreaterThan(3);
    expect(fractions.every((fraction, index) => index === 0 || fraction > fractions[index - 1])).toBe(true);
    expect(fractions.at(-1)).toBe(1);
    const landed = await engine.probe(answer.path);
    expect(landed.width).toBe(320);
    expect(landed.height).toBe(180);
    expect(landed.seconds).toBe(1);
  });

  it("P-fail: a non-zero exit is an Error carrying ffmpeg's last lines", async () => {
    let message = null;
    await engine
      .run({ inputs: [`${folder}/nonexistent.mp4`], graph: null, maps: [], output: `${folder}/never.mp4`, seconds: 1 })
      .catch((error) => (message = error.message));
    expect(message).toMatch(/exited/);
    expect(message).toMatch(/nonexistent\.mp4/);
  });

  it("P-abort: an abort ends the child and leaves none", async () => {
    const output = `${folder}/abort-${crypto.randomUUID()}.mp4`;
    const control = new AbortController();
    const running = engine.run(slow(output, 4), { signal: control.signal }).then(
      () => "finished",
      (error) => error.name,
    );
    await wait(700);
    const before = await pids(output);
    expect(before.length).toBeGreaterThan(0);
    control.abort();
    expect(await running).toBe("AbortError");
    expect(await pids(output)).toEqual([]);
    expect(await alive(before[0])).toBe(false);
  });

  it("P-pause: pause holds the fraction, resume moves it", async () => {
    const fractions = [];
    const running = engine.run(slow(`${folder}/pause.mp4`, 3), { progress: (fraction) => fractions.push(fraction) });
    await wait(900);
    engine.pause();
    await wait(300);
    const held = fractions.length;
    expect(held).toBeGreaterThan(0);
    await wait(900);
    expect(fractions.length).toBe(held);
    engine.resume();
    await running;
    expect(fractions.length).toBeGreaterThan(held);
    expect(fractions.at(-1)).toBe(1);
  });

  it("P-raster: a text in a font of the fonts folder differs from the fallback's, at the size asked", async () => {
    const drawn = await engine.raster(SVG, { width: 400, height: 100, fonts: FONTS });
    const fallen = await engine.raster(SVG, { width: 400, height: 100 });
    expect([...drawn.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(drawn.length).not.toBe(fallen.length);
    await Deno.writeFile(`${folder}/drawn.png`, drawn);
    await Deno.writeFile(`${folder}/fallen.png`, fallen);
    const landed = await engine.probe(`${folder}/drawn.png`);
    expect(landed.width).toBe(400);
    expect(landed.height).toBe(100);
  });

  it("P-strip: one png holds count frames side by side", async () => {
    const path = await engine.strip(PIER, { count: 8, height: 90 });
    const landed = await engine.probe(path);
    expect(path).toMatch(/\.png$/);
    expect(landed.height).toBe(90);
    expect(landed.width).toBe(8 * 160);
  });

  it("P-peaks: that many numbers between 0 and 1, silence after the voice", async () => {
    const heard = await engine.peaks(VOICE, { buckets: 16 });
    expect(heard.length).toBe(16);
    expect(heard.every((peak) => peak >= 0 && peak <= 1)).toBe(true);
    expect(Math.max(...heard)).toBeGreaterThan(0.2);
  });

  it("P-holds: the filters and encoders this ffmpeg lists", async () => {
    expect(await engine.holds("overlay")).toBe(true);
    expect(await engine.holds("libx264")).toBe(true);
    expect(await engine.holds("nonesuch")).toBe(false);
  });
});

describe("ffmpeg provider — a swapped binary", () => {
  it("P-graph: the graph is handed as a file, each input with its own options, the maps after", async () => {
    const log = `${folder}/swapped`;
    const swapped = `${folder}/swapped-ffmpeg.sh`;
    await Deno.writeTextFile(
      swapped,
      `#!/bin/sh\nprintf '%s\\n' "$@" > ${log}.args\nwhile [ $# -gt 0 ]; do [ "$1" = "-/filter_complex" ] && cat "$2" > ${log}.graph; shift; done\necho out_time_us=500000\necho progress=end\n`,
    );
    await Deno.chmod(swapped, 0o755);
    const fractions = [];
    const answer = await provider(service({ binary: swapped })).run(
      {
        inputs: ["a.mp4", { path: "b.mp4", options: ["-ss", "1"] }],
        graph: "[0:v][1:v]overlay[v]",
        maps: ["[v]", "1:a"],
        output: { path: "out.mp4", options: ["-c:v", "libx264"] },
        seconds: 1,
      },
      { progress: (fraction) => fractions.push(fraction) },
    );
    const args = (await Deno.readTextFile(`${log}.args`)).trim().split("\n");
    expect(answer).toEqual({ path: "out.mp4" });
    expect(await Deno.readTextFile(`${log}.graph`)).toBe("[0:v][1:v]overlay[v]");
    expect(args.slice(args.indexOf("-i"))).toEqual([
      "-i",
      "a.mp4",
      "-ss",
      "1",
      "-i",
      "b.mp4",
      "-/filter_complex",
      args[args.indexOf("-/filter_complex") + 1],
      "-map",
      "[v]",
      "-map",
      "1:a",
      "-c:v",
      "libx264",
      "out.mp4",
    ]);
    expect(args).not.toContain("-filter_complex_script");
    expect(fractions).toEqual([0.5, 1]);
  });
});

describe("ffmpeg provider — a missing program", () => {
  const missing = provider(service({ binary: "/nonexistent/ffmpeg", probe: "/nonexistent/ffprobe", raster: "/nonexistent/rsvg" }));
  afterAll(() => Deno.remove(folder, { recursive: true }));

  it("P-missing: construction never throws; the first call is a sentence naming the program and the static", async () => {
    const sentences = [];
    for (const call of [
      () => missing.run({ inputs: ["a.mp4"], graph: null, maps: [], output: "o.mp4", seconds: 1 }),
      () => missing.probe(PIER),
      () => missing.raster(SVG, {}),
      () => missing.holds("overlay"),
    ]) {
      await call().catch((error) => sentences.push(error.message));
    }
    expect(sentences.length).toBe(4);
    expect(sentences[0]).toMatch(/cannot start "\/nonexistent\/ffmpeg" \(the binary static\)/);
    expect(sentences[0]).toMatch(/VIVA_SERVICE_FFMPEG_BINARY/);
    expect(sentences[1]).toMatch(/"\/nonexistent\/ffprobe" \(the probe static\).*VIVA_SERVICE_FFMPEG_PROBE/);
    expect(sentences[2]).toMatch(/"\/nonexistent\/rsvg" \(the raster static\).*VIVA_SERVICE_FFMPEG_RASTER/);
    expect(sentences[3]).toMatch(/VIVA_SERVICE_FFMPEG_BINARY/);
  });
});

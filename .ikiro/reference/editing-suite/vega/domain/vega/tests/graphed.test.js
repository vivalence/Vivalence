import { Path, specimen } from "@vivalence/typology";
import { encodeHex } from "@std/hex";
import { join } from "@std/path";
import { provider as ffmpegProvider } from "../../../services/ffmpeg/provider/index.js";
import { provider as comfyProvider } from "../../../services/comfyui/provider/index.js";
import { graphed } from "../executors/graphed.js";
import { Refusal } from "../refusal.js";
import * as graph from "../graph.js";
import * as fold from "../fold.js";
import base from "../../../topologies/node/dataset/symbols/ported.js";
import comfy from "../../../topologies/node/dataset/symbols/comfy.js";
import ours from "../../../topologies/node/dataset/symbols/ours.js";

const { describe, it, expect, afterAll } = specimen;

const FREIGHT = new URL("../../../tests/topographies/harbour/freight/", import.meta.url).pathname;
const PIER = `${FREIGHT}pier.mp4`;
const MARA = `${FREIGHT}mara.png`;
const ported = Object.fromEntries([...base, ...comfy, ...ours].map((symbol) => [symbol.slug, symbol.trait.PORTED]));
const folder = await Deno.makeTempDir({ prefix: "vega-graphed-suite-" });
const hashed = async (path) => encodeHex(await crypto.subtle.digest("SHA-256", await Deno.readFile(path)));

const counted = (engine) => {
  const jobs = [];
  return {
    jobs,
    probe: (path) => engine.probe(path),
    holds: (name) => engine.holds(name),
    run: (job, control) => {
      jobs.push(job);
      return engine.run(job, control);
    },
  };
};

const source = (slug, file) => ({
  slug,
  traits: ["LABELED", "SOURCED"],
  trait: { LABELED: { name: slug }, SOURCED: { file, hash: "0" } },
});
const made = (slug, held) => ({ slug, traits: ["LABELED", "GRAPHED"], trait: { LABELED: { name: slug }, GRAPHED: held } });
const node = (type, values, inputs) => ({ type, at: [0, 0], values, inputs });
const link = (id, port) => ({ node: id, port });

const rendering = async (providers, asset, literals, takes, mountpoint) => {
  const world = Object.fromEntries([...literals, asset].map((literal) => [literal.slug, literal]));
  const scratch = await Deno.makeTempDir({ prefix: "scratch-", dir: folder });
  const fractions = [];
  const details = [];
  const answer = await graphed({
    literal: asset,
    world,
    stamp: "unused",
    takes,
    providers,
    mode: { mountpoint: new Path(mountpoint) },
    ported,
    scratch: (name) => join(scratch, name),
    progress: (fraction, detail) => {
      fractions.push(fraction);
      details.push(detail);
    },
    signal: new AbortController().signal,
  });
  return { answer, fractions, details, stamps: await graph.stamps(asset.trait.GRAPHED, Object.fromEntries(await fold.stamps(world, asset.slug))) };
};

const SOURCES = [source("pier", "pier.mp4"), source("mara", "mara.png")];
const TAKES = {
  pier: { path: PIER, seconds: 4, rate: 24, width: 640, height: 360, sounds: false },
  mara: { path: MARA, seconds: 0, width: 480, height: 720, sounds: false },
};

const chain = (overrides = {}) => ({
  nodes: {
    plate: node("node.asset", { asset: "pier" }, {}),
    look: node("node.ours.look", { filter: "warm", amount: 0.6 }, { movie: link("plate", "take") }),
    speed: node("node.ours.speed", { factor: 2, ...overrides.speed }, { movie: link("look", "movie") }),
    up: node("node.ours.upscale", { scale: 2 }, { movie: link("speed", "movie") }),
  },
  output: link("up", "movie"),
  ...overrides.graph,
});

const scripted = async (script) => {
  const seen = { uploads: [], prompts: [], polls: 0, views: 0 };
  const server = Deno.serve({ port: 0, hostname: "127.0.0.1", onListen: () => {} }, async (request) => {
    const url = new URL(request.url);
    if (url.pathname === "/upload/image") {
      const file = (await request.formData()).get("image");
      seen.uploads.push({ name: file.name, bytes: file.size });
      return Response.json({ name: file.name, subfolder: "", type: "input" });
    }
    if (url.pathname === "/prompt") {
      seen.prompts.push(await request.json());
      return Response.json({ prompt_id: "p1", number: 0, node_errors: {} });
    }
    if (url.pathname === "/history/p1") {
      seen.polls += 1;
      return Response.json(seen.polls < 2 ? {} : { p1: script.history });
    }
    if (url.pathname === "/view") {
      seen.views += 1;
      return new Response(await Deno.readFile(script.bytes), { headers: { "content-type": "video/mp4" } });
    }
    return new Response("not scripted", { status: 404 });
  });
  return { seen, address: `http://127.0.0.1:${server.addr.port}`, close: () => server.shutdown() };
};

const service = (statics) => ({ manifest: { slug: "comfyui" }, statics });

describe("graphed — a graph renders node by node, each kept by its stamp", () => {
  const engine = ffmpegProvider({ manifest: { slug: "ffmpeg" }, statics: {} });
  const providers = counted(engine);
  const mountpoint = join(folder, "render");
  const before = {};
  afterAll(() => engine.close());

  it("G-before: the freight and the graph are hashed before anything runs", async () => {
    for (const path of [PIER, MARA]) before[path] = await hashed(path);
    before.graph = JSON.stringify(chain());
    expect(Object.keys(before).length).toBe(3);
  });

  it("G-render: a plate through a look, a speed and an upscale is one take of the length and size the nodes say", async () => {
    const asset = made("chain", chain());
    const { answer, fractions, details, stamps } = await rendering({ ffmpeg: providers }, asset, SOURCES, TAKES, mountpoint);
    expect(providers.jobs.length).toBe(3);
    expect(answer.type).toBe("video/mp4");
    const facts = await engine.probe(answer.path);
    expect(facts.seconds).toBe(2);
    expect(facts.width).toBe(1280);
    expect(facts.height).toBe(720);
    expect(facts.rate).toBe(24);
    expect(fractions.at(-1)).toBe(1);
    expect(fractions.every((fraction, index) => index === 0 || fraction >= fractions[index - 1])).toBe(true);
    expect(["look", "speed", "up"].every((id) => details.includes(id))).toBe(true);
    const landed = JSON.parse(await Deno.readTextFile(join(mountpoint, "nodes", "chain.json")));
    expect(landed).toEqual(stamps);
    const files = [];
    for await (const entry of Deno.readDir(join(mountpoint, "nodes"))) files.push(entry.name);
    expect(files.toSorted()).toEqual([...["look", "speed", "up"].map((id) => `${stamps[id]}.mp4`), "chain.json"].toSorted());
  });

  it("G-reuse: a second run runs no ffmpeg job and answers the same take", async () => {
    const asset = made("chain", chain());
    const { answer } = await rendering({ ffmpeg: providers }, asset, SOURCES, TAKES, mountpoint);
    expect(providers.jobs.length).toBe(3);
    expect((await engine.probe(answer.path)).width).toBe(1280);
  });

  it("G-stale: one changed value re-runs that node and the ones downstream and no other", async () => {
    const files = async () => {
      const held = {};
      for await (const entry of Deno.readDir(join(mountpoint, "nodes"))) held[entry.name] = true;
      return Object.keys(held);
    };
    const kept = await files();
    const asset = made("chain", chain({ speed: { factor: 1.5 } }));
    const { answer, stamps } = await rendering({ ffmpeg: providers }, asset, SOURCES, TAKES, mountpoint);
    expect(providers.jobs.length).toBe(5);
    const facts = await engine.probe(answer.path);
    expect(facts.seconds).toBeCloseTo(4 / 1.5, 0);
    expect(facts.width).toBe(1280);
    const now = await files();
    expect(now.filter((name) => !kept.includes(name)).toSorted()).toEqual([`${stamps.speed}.mp4`, `${stamps.up}.mp4`].toSorted());
    expect(kept.includes(`${stamps.look}.mp4`)).toBe(true);
    const mapped = JSON.parse(await Deno.readTextFile(join(mountpoint, "nodes", "chain.json")));
    expect(mapped.speed).toBe(stamps.speed);
  });

  it("G-bypass: a bypassed node is routed around and its neighbour's file is reused", async () => {
    const held = chain();
    held.nodes.speed.bypass = true;
    const { answer } = await rendering({ ffmpeg: providers }, made("chain", held), SOURCES, TAKES, mountpoint);
    expect(providers.jobs.length).toBe(6);
    const facts = await engine.probe(answer.path);
    expect(facts.seconds).toBe(4);
    expect(facts.width).toBe(1280);
  });

  it("G-sound: a take with sound keeps it through a speed, and a join conforms the second to the first", async () => {
    const heard = join(folder, "heard.mp4");
    await engine.run({
      inputs: [
        { path: "testsrc2=size=320x240:rate=24:duration=2", options: ["-f", "lavfi"] },
        { path: "sine=frequency=440:duration=2", options: ["-f", "lavfi"] },
      ],
      graph: null,
      maps: ["0:v", "1:a"],
      output: { path: heard, options: ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"] },
      seconds: 2,
    });
    const takes = { ...TAKES, heard: { path: heard, seconds: 2, rate: 24, width: 320, height: 240, sounds: true } };
    const literals = [...SOURCES, source("heard", "heard.mp4")];
    const quick = made("quick", {
      nodes: {
        plate: node("node.asset", { asset: "heard" }, {}),
        speed: node("node.ours.speed", { factor: 2 }, { movie: link("plate", "take") }),
      },
      output: link("speed", "movie"),
    });
    const sped = await rendering({ ffmpeg: providers }, quick, literals, takes, mountpoint);
    const quickened = await engine.probe(sped.answer.path);
    expect(quickened.sounds).toBe(true);
    expect(quickened.seconds).toBeCloseTo(1, 0);
    const joined = made("joined", {
      nodes: {
        first: node("node.asset", { asset: "pier" }, {}),
        second: node("node.asset", { asset: "heard" }, {}),
        join: node("node.ours.join", {}, { first: link("first", "take"), second: link("second", "take") }),
      },
      output: link("join", "movie"),
    });
    const together = await rendering({ ffmpeg: providers }, joined, literals, takes, mountpoint);
    const facts = await engine.probe(together.answer.path);
    expect(facts.width).toBe(640);
    expect(facts.height).toBe(360);
    expect(facts.sounds).toBe(true);
    expect(facts.seconds).toBeCloseTo(6, 0);
  });

  it("G-refuse: a link graph.legal refuses is a Refusal before any job", async () => {
    const jobs = providers.jobs.length;
    const wrong = made("wrong", {
      nodes: {
        plate: node("node.asset", { asset: "pier" }, {}),
        still: node("node.ours.still", { seconds: 2, rate: 24 }, { picture: link("plate", "take") }),
      },
      output: link("still", "movie"),
    });
    const refusal = await rendering({ ffmpeg: providers }, wrong, SOURCES, TAKES, mountpoint).catch((error) => error);
    expect(refusal instanceof Refusal).toBe(true);
    expect(refusal.message).toBe("plate.take gives movie and still.picture takes picture");
    expect(providers.jobs.length).toBe(jobs);
  });

  it("G-still: a picture held as a silent movie", async () => {
    const held = made("held", {
      nodes: {
        plate: node("node.asset", { asset: "mara" }, {}),
        still: node("node.ours.still", { seconds: 2, rate: 24 }, { picture: link("plate", "take") }),
      },
      output: link("still", "movie"),
    });
    const { answer } = await rendering({ ffmpeg: providers }, held, SOURCES, TAKES, mountpoint);
    const facts = await engine.probe(answer.path);
    expect(facts.seconds).toBe(2);
    expect(facts.width).toBe(480);
    expect(facts.sounds).toBe(false);
  });

  it("G-nothing: a ComfyUI node with no service says its sentence, and a service nothing answers says its own", async () => {
    const dusk = made("dusk", {
      nodes: {
        1: node("node.asset", { asset: "mara" }, {}),
        2: node("node.text", { text: "mara at the pier at dusk" }, {}),
        3: node("node.comfy.wan", { steps: 30 }, { subject: link("1", "take"), prompt: link("2", "text") }),
      },
      output: link("3", "take"),
    });
    const missing = await rendering({ ffmpeg: providers }, dusk, SOURCES, TAKES, mountpoint).catch((error) => error);
    expect(missing.message).toBe(
      "[vega] 3 is a ComfyUI node, and this daemon consumes no ComfyUI service — consume @vega/service/comfyui",
    );
    const probe = Deno.listen({ port: 0, hostname: "127.0.0.1" });
    const address = `http://127.0.0.1:${probe.addr.port}`;
    probe.close();
    const silent = await rendering(
      { ffmpeg: providers, comfyui: comfyProvider(service({ address })) },
      dusk,
      SOURCES,
      TAKES,
      mountpoint,
    ).catch((error) => error);
    expect(silent.message.startsWith(`[comfyui] no ComfyUI answers at ${address}`)).toBe(true);
  });

  it("G-comfy: against a scripted ComfyUI the prompt is uploaded, sent, followed and fetched", async () => {
    const server = await scripted({
      bytes: PIER,
      history: {
        status: { status_str: "success", completed: true, messages: [] },
        outputs: { 3: { images: [{ filename: "dusk_00001.mp4", subfolder: "video", type: "output" }], animated: [true] } },
      },
    });
    try {
      const dusk = made("dusk", {
        nodes: {
          1: node("node.asset", { asset: "mara" }, {}),
          2: node("node.text", { text: "mara at the pier at dusk" }, {}),
          3: node("node.comfy.wan", { steps: 30 }, { subject: link("1", "take"), prompt: link("2", "text") }),
        },
        output: link("3", "take"),
      });
      const providers = { ffmpeg: counted(engine), comfyui: comfyProvider(service({ address: server.address, interval: 10 })) };
      const { answer, stamps } = await rendering(providers, dusk, SOURCES, TAKES, mountpoint);
      expect(server.seen.uploads).toEqual([{ name: "mara.png", bytes: (await Deno.stat(MARA)).size }]);
      expect(server.seen.prompts.length).toBe(1);
      expect(server.seen.prompts[0].prompt).toEqual({
        1: { class_type: "LoadImage", inputs: { image: "mara.png" }, _meta: { title: "1" } },
        3: {
          class_type: "WanVideo",
          inputs: { steps: 30, subject: ["1", 0], prompt: "mara at the pier at dusk" },
          _meta: { title: "3", texts: { prompt: "2" } },
        },
      });
      expect(server.seen.polls).toBe(2);
      expect(server.seen.views).toBe(1);
      expect(answer.type).toBe("video/mp4");
      expect(await hashed(answer.path)).toBe(before[PIER]);
      expect((await Deno.stat(join(mountpoint, "nodes", `${stamps["3"]}.mp4`))).isFile).toBe(true);
      expect(providers.ffmpeg.jobs.length).toBe(0);
      await rendering(providers, dusk, SOURCES, TAKES, mountpoint);
      expect(server.seen.prompts.length).toBe(1);
    } finally {
      await server.close();
    }
  });

  it("G-mixed: a movie of ours goes up to ComfyUI as a loader and what comes back goes on through ffmpeg", async () => {
    const server = await scripted({
      bytes: PIER,
      history: {
        status: { status_str: "success", completed: true, messages: [] },
        outputs: { smooth: { images: [{ filename: "smooth_00001.mp4", subfolder: "", type: "output" }], animated: [true] } },
      },
    });
    try {
      const mixed = made("mixed", {
        nodes: {
          plate: node("node.asset", { asset: "pier" }, {}),
          look: node("node.ours.look", { filter: "cold", amount: 1 }, { movie: link("plate", "take") }),
          smooth: node("node.comfy.rife", { factor: 2 }, { movie: link("look", "movie") }),
          speed: node("node.ours.speed", { factor: 2 }, { movie: link("smooth", "movie") }),
        },
        output: link("speed", "movie"),
      });
      const counting = counted(engine);
      const providers = { ffmpeg: counting, comfyui: comfyProvider(service({ address: server.address, interval: 10 })) };
      const { answer } = await rendering(providers, mixed, SOURCES, TAKES, join(folder, "mixed"));
      expect(counting.jobs.length).toBe(2);
      expect(server.seen.uploads.length).toBe(1);
      expect(server.seen.prompts[0].prompt).toEqual({
        smooth: { class_type: "RIFE VFI", inputs: { factor: 2, movie: ["look", 0] }, _meta: { title: "smooth" } },
        look: { class_type: "LoadVideo", inputs: { file: server.seen.uploads[0].name }, _meta: { title: "look" } },
      });
      expect((await engine.probe(answer.path)).seconds).toBe(2);
    } finally {
      await server.close();
    }
  });

  it("G-after: source is not mutated", async () => {
    for (const path of [PIER, MARA]) expect(await hashed(path)).toBe(before[path]);
    expect(JSON.stringify(chain())).toBe(before.graph);
    const held = chain();
    const copy = structuredClone(held);
    await rendering({ ffmpeg: counted(engine) }, made("chain", held), SOURCES, TAKES, mountpoint);
    expect(held).toEqual(copy);
    expect(TAKES.pier.path).toBe(PIER);
  });
});

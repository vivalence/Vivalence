import { assert, assertEquals, assertMatch } from "@std/assert";
import { join } from "@std/path";
import { steer } from "@vivalence/typology";
import { UserEntity } from "@vivalence/runtime";
import { mount } from "../../../../tests/rig.js";
import { provider } from "../../../../services/ffmpeg/provider/index.js";

const RENDER = "asset/render";
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

Deno.test({ name: "asset/render — the worker", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const world = await mount();
  const ffmpeg = provider({ manifest: { slug: "ffmpeg" }, statics: {} });
  world.daemon.providers.ffmpeg = ffmpeg;
  const EXECUTORS = world.daemon.domain.executors.EXECUTORS;
  const kept = { ...EXECUTORS };
  const handed = [];

  const status = async () => (await world.invoke(RENDER, "/status", {})).answer;
  const until = async (test, milliseconds = 20000) => {
    const started = Date.now();
    while (Date.now() - started < milliseconds) {
      const now = await status();
      if (test(now)) return now;
      await wait(50);
    }
    throw new Error(`[suite] waited ${milliseconds} ms: ${JSON.stringify(await status())}`);
  };
  const settled = (now) => !now.jobs.some((job) => ["queued", "running", "paused"].includes(job.state));
  const takeOf = async (asset) => (await world.entities.note.takes()).filter((take) => take.asset === asset).at(-1);
  const generated = (seconds, live) => async (job) => {
    handed.push(job);
    const path = job.scratch("made.mp4");
    await job.providers.ffmpeg.run(
      {
        inputs: [{ path: `testsrc2=size=320x180:rate=24:duration=${seconds}`, options: [...(live ? ["-re"] : []), "-f", "lavfi"] }],
        graph: null,
        maps: [],
        output: { path, options: ["-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-pix_fmt", "yuv420p"] },
        seconds,
      },
      { progress: (fraction) => job.progress(fraction), signal: job.signal },
    );
    return { path, type: "video/mp4" };
  };

  try {
    EXECUTORS.SOURCED = async (job) => {
      handed.push(job);
      const harbour = world.installed.find((mode) => mode.module.manifest.slug === "harbour");
      const file = await job.entities.file.findOneOrFail({ mode: harbour.id, path: job.literal.trait.SOURCED.file });
      return { file: file.id };
    };

    await t.step("a sourced asset is kept after one job, its note naming a File and its facts", async () => {
      const enqueued = await world.invoke(RENDER, "/enqueue", { asset: "pier" });
      assertEquals(enqueued.refused, null);
      assertEquals(enqueued.answer.queued.map((one) => one.asset), ["pier"]);
      const now = await until(settled);
      assertEquals(now.jobs.map((job) => [job.asset, job.state]), [["pier", "kept"]]);
      const take = await takeOf("pier");
      assertEquals(take.stamp, enqueued.answer.queued[0].stamp);
      const file = await world.entities.file.findOneOrFail({ id: take.id }, { filters: false });
      assertEquals(take.file, file.path);
      assertEquals([take.seconds, take.rate, take.width, take.height, take.sounds], [4, 24, 640, 360, false]);
    });

    await t.step("a second and a third enqueue queue nothing", async () => {
      for (const time of [1, 2]) {
        const enqueued = await world.invoke(RENDER, "/enqueue", { asset: "pier" });
        assertEquals(enqueued.answer.queued, [], `try ${time}`);
      }
      assertEquals((await world.invoke(RENDER, "/enqueue", { asset: "nowhere" })).refused, '[vega] no literal named "nowhere"');
    });

    await t.step("a generator's take renders for real, with rising fractions on /progress", async () => {
      EXECUTORS.PARAMETRIC = generated(2, true);
      const enqueued = await world.invoke(RENDER, "/enqueue", { asset: "reel-shot-once" });
      const events = [];
      for await (const event of await world.invoke(RENDER, "/progress", {})) events.push(event);
      const fractions = events.filter((event) => event.state === "running" && event.fraction > 0).map((event) => event.fraction);
      assert(fractions.length >= 3, `fractions ${fractions.join(" ")}`);
      assertEquals(fractions, [...fractions].sort((first, second) => first - second));
      assertEquals(events.at(-1).state, "kept");
      assertEquals(events.at(-1).stamp, enqueued.answer.queued[0].stamp);
      const take = await takeOf("reel-shot-once");
      const file = await world.entities.file.findOneOrFail({ id: take.id }, { filters: false });
      assertMatch(take.file, /^takes\/reel-shot-once-[0-9a-f]{16}\.[0-9a-f]{8}\.mp4$/);
      assertEquals(file.mount, join(world.modes[RENDER].mountpoint.absolute, take.file));
      assertEquals([file.mime, file.mode.id], ["video/mp4", world.modes[RENDER].id]);
      assertEquals([take.seconds, take.rate, take.width, take.height, take.sounds], [2, 24, 320, 180, false]);
    });

    await t.step("pause holds the job, resume moves it, stop empties the queue", async () => {
      EXECUTORS.PARAMETRIC = generated(4, true);
      const first = await world.invoke(RENDER, "/enqueue", { asset: "reel-recast" });
      const second = await world.invoke(RENDER, "/enqueue", { asset: "crossfade" });
      const running = await until((now) => now.jobs.some((job) => job.asset === "reel-recast" && job.fraction > 0.1));
      assertEquals(running.jobs.find((job) => job.asset === "crossfade").state, "queued");
      const paused = (await world.invoke(RENDER, "/pause", {})).answer;
      assertEquals([paused.paused, paused.jobs.find((job) => job.asset === "reel-recast").state], [true, "paused"]);
      await wait(300);
      const held = (await status()).jobs.find((job) => job.asset === "reel-recast").fraction;
      await wait(800);
      assertEquals((await status()).jobs.find((job) => job.asset === "reel-recast").fraction, held);
      await world.invoke(RENDER, "/pause", {});
      const resumed = (await world.invoke(RENDER, "/resume", {})).answer;
      assertEquals(resumed.jobs.find((job) => job.asset === "reel-recast").state, "running");
      await until((now) => now.jobs.find((job) => job.asset === "reel-recast").fraction > held);
      const stopped = (await world.invoke(RENDER, "/stop", {})).answer;
      assertEquals(stopped.jobs.filter((job) => job.state !== "kept"), []);
      assertEquals(world.modes[RENDER].worker.queue.depth, 0);
      await wait(300);
      assertEquals((await status()).jobs.filter((job) => job.state !== "kept"), []);
      assertEquals(await takeOf("reel-recast"), undefined);
      const again = await world.invoke(RENDER, "/enqueue", { asset: "reel-recast" });
      assertEquals(again.answer.queued.map((one) => one.stamp), first.answer.queued.map((one) => one.stamp));
      await world.invoke(RENDER, "/stop", {});
      assertEquals(second.answer.queued.map((one) => one.asset), ["crossfade"]);
    });

    await t.step("a failing job is listed with its sentence, its follower fails, and a new try forgets both", async () => {
      EXECUTORS.HALLUCINATED = async (job) => {
        handed.push(job);
        throw new Error("[vega] no faculty answers tonight");
      };
      await world.invoke(RENDER, "/enqueue", { asset: "dawn" });
      const failed = await until(settled);
      assertEquals(failed.jobs.map((job) => [job.asset, job.state, job.sentence]), [
        ["mara", "failed", "[vega] no faculty answers tonight"],
        ["dawn", "failed", `[vega] "mara" has no take of ${failed.jobs[0].stamp} — "dawn" is made from it`],
      ]);
      EXECUTORS.HALLUCINATED = generated(0.5, false);
      const retried = await world.invoke(RENDER, "/enqueue", { asset: "dawn" });
      assertEquals(retried.answer.queued.map((one) => one.asset), ["mara", "dawn"]);
      assertEquals((await status()).jobs.filter((job) => job.sentence), []);
      const done = await until(settled);
      assertEquals(done.jobs.map((job) => [job.asset, job.state]), [["mara", "kept"], ["dawn", "kept"]]);
      const mara = await takeOf("mara");
      const dawn = handed.at(-1);
      assertEquals(Object.keys(dawn.takes), ["mara"]);
      assertEquals(dawn.takes.mara, {
        path: (await world.entities.file.findOneOrFail({ id: mara.id }, { filters: false })).mount,
        seconds: mara.seconds,
        rate: 24,
        width: 320,
        height: 180,
        sounds: false,
      });
    });

    await t.step("two jobs of two users each land under their own user", async () => {
      EXECUTORS.PARAMETRIC = generated(0.5, false);
      const tide = world.em.create(UserEntity, { slug: "tide" });
      await world.em.flush();
      const byRender = await world.call("/render", { asset: "crossfade" });
      assertEquals(byRender.answer.queued.map((one) => one.asset), ["crossfade"]);
      const byTide = await steer.dispatch.invoke(world.modes[RENDER].aperture, "/enqueue", steer.strategy.direct)({
        user: tide,
        input: { asset: "reel-grade" },
      });
      assertEquals(byTide.answer.queued.map((one) => one.asset), ["reel-grade"]);
      await until(settled);
      for (const [asset, user] of [["crossfade", world.user], ["reel-grade", tide]]) {
        const take = await takeOf(asset);
        const file = await world.entities.file.findOneOrFail({ id: take.id }, { filters: false });
        assertEquals(file.user.id, user.id, asset);
        assertEquals(handed.findLast((job) => job.literal.slug === asset).user, user.id);
      }
    });

    await t.step("/sourced keeps every sourced take the reel reaches at once, with no job, under the caller", async () => {
      const stub = EXECUTORS.SOURCED;
      EXECUTORS.SOURCED = kept.SOURCED;
      try {
        const jobs = (await status()).jobs;
        const plan = await world.entities.literal.plan({ asset: "reel" });
        const literals = await world.entities.literal.world();
        const sources = plan.filter((one) => world.daemon.domain.fold.recipe(literals[one.asset]) === "SOURCED");
        const answered = await world.invoke(RENDER, "/sourced", { asset: "reel" });
        assertEquals(answered.refused, null);
        assertEquals(answered.answer.kept.map((one) => one.asset), sources.map((one) => one.asset));
        assert(sources.length > 0);
        for (const one of answered.answer.kept) {
          const take = await takeOf(one.asset);
          assertEquals([take.stamp, take.id], [one.stamp, one.id]);
          assert(take.seconds >= 0, one.asset);
        }
        const after = await world.entities.literal.plan({ asset: "reel" });
        assertEquals(after.filter((one) => sources.some((source) => source.asset === one.asset)).map((one) => one.mark), sources.map(() => "kept"));
        assertEquals((await status()).jobs, jobs);
        assertEquals((await world.invoke(RENDER, "/sourced", { asset: "reel" })).answer.kept, []);
        assertEquals((await world.invoke(RENDER, "/sourced", { asset: "nobody" })).refused, '[vega] no literal named "nobody"');
      } finally {
        EXECUTORS.SOURCED = stub;
      }
    });

    await t.step("/nodes answers a graph's nodes with a stamp each and their marks", async () => {
      const nodes = await world.invoke(RENDER, "/nodes", { asset: "reel-dusk" });
      assertEquals(nodes.refused, null);
      assertEquals(nodes.answer.map((node) => node.id), Object.keys((await world.entities.literal.named("reel-dusk")).trait.GRAPHED.nodes));
      for (const node of nodes.answer) assertMatch(node.stamp, /^[0-9a-f]{16}$/);
      assertEquals([...new Set(nodes.answer.filter((node) => node.mark).map((node) => node.mark))], ["never"]);
      const folder = join(world.modes[RENDER].mountpoint.absolute, "nodes");
      await Deno.mkdir(folder, { recursive: true });
      const [first, second] = nodes.answer;
      await Deno.writeTextFile(join(folder, "reel-dusk.json"), JSON.stringify({ [first.id]: first.stamp, [second.id]: "0000000000000000" }));
      const marked = (await world.invoke(RENDER, "/nodes", { asset: "reel-dusk" })).answer;
      assertEquals([marked[0].mark, marked[1].mark], ["kept", "stale"]);
      assertEquals((await world.invoke(RENDER, "/nodes", { asset: "pier" })).refused, '[vega] "pier" is no GRAPHED asset — only a graph has nodes');
    });

    await t.step("the package's own executors render a frame end to end, its graph and its sources first", async () => {
      Object.assign(EXECUTORS, kept);
      const enqueued = await world.invoke(RENDER, "/enqueue", { asset: "reel-storm" });
      assertEquals(enqueued.refused, null);
      const now = await until(settled, 120000);
      assertEquals(now.jobs.map((job) => [job.asset, job.state]), enqueued.answer.queued.map((one) => [one.asset, "kept"]));
      assertEquals(enqueued.answer.queued.at(-1).asset, "reel-storm");
      for (const one of enqueued.answer.queued) {
        const take = (await world.entities.note.takes()).find((each) => each.stamp === one.stamp);
        const file = await world.entities.file.findOneOrFail({ id: take.id }, { filters: false });
        assert(take.seconds > 0, `${one.asset}: ${JSON.stringify(take)}`);
        assertEquals((await Deno.stat(file.mount)).size, file.bytes);
      }
    });

    await t.step("a graph whose take stands with no node record, as a seed leaves it, has every node kept", async () => {
      const folder = join(world.modes[RENDER].mountpoint.absolute, "nodes");
      await Deno.remove(join(folder, "reel-dusk.json"));
      const nodes = (await world.invoke(RENDER, "/nodes", { asset: "reel-dusk" })).answer;
      assertEquals(nodes.filter((node) => node.mark).map((node) => node.mark), nodes.map(() => "kept"));
    });
  } finally {
    Object.assign(EXECUTORS, kept);
    await world.stop();
    await ffmpeg.close();
  }
});

import { join } from "@std/path";
import { Path, Queue, v, Vector } from "@vivalence/typology";
import { INPUTS } from "../../../../domain/vega/schematics.js";
import { WAITING } from "../worker.js";
import { landed } from "../rendered.js";

export const aperture = new Vector()
  .open(
    {
      nature: "/enqueue",
      valence:
        'Queue every take an asset\'s plan does not keep, inputs first; with a cut, after its decisions up to upto. A stamp that already waits is skipped; a failed one is tried again. Who asked is the caller, or the input\'s user and thread when the domain\'s /render hands the call on. Answers what it queued. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: v.object({
        ...INPUTS.plan.properties,
        user: v.string().optional().desc("Who asked, by id, when the call is handed on. Example: \"01JF3Q8K2M\""),
        thread: v.string().optional().desc("The asking thread, by id, for a faculty the take calls. Example: \"01JF3Q8K2N\""),
      }),
    },
    async (ctx) => {
      const lens = { cut: ctx.input.cut, upto: ctx.input.upto };
      try {
        const plan = await ctx.entities.literal.plan({ asset: ctx.input.asset, ...lens });
        const queued = ctx.mode.worker.enqueue(plan.filter((one) => one.mark !== "kept"), {
          lens,
          user: Object.hasOwn(ctx.input, "user") ? ctx.input.user : ctx.user.id,
          thread: ctx.input.thread,
        });
        return { refused: null, answer: { queued, waiting: ctx.mode.worker.queue.depth } };
      } catch (error) {
        if (error instanceof ctx.domain.Refusal) return { refused: error.message };
        throw error;
      }
    },
  )
  .open(
    {
      nature: "/sourced",
      valence:
        "Keep at once the take of every SOURCED asset an asset's plan reaches that has none: " +
        "its File is the take, so its TAKEN note is written for the caller, " +
        "with no render and no queue. Answers what it kept. " +
        'The editor calls it when it opens a subject. Example: { asset: "reel" }',
      input: INPUTS.plan,
    },
    async (ctx) => {
      const lens = { cut: ctx.input.cut, upto: ctx.input.upto };
      try {
        const plan = await ctx.entities.literal.plan({ asset: ctx.input.asset, ...lens });
        const world = ctx.domain.fold.fold(await ctx.entities.literal.world(), lens);
        const sourced = plan
          .filter((one) => one.mark !== "kept")
          .filter((one) => ctx.domain.fold.recipe(world[one.asset]) === "SOURCED");
        if (sourced.length && !ctx.providers.ffmpeg) {
          throw new ctx.domain.Refusal(
            "[vega] this daemon consumes no ffmpeg — a sourced take is probed before it is kept",
          );
        }
        const kept = [];
        for (const one of sourced) {
          const job = { asset: one.asset, stamp: one.stamp, user: ctx.user.id };
          const literal = world[one.asset];
          const executor = ctx.domain.executors.EXECUTORS.SOURCED;
          const answer = await executor({ literal, entities: ctx.entities });
          const taken = await landed(ctx, ctx.mode, job, answer);
          const named = await ctx.entities.literal.named(one.asset);
          await ctx.entities.note.take({ literal: named, stamp: one.stamp, ...taken }, ctx.mode);
          kept.push({ asset: one.asset, stamp: one.stamp, id: taken.id });
        }
        return { refused: null, answer: { kept } };
      } catch (error) {
        if (error instanceof ctx.domain.Refusal) return { refused: error.message };
        throw error;
      }
    },
  )
  .open(
    {
      nature: "/status",
      valence: "Whether the worker is paused, and every job it holds in order: queued, running with its fraction, paused, failed with its sentence, or kept. Example: {}",
      input: v.object({}),
    },
    (ctx) => ({ refused: null, answer: ctx.mode.worker.status() }),
  )
  .open(
    {
      nature: "/progress",
      valence: "Each job's state as it changes, first every job as it stands; a job stop removes is said forgotten. Ends when nothing waits. Example: {}",
      input: v.object({}),
      yields: v.object({
        stamp: v.string().desc("The take's stamp").example("9c1e04aa5b02d377"),
        asset: v.string().example("dawn"),
        state: v.enum(["queued", "running", "paused", "failed", "kept", "forgotten"]).example("running"),
        fraction: v.number({ minimum: 0, maximum: 1 }).optional().example(0.4),
        node: v.string().optional().desc("For a graph, the node at work").example("wan"),
        sentence: v.string().optional().desc("Why it failed").example('[vega] "mara" has no take of 0d66ae5b24576261 — "dawn" is made from it'),
        user: v.string().optional().desc("Who asked, by id").example("01JF3Q8K2M"),
      }),
    },
    async function* (ctx) {
      const changes = new Queue();
      const unlisten = ctx.mode.worker.$jobs.subscribe((jobs) => changes.enqueue(jobs));
      try {
        let seen = {};
        for await (const jobs of changes.drain()) {
          for (const [stamp, job] of Object.entries(jobs)) if (seen[stamp] !== job) yield { stamp, ...job };
          for (const [stamp, job] of Object.entries(seen)) {
            if (!Object.hasOwn(jobs, stamp)) yield { stamp, asset: job.asset, state: "forgotten" };
          }
          seen = jobs;
          if (!Object.values(jobs).some((job) => WAITING.includes(job.state))) return;
        }
      } finally {
        unlisten();
      }
    },
  )
  .open(
    {
      nature: "/pause",
      valence: "Hold the job at work where it is, and start no other until /resume. Answers what /status answers. Example: {}",
      input: v.object({}),
    },
    (ctx) => {
      ctx.mode.worker.pause();
      return { refused: null, answer: ctx.mode.worker.status() };
    },
  )
  .open(
    {
      nature: "/resume",
      valence: "Let a paused worker go on. Answers what /status answers. Example: {}",
      input: v.object({}),
    },
    (ctx) => {
      ctx.mode.worker.resume();
      return { refused: null, answer: ctx.mode.worker.status() };
    },
  )
  .open(
    {
      nature: "/stop",
      valence: "Abort the job at work and empty the queue; what was kept stays kept. Answers what /status answers. Example: {}",
      input: v.object({}),
    },
    (ctx) => {
      ctx.mode.worker.stop();
      return { refused: null, answer: ctx.mode.worker.status() };
    },
  )
  .open(
    {
      nature: "/nodes",
      valence:
        'Each node of a GRAPHED asset, as written, with its stamp and its mark: kept (its result stands under that stamp), stale (an older one stands) or never; a bypassed node has no mark. Example: { asset: "dusk" }',
      input: INPUTS.plan,
    },
    async (ctx) => {
      const lens = { cut: ctx.input.cut, upto: ctx.input.upto };
      let plan;
      try {
        plan = await ctx.entities.literal.plan({ asset: ctx.input.asset, ...lens });
      } catch (error) {
        if (error instanceof ctx.domain.Refusal) return { refused: error.message };
        throw error;
      }
      const world = ctx.domain.fold.fold(await ctx.entities.literal.world(), lens);
      if (ctx.domain.fold.recipe(world[ctx.input.asset]) !== "GRAPHED")
        return { refused: `[vega] "${ctx.input.asset}" is no GRAPHED asset — only a graph has nodes` };
      const graphed = world[ctx.input.asset].trait.GRAPHED;
      const feeds = Object.fromEntries(await ctx.domain.fold.stamps(world, ctx.input.asset));
      const folder = join(new Path(ctx.mode.mountpoint).absolute, "nodes");
      const written = await Deno.readTextFile(join(folder, `${ctx.input.asset}.json`)).then(
        JSON.parse,
        (error) => {
          if (error instanceof Deno.errors.NotFound) return {};
          throw error;
        },
      );
      const stamps = await ctx.domain.graph.stamps(graphed, feeds);
      const kept = plan.at(-1).mark === "kept";
      const landed = kept ? { ...written, ...stamps } : written;
      const marks = await ctx.domain.graph.marks(graphed, feeds, landed);
      return { refused: null, answer: ctx.domain.graph.ids(graphed).map((id) => ({ id, stamp: stamps[id], mark: marks[id] })) };
    },
  );

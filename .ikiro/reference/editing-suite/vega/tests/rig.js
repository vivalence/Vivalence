import { wrap } from "@mikro-orm/core";
import { encodeBase64 } from "@std/encoding/base64";
import { dirname, extname, fromFileUrl, join } from "@std/path";
import { Aperture, contexts, Controller, Mode, Path, shape, shard, steer, Twitch, Vector } from "@vivalence/typology";
import { DaemonEntity, gestalten, sets, traits, UserEntity } from "@vivalence/runtime";
import { provider as datamap, descriptors, twitches } from "@vivalence/runtime/scenarios";

import * as domain from "../domain/vega/vega.viva.js";
import * as ffmpeg from "../services/ffmpeg/ffmpeg.viva.js";
import * as comfyui from "../services/comfyui/comfyui.viva.js";

export const DAEMON = "vega";
export const PACKAGE = join(dirname(fromFileUrl(import.meta.url)), "..");
export const TAKES = join(Deno.env.get("TMPDIR") ?? "/tmp", "vega-stage-takes");
export const NOWHERE = "http://127.0.0.1:1";
export const FACULTY = { type: "picture", id: "scripted-picture", tune: [1, 1, 1], context: 0, channels: {} };

export async function modules(folder, depth) {
  const found = [];
  for await (const entry of Deno.readDir(folder)) {
    if (!entry.isDirectory) continue;
    if (depth > 1) found.push(...(await modules(join(folder, entry.name), depth - 1)));
    else {
      const source = join(folder, entry.name, `${entry.name}.viva.js`);
      if (await Deno.stat(source).then(() => true, () => false)) found.push({ source, module: await import(source) });
    }
  }
  return found.sort((first, second) => first.source.localeCompare(second.source));
}

export function kept(executors, folder) {
  const held = {};
  for (const [recipe, executor] of Object.entries(executors)) {
    held[recipe] = async (job) => {
      const noted = join(folder, `${job.stamp}.json`);
      const found = await Deno.readTextFile(noted).then(JSON.parse, () => null);
      if (found !== null) return { path: join(folder, found.name), type: found.type };
      const answer = await executor(job);
      if (!Object.hasOwn(answer, "path")) return answer;
      const name = `${job.stamp}${extname(answer.path)}`;
      const partial = join(folder, `.${crypto.randomUUID()}`);
      await Deno.copyFile(answer.path, partial);
      await Deno.rename(partial, join(folder, name));
      await Deno.writeTextFile(partial, JSON.stringify({ name, type: answer.type, asset: job.literal.slug }));
      await Deno.rename(partial, noted);
      return answer;
    };
  }
  return held;
}

export function sized(settings) {
  if (settings.size) return settings.size.split("x").map(Number);
  if (!settings.aspect) return [512, 512];
  const [across, down] = settings.aspect.split(":").map(Number);
  return [Math.round((768 * across) / down / 2) * 2, 768];
}

export async function mount({ seed = [], takes = TAKES } = {}) {
  const held = await datamap(descriptors);
  const em = held.entities.em;
  const runtime = new Twitch();
  for (const each of twitches) runtime.graft(each);
  runtime.branch("/after").use(shard.datamap.detached(held));
  held.registerSubscriber(runtime);
  const gathered = Object.fromEntries(Object.keys(sets.traits).map((kind) => [kind, gestalten.belt.gather(domain, [], kind)]));
  const entities = { ...held.entities, ...gestalten.belt.strike(gestalten.belt.mint({ slug: DAEMON, kinds: sets.traits, traits: gathered }), em, sets.traits) };

  em.create(DaemonEntity, { slug: DAEMON, mask: { manifest: { type: "daemon", slug: DAEMON } } });
  const user = em.create(UserEntity, { slug: "beef" });
  await em.flush();
  em.setFilterParams("user", { user: user.id });

  const scratch = await Deno.makeTempDir({ prefix: "vega-rig-" });
  const controller = new Controller();
  const providers = {
    ffmpeg: await ffmpeg.provider({ ...ffmpeg, statics: {} }),
    comfyui: await comfyui.provider({ ...comfyui, statics: { address: NOWHERE } }),
  };
  const daemon = {
    slug: DAEMON,
    manifest: { type: "daemon", slug: DAEMON, traits: [] },
    aperture: new Aperture(),
    twitch: new Twitch(),
    entities,
    datamap: held,
    providers,
    statics: {},
    domain: { ...domain, executors: { ...domain.executors, EXECUTORS: { ...domain.executors.EXECUTORS } } },
    modes: {},
    mountpoint: new Path(scratch),
    reference: new Path(`/daemon/${DAEMON}`),
  };
  daemon.twitch.use(shard.context.spread(contexts.daemonDie, daemon)).use(shard.datamap.owned());
  daemon.twitch.branch("/after").use(shard.datamap.detached(held));
  held.registerSubscriber(daemon.twitch);
  daemon.aperture.use(shard.context.spread(contexts.daemonDie, daemon));
  const root = new Vector().use(shard.context.spread(contexts.daemonDie, daemon)).use(shard.context.bind("daemon", daemon)).graft(domain.aperture);
  daemon.aperture.graft(root);
  daemon.call = shape.proxy(root, steer.strategy.direct);
  for (const kind of ["literal", "symbol", "note", "mode"]) {
    daemon.aperture
      .branch(`/entities/${kind}`)
      .graft(shard.datamap.repository(entities[kind]))
      .graft(shard.datamap.reactive(entities[kind], daemon.twitch));
  }
  await domain.resolve?.(daemon);

  const aperture = new Aperture().use(shard.context.bind("user", user));
  aperture.branch(daemon.reference.absolute, daemon.aperture);
  for (const kind of ["buffer", "file"]) {
    aperture
      .branch(`/userspace/entities/${kind}`)
      .graft(shard.datamap.repository(held.entities[kind]))
      .graft(shard.datamap.reactive(held.entities[kind], runtime));
  }
  aperture.branch("/attached/file/:id").do(async (input, ctx) => {
    const file = await held.entities.file.findOneOrFail({ id: ctx.params.id });
    ctx.response.type = file.mime;
    return await Deno.readFile(file.mount);
  });

  const scripted = {
    picture: async (request) => {
      const [width, height] = sized(request.settings);
      const folder = await Deno.makeTempDir({ prefix: "vega-picture-" });
      try {
        await providers.ffmpeg.run({
          inputs: [{ path: `testsrc2=s=${width}x${height}:d=1`, options: ["-f", "lavfi"] }],
          graph: null,
          maps: [],
          output: { path: join(folder, "picture.png"), options: ["-frames:v", "1"] },
          seconds: 1,
        }, {});
        const data = encodeBase64(await Deno.readFile(join(folder, "picture.png")));
        return { images: [{ type: "image", mime: "image/png", data }], id: request.id, provider: "scripted" };
      } finally {
        await Deno.remove(folder, { recursive: true });
      }
    },
  };
  const cortex = { faculties: new Map([[FACULTY.type, [FACULTY]]]) };

  const installed = [];
  for (const { source, module } of [...(await modules(join(PACKAGE, "topologies"), 1)), ...(await modules(join(PACKAGE, "tests/topographies"), 1))]) {
    const mode = new Mode({ module: { ...module, source: new Path(source) }, mask: {} });
    mode.daemon = DAEMON;
    mode.stdout = controller.stdout.branch(`/mode/${module.manifest.type}/${module.manifest.slug}`);
    mode.entity = entities.mode.create({ type: module.manifest.type, slug: module.manifest.slug, name: module.manifest.name, daemon: DAEMON, traits: module.manifest.traits, installed: "", version: module.manifest.version });
    await em.flush();
    mode.id = mode.entity.id;
    const modeDie = { ...shard.context.lift(contexts.daemonDie, daemon), datamap: held, mode };
    if (module.dataset) await traits.mode.DATASET(mode, modeDie);
    if (module.fileset) await traits.mode.FILESET(mode, modeDie);
    installed.push(mode);
  }
  em.clear();

  const bound = {};
  const teardowns = [];
  for (const { source, module } of await modules(join(PACKAGE, "modes"), 2)) {
    const mode = new Mode({ module: { ...module, source: new Path(source) }, mask: {} });
    mode.daemon = DAEMON;
    mode.stdout = controller.stdout.branch(`/mode/${module.manifest.type}/${module.manifest.slug}`);
    mode.reference = new Path(`/mode/${module.manifest.type}/${module.manifest.slug}`);
    const entity = entities.mode.create({ type: module.manifest.type, slug: module.manifest.slug, name: module.manifest.name, daemon: DAEMON, traits: module.manifest.traits, installed: "installed", version: module.manifest.version });
    await em.flush();
    mode.entity = wrap(entity).toPOJO();
    mode.id = mode.entity.id;
    mode.cortex = cortex;
    if (module.manifest.traits.includes("HARNESS")) mode.harness = { picture: { render: (request) => scripted.picture(request) } };
    mode.mountpoint = new Path(join(scratch, module.manifest.type, module.manifest.slug));
    await Deno.mkdir(mode.mountpoint.absolute, { recursive: true });
    mode.aperture = new Aperture().use(shard.context.spread(contexts.daemonDie, daemon)).use(shard.context.bind("mode", mode));
    if (module.aperture) mode.aperture.graft(module.aperture);
    mode.tools = new Vector().use(shard.context.spread(contexts.daemonDie, daemon)).use(shard.context.bind("mode", mode));
    if (module.tools) mode.tools.graft(module.tools);
    mode.attachment = new Vector().use(shard.context.spread(contexts.daemonDie, daemon)).use(shard.context.bind("mode", mode));
    if (module.attachment) mode.attachment.graft(module.attachment);
    mode.call = shape.proxy(mode.aperture);
    (daemon.modes[module.manifest.type] ??= {})[module.manifest.slug] = mode;
    daemon.aperture.branch(mode.reference.absolute, mode.aperture);
    aperture.branch(`/attached${daemon.reference.absolute}${mode.reference.absolute}`, mode.attachment);
    mode.thread = em.create(sets.userspace.thread.entity, { user: user.id, mode: mode.id, phase: "manual", traits: [], trait: {} });
    if (module.manifest.traits.includes("SURFACED")) mode.buffer = em.create(sets.userspace.buffer.entity, { thread: mode.thread, mode: mode.id, data: {} });
    await em.flush();
    bound[`${module.manifest.type}/${module.manifest.slug}`] = mode;
  }
  for (const mode of Object.values(bound)) {
    if (mode.module.boot) teardowns.push(await mode.module.boot({ ...shard.context.lift(contexts.modeDie, daemon), datamap: held, mode }, mode));
  }

  const modeOf = (reference) => {
    if (!Object.hasOwn(bound, reference)) throw new Error(`[rig] no mode ${reference} — one of ${Object.keys(bound).join(" · ")}`);
    return bound[reference];
  };
  const invoke = (reference, nature, input = {}) =>
    steer.dispatch.invoke(modeOf(reference).aperture, nature, steer.strategy.direct)({ user, input });

  const world = {
    em,
    entities,
    user,
    daemon,
    aperture,
    modes: bound,
    installed,
    scratch,
    takes,
    scripted,
    seeded: {},
    call: (nature, input = {}) => steer.dispatch.invoke(root, nature, steer.strategy.direct)({ user, input }),
    invoke,
    armed: (reference, nature, input = {}) => steer.dispatch.invoke(modeOf(reference).tools, nature, steer.strategy.direct)({ user, thread: modeOf(reference).thread, input }),
    rendered: async (asset, lens = {}) => {
      const started = performance.now();
      const enqueued = await invoke("asset/render", "/enqueue", { asset, ...lens });
      if (enqueued.refused) throw new Error(`[rig] ${asset} is not rendered: ${enqueued.refused}`);
      await Array.fromAsync(await invoke("asset/render", "/progress", {}));
      const { answer } = await invoke("asset/render", "/status", {});
      const failed = answer.jobs.filter((job) => job.state === "failed");
      if (failed.length) throw new Error(`[rig] ${asset} failed: ${failed.map((job) => `${job.asset}: ${job.sentence}`).join(" · ")}`);
      return { queued: enqueued.answer.queued, milliseconds: Math.round(performance.now() - started) };
    },
    seed: async (assets) => {
      await Deno.mkdir(takes, { recursive: true });
      Object.assign(daemon.domain.executors.EXECUTORS, kept(domain.executors.EXECUTORS, takes));
      try {
        for (const seeded of assets) {
          const [asset, cut] = seeded.split("@");
          world.seeded[seeded] = await world.rendered(asset, cut === undefined ? {} : { cut });
        }
      } finally {
        Object.assign(daemon.domain.executors.EXECUTORS, domain.executors.EXECUTORS);
      }
    },
    stop: async () => {
      for (const teardown of teardowns) await teardown();
      await providers.ffmpeg.close();
      await held.orm.close();
      await Deno.remove(scratch, { recursive: true });
    },
  };
  if (seed.length) await world.seed(seed).catch(async (error) => {
    await world.stop();
    throw error;
  });
  return world;
}

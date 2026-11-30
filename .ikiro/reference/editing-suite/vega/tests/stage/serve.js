import { basename, dirname, fromFileUrl, resolve, toFileUrl } from "@std/path";
import { shape } from "@vivalence/typology";
import { THEMES, tokens } from "@vivalence/dapper";
import { bench, looked } from "../../../build/checks/bench.js";
import { mount } from "../rig.js";

export const HARNESS = fromFileUrl(new URL("./harness.js", import.meta.url));

export const WIRE = ["/daemon/", "/userspace/", "/attached/"];

export const stage = async ({ mode: reference, data = {}, surface = null, seed = [] }) => {
  const world = await mount({ seed });
  if (!Object.hasOwn(world.modes, reference)) {
    await world.stop();
    throw new Error(`[stage] no mode ${reference} — one of ${Object.keys(world.modes).join(" · ")}`);
  }
  const mode = world.modes[reference];
  const mounted = surface ?? { source: dirname(mode.module.source.absolute), ...mode.module.surfaces[0] };
  await world.entities.buffer.updateOne({ id: mode.buffer.id }, { data });

  world.aperture.use(async (ctx, next) => {
    if (ctx.request.headers.has("x-viva-input")) ctx.input = JSON.parse(decodeURIComponent(ctx.request.headers.get("x-viva-input")));
    await next();
  });
  const wire = shape.http(world.aperture);

  const benched = await bench({
    source: mounted.source,
    mount: mounted.mount,
    slug: mounted.slug,
    harness: HARNESS,
    routes: async (request, url) => {
      if (url.pathname === "/stage/props") {
        world.em.clear();
        const held = await world.entities.buffer.findOneOrFail({ id: mode.buffer.id });
        const thread = await world.entities.thread.findOneOrFail({ id: mode.thread.id });
        const palettes = {};
        for (const theme of Object.keys(THEMES)) palettes[theme] = tokens.kebab(theme, "2");
        return Response.json({
          daemon: world.daemon.slug,
          mode: mode.id,
          modes: Object.values(world.modes).map((one) => ({ id: one.id, type: one.manifest.type, slug: one.manifest.slug, traits: one.manifest.traits })),
          buffer: { id: held.id, data: held.data },
          thread: { id: thread.id, user: world.user.id, phase: thread.phase, traits: thread.traits, trait: thread.trait },
          palettes,
        });
      }
      if (WIRE.some((prefix) => url.pathname.startsWith(prefix))) return await wire(request);
    },
  }).catch(async (error) => {
    await world.stop();
    throw error;
  });

  return {
    origin: benched.origin,
    world,
    mode,
    surface: mounted,
    bytes: benched.built.bytes,
    close: async () => {
      await benched.close();
      await world.stop();
    },
  };
};

export const look = async (staged, { width = 390, height = 844, theme = "northsea", shot = null, script = null }) => {
  const started = performance.now();
  const seen = await looked(staged.origin, {
    width,
    height,
    theme,
    shot,
    script: async (page) => {
      const result = script === null ? null : await script(page, staged.world);
      await page.until("window.stage.flying === 0", 15000);
      return { result, thrown: JSON.parse(await page.evaluate("JSON.stringify(window.stage.thrown)")) };
    },
  });
  return { result: seen.result.result, thrown: seen.result.thrown, faults: seen.faults, logs: seen.logs, milliseconds: Math.round(performance.now() - started) };
};

if (import.meta.main) {
  const [reference, ...rest] = Deno.args;
  if (!reference) {
    console.log("deno run -A --no-check --no-lock --config deno.jsonc serve.js <type/slug> [--surface=<file.svelte>] [--data=<json>] [--size=390x844] [--theme=northsea] [--shot=<png>] [--script=<module>] [--seed=<asset,asset>] [--serve]");
    Deno.exit(2);
  }
  const flags = Object.fromEntries(rest.map((flag) => flag.replace(/^--/, "").split(/=(.*)/s)).map(([name, value = "true"]) => [name, value]));
  const surface = flags.surface ? { source: dirname(resolve(flags.surface)), mount: basename(flags.surface), slug: basename(flags.surface).replace(/\..*$/, "").toLowerCase() } : null;
  const seed = flags.seed ? flags.seed.split(",") : [];
  const staged = await stage({ mode: reference, data: JSON.parse(flags.data ?? "{}"), surface, seed });
  for (const [asset, seeded] of Object.entries(staged.world.seeded)) {
    console.log(`seeded ${asset} · ${seeded.queued.length} queued · ${seeded.milliseconds} ms · takes kept in ${staged.world.takes}`);
  }
  console.log(`${reference} · ${staged.surface.mount} · bundle ${staged.bytes} bytes · ${staged.origin}`);
  if (flags.serve) {
    console.log(`serving ${staged.origin}/?theme=${flags.theme ?? "northsea"} · pid ${Deno.pid} · ctrl-c stops`);
    Deno.addSignalListener("SIGINT", async () => {
      await staged.close();
      Deno.exit(0);
    });
    await new Promise(() => {});
  }
  const [width, height] = (flags.size ?? "390x844").split("x").map(Number);
  const script = flags.script ? (await import(toFileUrl(resolve(flags.script)).href)).default : null;
  const seen = await look(staged, { width, height, theme: flags.theme ?? "northsea", shot: flags.shot ?? null, script });
  for (const fault of seen.faults) console.log(`fault: ${fault}`);
  for (const log of seen.logs) console.log(`${log.kind}: ${log.words}`);
  for (const thrown of seen.thrown) console.log(`thrown: ${thrown.status} ${thrown.route} ${thrown.message}`);
  if (seen.result !== null) console.log(`result: ${JSON.stringify(seen.result)}`);
  console.log(`looked ${width}x${height} ${flags.theme ?? "northsea"} · ${seen.milliseconds} ms · faults ${seen.faults.length} · errors ${seen.logs.length} · thrown ${seen.thrown.length}${flags.shot ? ` · ${flags.shot}` : ""}`);
  await staged.close();
  Deno.exit(seen.faults.length + seen.logs.length + seen.thrown.length === 0 ? 0 : 1);
}

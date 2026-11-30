import { belt, fromm, Mode, Path, shard, Signal, steer, Vector } from "@vivalence/typology";
import { gestalten, Runtime, ThreadEntity, traits } from "@vivalence/runtime";
import { create } from "../../../systems/runtime/tests/scenarios/cortex.js";
import { textTurn } from "../../../systems/runtime/tests/scenarios/fixtures.js";

const seen = [];
const logged = [];
const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: { render: { in: [{ type: "text" }], out: [{ type: "text" }], via: async (request) => (seen.push(request), textTurn("heard")) } },
};

const write = async (ctx, ids) => {
  const held = gestalten.reference.modes(ctx).filter((entry) => ids.includes(entry.mode.id));
  if (held.length === 0) throw new Error(`no live mode holds ${ids}`);
  const references = held.map((entry) => entry.reference);
  resolved.push(...references);
  const loadable = new Vector();
  await steer.dispatch.execute(gestalten.tools.tool, { ...ctx, tools: loadable, input: { references } }, new Signal("/tool/load"));
  await steer.dispatch.execute(gestalten.tools.primer, { ...ctx, input: { references } }, new Signal("/primer/load"));
};

const resolved = [];
const proposed = new Vector()
  .open({ nature: "mode", valence: "the mode of this thread, and the mode of the framed buffer when it is another" }, (ctx) =>
    write(ctx, [ctx.thread.mode.id, ...(ctx.terminal?.buffer?.mode ? [ctx.terminal.buffer.mode.id] : [])]),
  )
  .open({ nature: "mode/thread", valence: "the mode of this thread" }, (ctx) => write(ctx, [ctx.thread.mode.id]))
  .open({ nature: "mode/buffer", valence: "the mode of the framed buffer" }, (ctx) => {
    if (!ctx.terminal?.buffer?.mode) throw new Error("the terminal frames no buffer of a mode");
    return write(ctx, [ctx.terminal.buffer.mode.id]);
  })
  .open(
    { nature: "mode/(.*)", candidates: { "*": "mode" }, valence: "modes this runtime holds, by type and slug. Example: @mode/tactics/harvest" },
    async (ctx) => {
      const typed = fromm.params(ctx.params).path.absolute.slice(1);
      const found = await steer.dispatch.execute(shard.candidates, { ...ctx, input: { typed } }, new Signal("mode"));
      const held = belt.candidate.select(found.candidates, typed);
      if (held.length === 0) throw new Error(`no mode of this runtime matches ${typed}`);
      return write(ctx, held.map((candidate) => candidate.id));
    },
  );

const harness = new Vector().use(async (ctx, next) => {
  ctx.controller.stdout.pipe.tap((record) => logged.push(record));
  await next();
});
const scenario = await create({ faculties: [witness], harness });
try {
  const { daemon, dewey } = scenario;
  dewey.tools = new Vector().open(
    { nature: "/drill", valence: "Deals a drill.", input: { type: "object", properties: { verb: { type: "string" } } } },
    () => ({ message: "dealt" }),
  );
  const runtime = new Runtime({ mask: { manifest: { slug: "runtime" }, reference: new Path("/runtime/runtime") }, daemons: { [daemon.slug]: daemon } });
  dewey.aperture.branch("/harness").use(shard.context.bind("runtime", runtime));
  dewey.stickers.graft(proposed);

  const harvestEntity = scenario.entities.mode.create({ slug: "harvest", type: "tactics", daemon: daemon.slug, traits: ["PRIMER"], installed: "installed" });
  await scenario.em.flush();
  const harvest = new Mode({ module: { manifest: { type: "tactics", slug: "harvest", traits: ["PRIMER"] } } });
  harvest.id = harvestEntity.id;
  harvest.module.primer = new Vector().open({ nature: "archivist", valence: "the harvest persona" }, "ARCHIVIST");
  traits.mode.PRIMER(harvest);
  harvest.tools = new Vector().open({ nature: "/drain", valence: "Writes the dataset.", input: { type: "object", properties: {} } }, () => ({}));
  daemon.modes.tactics = { harvest };

  for (const [text, seat] of [["@mode", "own"], ["@mode", "other"], ["@mode", "absent"], ["@mode/thread", "other"], ["@mode/buffer", "other"], ["@mode/buffer", "absent"], ["@mode/tactics/harvest", "absent"], ["@mode/harv", "absent"], ["@mode/nothing", "absent"]]) {
    seen.length = 0;
    logged.length = 0;
    resolved.length = 0;
    const thread = await scenario.createThread();
    thread.trait.TOOLED = {};
    thread.trait.PRIMED = {};
    await scenario.em.flush();
    let terminal = null;
    if (seat !== "absent") {
      const buffer = await scenario.entities.buffer.create({ mode: seat === "own" ? dewey.id : harvestEntity.id, mime: "text/plain", data: {}, thread: thread.id });
      await scenario.em.flush();
      terminal = await scenario.entities.terminal.create({ user: scenario.fixtures.user.id, thread: thread.id, buffer: buffer.id });
      await scenario.em.flush();
    }
    scenario.em.clear();
    await dewey.harness.dialogue.render({ thread: thread.id, ...(terminal && { terminal: terminal.id }), id: "witness", parts: [{ type: "text", text }] });
    const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
    console.log(`── ${text}   buffer: ${seat}`);
    console.log("resolved ", resolved);
    console.log("TOOLED   ", JSON.stringify(kept.trait.TOOLED));
    console.log("PRIMED   ", JSON.stringify(kept.trait.PRIMED));
    console.log("declared ", (seen[0].tools ?? []).map((tool) => tool.name).filter((name) => !/^(tool|primer|modes)_/.test(name)));
    console.log("system   ", Object.keys(seen[0].system));
    console.log("faults   ", logged.filter((record) => record.track === "log" && "sticker" in record.data).map((record) => record.data.sticker.fault));
  }
} finally {
  await scenario.orm.close();
}

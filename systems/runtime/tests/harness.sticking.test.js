import { join } from "@std/path";
import { belt, Mode, Path, shape, shard, Signal, specimen, steer, v, Vector } from "@vivalence/typology";
import { Runtime, ThreadEntity, traits } from "@vivalence/runtime";
import { create } from "./scenarios/cortex.js";
import { textTurn } from "./scenarios/fixtures.js";
const { PRIMER } = traits.mode;

const seen = [];
const logged = [];
const tapped = new Set();

const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: {
    render: {
      in: [{ type: "text" }],
      out: [{ type: "text" }],
      via: async (request) => {
        seen.push(request);
        return textTurn("heard");
      },
    },
  },
};

const HARVEST = "/daemon/test-daemon/mode/tactics/harvest";

const STUCK = [
  { text: "look at @buffer please", seat: "framed", buffers: 1, primed: {}, faults: 0 },
  { text: "@buffer, and again @buffer.", seat: "framed", buffers: 1, primed: {}, faults: 0 },
  { text: "mail me at finn@buffer", seat: "framed", buffers: 0, primed: {}, faults: 0 },
  { text: "read @primer/tactics/harvest/archivist first", seat: "framed", buffers: 0, primed: { [`${HARVEST}/archivist`]: "eager" }, faults: 0 },
  { text: "@buffer with @primer/tactics/harvest/archivist.", seat: "framed", buffers: 1, primed: { [`${HARVEST}/archivist`]: "eager" }, faults: 0 },
  { text: "read @primer/archivist first", seat: "framed", buffers: 0, primed: { [`${HARVEST}/archivist`]: "eager" }, faults: 0 },
  { text: "read @primer/harvest/arch first", seat: "absent", buffers: 0, primed: { [`${HARVEST}/archivist`]: "eager" }, faults: 0 },
  { text: "read @primer/nothing-here first", seat: "absent", buffers: 0, primed: {}, faults: 1 },
  { text: "ask @finn about it", seat: "framed", buffers: 0, primed: {}, faults: 1 },
  { text: "@finn then @buffer", seat: "framed", buffers: 1, primed: {}, faults: 1 },
  { text: "@buffer", seat: "unframed", buffers: 0, primed: {}, faults: 1 },
  { text: "@buffer", seat: "absent", buffers: 0, primed: {}, faults: 1 },
  { text: "see @buffer/0", seat: "absent", buffers: 1, primed: {}, faults: 0 },
  { text: "see @buffer/-1.", seat: "absent", buffers: 1, primed: {}, faults: 0 },
  { text: "see @buffer/0:1", seat: "absent", buffers: 1, primed: {}, faults: 0 },
  { text: "see @buffer/0,-1", seat: "absent", buffers: 1, primed: {}, faults: 0 },
  { text: "see @buffer/dewey", seat: "absent", buffers: 1, primed: {}, faults: 0 },
  { text: "see @buffer/99", seat: "absent", buffers: 0, primed: {}, faults: 1 },
];

let scenario;

const SEATED = {
  framed: (thread, buffer) => ({ user: scenario.fixtures.user.id, thread: thread.id, buffer: buffer.id }),
  unframed: (thread) => ({ user: scenario.fixtures.user.id, thread: thread.id }),
};

const seated = async (seat) => {
  const thread = await scenario.createThread();
  thread.trait.PRIMED = {};
  const buffer = await scenario.entities.buffer.create({
    mode: scenario.dewey.id,
    mime: "text/javascript",
    data: { text: "const a = 1;" },
    thread: thread.id,
  });
  await scenario.em.flush();
  const terminal =
    seat === "absent" ? null : await scenario.entities.terminal.create(SEATED[seat](thread, buffer));
  await scenario.em.flush();
  scenario.em.clear();
  return { thread, buffer, terminal };
};

const said = (thread, terminal, text) =>
  scenario.dewey.harness.dialogue.render({
    thread: thread.id,
    ...(terminal !== null && { terminal: terminal.id }),
    id: "witness",
    parts: [{ type: "text", text }],
  });

specimen.describe("harness sticking — a typed @sticker writes on the turn or the thread it was typed into", () => {
  specimen.beforeAll(async () => {
    const harness = new Vector().use(async (ctx, next) => {
      if (!tapped.has(ctx.controller.stdout.pipe)) ctx.controller.stdout.pipe.tap((record) => logged.push(record));
      tapped.add(ctx.controller.stdout.pipe);
      await next();
    });
    scenario = await create({ faculties: [witness], harness });
    const { daemon, dewey } = scenario;
    dewey.module.primer = new Vector().open("dewey", "You are Dewey.");
    PRIMER(dewey);
    const harvest = new Mode({ module: { manifest: { type: "tactics", slug: "harvest", traits: ["PRIMER"] } } });
    harvest.module.primer = new Vector().open({ nature: "archivist", valence: "the harvest persona" }, "ARCHIVIST");
    PRIMER(harvest);
    harvest.tools = new Vector().open({ nature: "/drain", valence: "Writes the dataset." }, () => ({}));
    harvest.entity = scenario.entities.mode.create({ slug: "harvest", type: "tactics", daemon: daemon.slug, traits: ["PRIMER"], installed: "installed" });
    await scenario.em.flush();
    harvest.id = harvest.entity.id;
    scenario.harvest = harvest;
    daemon.modes.tactics = { harvest };
    const runtime = new Runtime({ mask: { manifest: { slug: "runtime" }, reference: new Path("/runtime/runtime") }, daemons: { [daemon.slug]: daemon } });
    dewey.aperture.branch("/harness").use(shard.context.bind("runtime", runtime));
  });

  specimen.afterAll(async () => {
    await scenario.orm.close();
  });

  specimen.beforeEach(() => {
    seen.length = 0;
    logged.length = 0;
    scenario.em.clear();
  });

  specimen.afterEach(() => {
    for (const part of seen.flatMap((request) => request.turns).flatMap((turn) => turn.parts))
      specimen.expect([...v.faults(v.primitives.hallucination.Part.Message, part)]).toEqual([]);
  });

  for (const { text, seat, buffers, primed, faults } of STUCK)
    specimen.it(`"${text}", ${seat}: ${buffers} buffer, ${Object.keys(primed).length} primer, ${faults} logged; the request leaves`, async () => {
      const { thread, buffer, terminal } = await seated(seat);
      await said(thread, terminal, text);
      specimen.expect(seen).toHaveLength(1);
      const [typed, ...embedded] = seen[0].turns.at(-1).parts;
      specimen.expect(typed).toEqual({ type: "text", text });
      specimen.expect(embedded).toHaveLength(buffers);
      for (const part of embedded) specimen.expect(part.text).toContain(buffer.id);
      specimen.expect("tactics/harvest/archivist" in seen[0].system).toBe(Object.keys(primed).length === 1);
      specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(faults);
      scenario.em.clear();
      const [stored] = await scenario.entities.turn.history({ thread: thread.id }, { populate: ["buffers"] });
      specimen.expect(stored.parts).toEqual([{ type: "text", text }]);
      specimen.expect(stored.buffers.map((held) => held.id)).toEqual(Array.from({ length: buffers }, () => buffer.id));
      const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
      specimen.expect(kept.trait.PRIMED).toEqual(primed);
    });

  specimen.it("@literal and @symbol add the entity to the turn; each leaves embedded in its envelope", async () => {
    const { thread, terminal } = await seated("absent");
    const literal = await scenario.entities.literal.create({ slug: `casa.${thread.id}`, ontology: "word", mode: scenario.dewey.id, daemon: scenario.daemon.slug });
    const symbol = await scenario.entities.symbol.create({ slug: `noun.${thread.id}`, mode: scenario.dewey.id, daemon: scenario.daemon.slug });
    await scenario.em.flush();
    scenario.em.clear();
    const text = `what is @literal/${literal.slug} as a @symbol/${symbol.slug} or @literal/nothing-here`;
    await said(thread, terminal, text);
    const [typed, ...embedded] = seen[0].turns.at(-1).parts;
    specimen.expect(typed).toEqual({ type: "text", text });
    specimen.expect(embedded).toHaveLength(2);
    specimen.expect(embedded[0].text).toContain(`<literal id="${literal.id}"`);
    specimen.expect(embedded[1].text).toContain(`<symbol id="${symbol.id}"`);
    specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(1);
    scenario.em.clear();
    const [stored] = await scenario.entities.turn.history({ thread: thread.id }, { populate: ["literals", "symbols"] });
    specimen.expect(stored.parts).toEqual([{ type: "text", text }]);
    specimen.expect(stored.literals.map((held) => held.id)).toEqual([literal.id]);
    specimen.expect(stored.symbols.map((held) => held.id)).toEqual([symbol.id]);
  });

  specimen.it("@tool loads a tool into the thread: TOOLED holds it eager and the request declares it", async () => {
    const { thread, terminal } = await seated("absent");
    const { type, slug } = scenario.harvest.manifest;
    const [drain] = scenario.harvest.tools.patterns;
    await said(thread, terminal, `arm @tool/${type}/${slug}/${drain.nature}`);
    specimen.expect(seen[0].tools.map((tool) => belt.hallucinate.signalOf(tool.name).pathname)).toContain(`/${type}/${slug}/${drain.nature}`);
    specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(0);
    const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
    specimen.expect(kept.trait.TOOLED).toEqual({ [`${HARVEST}/${drain.nature}`]: "eager" });
  });

  const MODES = [
    { text: "@mode", framing: "dewey", modes: ["dewey"], lazy: [], faults: 0 },
    { text: "@mode", framing: "harvest", modes: ["dewey", "harvest"], lazy: ["harvest"], faults: 0 },
    { text: "@mode", framing: null, modes: ["dewey"], lazy: [], faults: 0 },
    { text: "@mode/thread", framing: "harvest", modes: ["dewey"], lazy: [], faults: 0 },
    { text: "@mode/buffer", framing: "harvest", modes: ["harvest"], lazy: ["harvest"], faults: 0 },
    { text: "@mode/buffer", framing: null, modes: [], lazy: [], faults: 1 },
    { text: "@mode/tactics/harvest", framing: null, modes: ["harvest"], lazy: ["harvest"], faults: 0 },
    { text: "@mode/harv", framing: null, modes: ["harvest"], lazy: ["harvest"], faults: 0 },
    { text: "@mode/nothing-here", framing: null, modes: [], lazy: [], faults: 1 },
  ];

  for (const { text, framing, modes, lazy, faults } of MODES)
    specimen.it(`"${text}", framing ${framing}: the turn gains ${modes.length} mode part, ${lazy.length} preloaded, ${faults} logged`, async () => {
      const thread = await scenario.createThread();
      thread.trait.PRIMED = {};
      thread.trait.TOOLED = {};
      await scenario.em.flush();
      const buffer = framing && (await scenario.entities.buffer.create({ mode: scenario[framing].id, mime: "text/plain", data: {}, thread: thread.id }));
      await scenario.em.flush();
      const terminal = framing && (await scenario.entities.terminal.create({ user: scenario.fixtures.user.id, thread: thread.id, buffer: buffer.id }));
      await scenario.em.flush();
      scenario.em.clear();
      await said(thread, terminal, text);
      const [typed, ...embedded] = seen[0].turns.at(-1).parts;
      specimen.expect(typed).toEqual({ type: "text", text });
      specimen.expect(embedded).toHaveLength(modes.length);
      for (const [index, name] of modes.entries()) specimen.expect(embedded[index].text).toContain(`<mode id="${scenario[name].id}"`);
      specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(faults);
      scenario.em.clear();
      const [stored] = await scenario.entities.turn.history({ thread: thread.id });
      specimen.expect(stored.parts).toEqual([{ type: "text", text }, ...modes.map((name) => ({ type: "mode", mode: scenario[name].id }))]);
      const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
      const preloaded = Object.fromEntries(lazy.map(() => [HARVEST, "lazy"]));
      specimen.expect(kept.trait.TOOLED).toEqual(preloaded);
      specimen.expect(kept.trait.PRIMED).toEqual(preloaded);
    });

  specimen.it("@mode keeps what is already eager: a preload never lowers a load", async () => {
    const thread = await scenario.createThread();
    thread.trait.PRIMED = {};
    thread.trait.TOOLED = { [HARVEST]: "eager" };
    await scenario.em.flush();
    scenario.em.clear();
    await said(thread, null, "@mode/tactics/harvest");
    const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
    specimen.expect(kept.trait.TOOLED).toEqual({ [HARVEST]: "eager" });
    specimen.expect(kept.trait.PRIMED).toEqual({ [HARVEST]: "lazy" });
  });

  specimen.it("@file links a file to the thread and the turn; it leaves in its envelope, a second time too", async () => {
    const { thread, terminal } = await seated("absent");
    const directory = await Deno.makeTempDir({ prefix: "sticking-" });
    const mount = join(directory, `${thread.id}.md`);
    await Deno.writeTextFile(mount, "# Tides\n");
    const file = await scenario.entities.file.upload({
      mode: scenario.fixtures.dewey,
      path: `notes/${thread.id}.md`,
      mount,
      mime: "text/markdown",
      hash: `${thread.id}.md`,
      bytes: 8,
    });
    await scenario.em.flush();
    scenario.em.clear();
    const text = `read @file/${file.path} and @file/nothing-here`;
    for (const round of [1, 2]) {
      seen.length = 0;
      logged.length = 0;
      await said(thread, terminal, text);
      specimen.expect(seen[0].turns.at(-1).parts).toEqual([
        { type: "text", text },
        { type: "text", text: belt.envelope.enclosed("file", { id: file.id, path: file.path, mime: file.mime }, "# Tides\n"), file: file.id },
      ]);
      specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(1);
      scenario.em.clear();
      const stored = await scenario.entities.turn.history({ thread: thread.id }, { populate: ["files"] });
      const typed = stored.filter((turn) => turn.role === "user").at(-1);
      specimen.expect(typed.parts).toEqual([{ type: "text", text }, { type: "file", file: file.id }]);
      specimen.expect(typed.files.map((held) => held.id)).toEqual([file.id]);
      specimen.expect(await scenario.entities.file.count({ id: file.id, threads: thread.id })).toBe(1);
      scenario.em.clear();
    }
    await Deno.remove(directory, { recursive: true });
  });

  specimen.it("@thread stores this thread as a part, @thread/<range> another; each leaves as its configuration", async () => {
    const { thread: earlier } = await seated("absent");
    const { thread, terminal } = await seated("absent");
    const text = "compare @thread with @thread/1:2 and @thread/nothing-here";
    await said(thread, terminal, text);
    scenario.em.clear();
    const held = {
      thread: await scenario.entities.thread.findOneOrFail({ id: thread.id }),
      earlier: await scenario.entities.thread.findOneOrFail({ id: earlier.id }),
    };
    const enclosed = (entity) => ({
      type: "text",
      text: belt.envelope.enclosed(
        "thread",
        { id: entity.id, name: entity.trait.LABELED.name, phase: entity.phase, buffers: entity.counter },
        entity.trait,
      ),
    });
    const [typed, own, other] = seen[0].turns.at(-1).parts;
    specimen.expect(typed).toEqual({ type: "text", text });
    specimen.expect(own).toEqual(enclosed(held.thread));
    specimen.expect(other).toEqual(enclosed(held.earlier));
    specimen.expect(logged.filter((record) => record.track === "log" && "sticker" in record.data)).toHaveLength(1);
    const [stored] = await scenario.entities.turn.history({ thread: thread.id });
    specimen.expect(stored.parts).toEqual([
      { type: "text", text },
      { type: "thread", thread: thread.id },
      { type: "thread", thread: earlier.id },
    ]);
  });

  specimen.it("a mode's own stickers roll up over the standard set and strip into the metadata", async () => {
    const { dewey } = scenario;
    const stripped = JSON.parse(JSON.stringify(shape.strip(dewey.stickers)));
    specimen.expect(Object.keys(stripped.branches).sort()).toEqual(["buffer", "file", "literal", "mode", "primer", "symbol", "thread", "tool"]);
    specimen.expect(Object.keys(stripped.branches.mode.branches).sort()).toEqual(["(.*)", "buffer", "thread"]);
    specimen.expect(stripped.branches.mode.branches["(.*)"].effect.candidates).toEqual({ "*": "mode" });
    specimen.expect(stripped.branches.buffer.effect.valence).toBe("current buffer");
    specimen.expect(stripped.branches.buffer.branches[":buffer"].effect.candidates).toEqual({ ":buffer": "buffer" });
    specimen.expect(stripped.branches.primer.branches["(.*)"].effect.candidates).toEqual({ "*": "primer" });
  });

  specimen.it("the candidates vector answers a mikro repository and a vector in the Found schematic", async () => {
    const stripped = JSON.parse(JSON.stringify(shape.strip(shard.candidates)));
    specimen.expect(Object.keys(stripped.branches).sort()).toEqual(["buffer", "file", "literal", "mode", "note", "primer", "symbol", "thread", "tool"]);
    const { thread, buffer } = await seated("absent");
    const found = await steer.dispatch.execute(
      shard.candidates,
      { entities: scenario.entities, thread, input: { typed: "" } },
      new Signal("buffer"),
    );
    specimen.expect([...v.faults(v.primitives.signatures.Found, found)]).toEqual([]);
    specimen.expect(found.count).toBe(1);
    specimen.expect(found.candidates[0].id).toBe(buffer.id);
    specimen.expect(found.candidates[0].slug).toBe(String(buffer.index));
    const primers = await steer.dispatch.execute(
      shard.candidates,
      { primer: new Vector().open({ nature: "/tactics/voice", valence: "the voice" }, "VOICE"), input: { typed: "" } },
      new Signal("primer"),
    );
    specimen.expect([...v.faults(v.primitives.signatures.Found, primers)]).toEqual([]);
    specimen.expect(primers.candidates).toEqual([
      { candidate: "signature", type: "primer", reference: "/tactics/voice", valence: "the voice", matched: [] },
    ]);
    const noun = await scenario.entities.symbol.create({
      slug: `noun.${thread.id}`,
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    await scenario.entities.symbol.create({ slug: `verb.${thread.id}`, mode: scenario.dewey.id, daemon: scenario.daemon.slug });
    await scenario.em.flush();
    scenario.em.clear();
    const symbols = await steer.dispatch.execute(
      shard.candidates,
      { entities: scenario.entities, input: { typed: `noun.${thread.id}` } },
      new Signal("symbol"),
    );
    const held = await scenario.entities.symbol.findOneOrFail({ id: noun.id });
    specimen.expect([...v.faults(v.primitives.signatures.Found, symbols)]).toEqual([]);
    specimen.expect(symbols.count).toBe(1);
    specimen.expect(symbols.candidates).toEqual([
      { candidate: "entity", type: "symbol", id: held.id, slug: held.slug, traits: held.traits, trait: held.trait, matched: [] },
    ]);
  });
});

import { belt, fromm, Path, shard, Signal, steer, Vector } from "@vivalence/typology";
import { gestalten, Runtime, ThreadEntity } from "@vivalence/runtime";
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

const proposed = new Vector()
  .open(
    {
      nature: "literal/:literal",
      valence: "literals of this daemon, by slug, several by comma. Example: @literal/casa",
      candidates: { ":literal": "literal" },
    },
    async (ctx) => {
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, input: { typed: ctx.params.literal } },
        new Signal("literal"),
      );
      const held = belt.candidate.select(found.candidates, ctx.params.literal);
      if (held.length === 0) throw new Error(`no literal of this daemon matches ${ctx.params.literal}`);
      ctx.turn.literals.add(await ctx.entities.literal.find({ id: { $in: held.map((candidate) => candidate.id) } }));
    },
  )
  .open(
    {
      nature: "symbol/:symbol",
      valence: "symbols of this daemon, by slug, several by comma. Example: @symbol/noun",
      candidates: { ":symbol": "symbol" },
    },
    async (ctx) => {
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, input: { typed: ctx.params.symbol } },
        new Signal("symbol"),
      );
      const held = belt.candidate.select(found.candidates, ctx.params.symbol);
      if (held.length === 0) throw new Error(`no symbol of this daemon matches ${ctx.params.symbol}`);
      ctx.turn.symbols.add(await ctx.entities.symbol.find({ id: { $in: held.map((candidate) => candidate.id) } }));
    },
  )
  .open(
    {
      nature: "tool/(.*)",
      candidates: { "*": "tool" },
      valence: "tools this thread can load, into it: a reference, a part of one, several by comma. Example: @tool/drill",
    },
    async (ctx) => {
      const typed = fromm.params(ctx.params).path.absolute;
      const loadable = new Vector();
      for (const entry of gestalten.reference.found(ctx, "/")) gestalten.reference.seat(ctx, loadable, entry);
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, tools: loadable, input: { typed } },
        new Signal("tool"),
      );
      const held = belt.candidate.select(found.candidates, typed);
      if (held.length === 0) throw new Error(`no tool this thread can load matches ${typed}`);
      const references = held.map((candidate) => candidate.reference);
      await steer.dispatch.execute(
        gestalten.tools.tool,
        { ...ctx, tools: loadable, input: { references } },
        new Signal("/tool/load"),
      );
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

  const mark = crypto.randomUUID().slice(0, 8);
  await scenario.entities.literal.create({ slug: `casa.${mark}`, ontology: "word", symbol: { word: { lemma: "casa" } }, mode: dewey.id, daemon: daemon.slug });
  await scenario.entities.literal.create({ slug: `casar.${mark}`, ontology: "word", symbol: { word: { lemma: "casar" } }, mode: dewey.id, daemon: daemon.slug });
  await scenario.entities.symbol.create({ slug: `noun.${mark}`, mode: dewey.id, daemon: daemon.slug });
  await scenario.em.flush();

  for (const text of [`what is @literal/casa.${mark}`, `both @literal/casa`, `a @symbol/noun.${mark}`, "arm @tool/drill", "none @literal/zzzz", "bare @literal"]) {
    seen.length = 0;
    logged.length = 0;
    const thread = await scenario.createThread();
    thread.trait.TOOLED = {};
    await scenario.em.flush();
    scenario.em.clear();
    await dewey.harness.dialogue.render({ thread: thread.id, id: "witness", parts: [{ type: "text", text }] });
    scenario.em.clear();
    const [stored] = await scenario.entities.turn.history({ thread: thread.id }, { populate: ["literals", "symbols"] });
    const kept = await scenario.em.fork().findOneOrFail(ThreadEntity, { id: thread.id }, { filters: false });
    console.log(`── ${text}`);
    console.log("stored.parts   ", JSON.stringify(stored.parts));
    console.log("turn.literals  ", stored.literals.map((held) => held.slug));
    console.log("turn.symbols   ", stored.symbols.map((held) => held.slug));
    console.log("thread TOOLED  ", JSON.stringify(kept.trait.TOOLED));
    console.log("tools declared ", (seen[0].tools ?? []).map((tool) => tool.name));
    console.log("faults         ", logged.filter((record) => record.track === "log" && "sticker" in record.data).map((record) => record.data.sticker.fault));
    for (const part of seen[0].turns.at(-1).parts.slice(1)) console.log("embedded       ", part.text.replaceAll("\n", " ⏎ ").slice(0, 200));
  }
} finally {
  await scenario.orm.close();
}

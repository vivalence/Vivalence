import { belt, fromm, shard, Signal, steer, Vector } from "@vivalence/typology";
import { primer } from "./tools/primer.js";
import { tool } from "./tools/tool.js";
import * as reference from "./reference/index.js";

export const stickers = new Vector()
  .open(
    {
      nature: "buffer",
      valence: "current buffer",
    },
    (ctx) => {
      if (!ctx.terminal.buffer) throw new Error("the terminal frames no buffer");
      ctx.turn.buffers.add(ctx.terminal.buffer);
    },
  )
  .open(
    {
      nature: "buffer/:buffer",
      valence: "buffers of this thread: an index, a name, a range, -1 for the last, several by comma. Example: @buffer/0,4",
      candidates: { ":buffer": "buffer" },
    },
    async (ctx) => {
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, input: { typed: ctx.params.buffer } },
        new Signal("buffer"),
      );
      const held = belt.candidate.select(found.candidates, ctx.params.buffer);
      if (held.length === 0) throw new Error(`no buffer of this thread matches ${ctx.params.buffer}`);
      ctx.turn.buffers.add(await ctx.entities.buffer.find({ id: { $in: held.map((candidate) => candidate.id) } }));
    },
  )
  .open(
    {
      nature: "primer/(.*)",
      candidates: { "*": "primer" },
      valence: "primers this thread can load, into it: a reference, a part of one, several by comma. Example: @primer/voice",
    },
    async (ctx) => {
      const typed = fromm.params(ctx.params).path.absolute;
      const loadable = new Vector();
      for (const entry of reference.found(ctx, "/", (held) => held.primer))
        reference.section(ctx, loadable, entry, "eager");
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, primer: loadable, input: { typed } },
        new Signal("primer"),
      );
      const held = belt.candidate.select(found.candidates, typed);
      if (held.length === 0) throw new Error(`no primer this thread can load matches ${typed}`);
      const references = held.map((candidate) => candidate.reference);
      await steer.dispatch.execute(primer, { ...ctx, input: { references } }, new Signal("/primer/load"));
    },
  )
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
      for (const entry of reference.found(ctx, "/")) reference.seat(ctx, loadable, entry);
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, tools: loadable, input: { typed } },
        new Signal("tool"),
      );
      const held = belt.candidate.select(found.candidates, typed);
      if (held.length === 0) throw new Error(`no tool this thread can load matches ${typed}`);
      const references = held.map((candidate) => candidate.reference);
      await steer.dispatch.execute(tool, { ...ctx, tools: loadable, input: { references } }, new Signal("/tool/load"));
    },
  )
  .open(
    {
      nature: "mode",
      valence: "the mode of this thread, and the mode of the framed buffer when it is another",
    },
    async (ctx) => {
      const ids = [ctx.thread.mode.id, ...(ctx.terminal?.buffer?.mode ? [ctx.terminal.buffer.mode.id] : [])];
      const held = reference.modes(ctx).filter((entry) => ids.includes(entry.mode.id));
      if (held.length === 0) throw new Error("no live mode holds the mode of this thread");
      const references = held.map((entry) => entry.reference);
      ctx.turn.parts = [...ctx.turn.parts, ...held.map((entry) => ({ type: "mode", mode: entry.mode.id }))];
      await steer.dispatch.execute(tool, { ...ctx, input: { references } }, new Signal("/tool/preload"));
      await steer.dispatch.execute(primer, { ...ctx, input: { references } }, new Signal("/primer/preload"));
    },
  )
  .open(
    {
      nature: "mode/thread",
      valence: "the mode of this thread",
    },
    async (ctx) => {
      const held = reference.modes(ctx).filter((entry) => entry.mode.id === ctx.thread.mode.id);
      if (held.length === 0) throw new Error("no live mode holds the mode of this thread");
      const references = held.map((entry) => entry.reference);
      ctx.turn.parts = [...ctx.turn.parts, ...held.map((entry) => ({ type: "mode", mode: entry.mode.id }))];
      await steer.dispatch.execute(tool, { ...ctx, input: { references } }, new Signal("/tool/preload"));
      await steer.dispatch.execute(primer, { ...ctx, input: { references } }, new Signal("/primer/preload"));
    },
  )
  .open(
    {
      nature: "mode/buffer",
      valence: "the mode of the framed buffer",
    },
    async (ctx) => {
      if (!ctx.terminal?.buffer?.mode) throw new Error("the terminal frames no buffer of a mode");
      const held = reference.modes(ctx).filter((entry) => entry.mode.id === ctx.terminal.buffer.mode.id);
      if (held.length === 0) throw new Error("no live mode holds the mode of the framed buffer");
      const references = held.map((entry) => entry.reference);
      ctx.turn.parts = [...ctx.turn.parts, ...held.map((entry) => ({ type: "mode", mode: entry.mode.id }))];
      await steer.dispatch.execute(tool, { ...ctx, input: { references } }, new Signal("/tool/preload"));
      await steer.dispatch.execute(primer, { ...ctx, input: { references } }, new Signal("/primer/preload"));
    },
  )
  .open(
    {
      nature: "mode/(.*)",
      candidates: { "*": "mode" },
      valence: "modes this runtime holds, by type and slug, several by comma. Example: @mode/tactics/harvest",
    },
    async (ctx) => {
      const typed = fromm.params(ctx.params).path.absolute.slice(1);
      const found = await steer.dispatch.execute(shard.candidates, { ...ctx, input: { typed } }, new Signal("mode"));
      const ids = belt.candidate.select(found.candidates, typed).map((candidate) => candidate.id);
      const held = reference.modes(ctx).filter((entry) => ids.includes(entry.mode.id));
      if (held.length === 0) throw new Error(`no mode of this runtime matches ${typed}`);
      const references = held.map((entry) => entry.reference);
      ctx.turn.parts = [...ctx.turn.parts, ...held.map((entry) => ({ type: "mode", mode: entry.mode.id }))];
      await steer.dispatch.execute(tool, { ...ctx, input: { references } }, new Signal("/tool/preload"));
      await steer.dispatch.execute(primer, { ...ctx, input: { references } }, new Signal("/primer/preload"));
    },
  )
  .open(
    {
      nature: "thread",
      valence: "this thread, its configuration",
    },
    (ctx) => {
      ctx.turn.parts = [...ctx.turn.parts, { type: "thread", thread: ctx.thread.id }];
    },
  )
  .open(
    {
      nature: "thread/:thread",
      valence: "threads of this user: a position from the latest, a name, -1 for the oldest, several by comma. Example: @thread/1",
      candidates: { ":thread": "thread" },
    },
    async (ctx) => {
      const found = await steer.dispatch.execute(
        shard.candidates,
        { ...ctx, input: { typed: ctx.params.thread } },
        new Signal("thread"),
      );
      const held = belt.candidate.select(found.candidates, ctx.params.thread);
      if (held.length === 0) throw new Error(`no thread of this user matches ${ctx.params.thread}`);
      ctx.turn.parts = [...ctx.turn.parts, ...held.map((candidate) => ({ type: "thread", thread: candidate.id }))];
    },
  )
  .open(
    {
      nature: "file/(.*)",
      candidates: { "*": "file" },
      valence: "files this thread can read, into it: a path, a part of one, several by comma. Example: @file/notes/plan.md",
    },
    async (ctx) => {
      const typed = fromm.params(ctx.params).path.absolute.slice(1);
      const found = await steer.dispatch.execute(shard.candidates, { ...ctx, input: { typed } }, new Signal("file"));
      const held = belt.candidate.select(found.candidates, typed);
      if (held.length === 0) throw new Error(`no file this thread can read matches ${typed}`);
      const files = await ctx.entities.file.find({ id: { $in: held.map((candidate) => candidate.id) } });
      ctx.thread.files.add(files);
      ctx.turn.files.add(files);
      ctx.turn.parts = [...ctx.turn.parts, ...files.map((file) => ({ type: "file", file: file.id }))];
    },
  );

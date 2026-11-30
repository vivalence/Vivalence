import { Vector } from "@vivalence/typology";
import * as shard from "../../shard/index.js";
import * as belt from "../../belt/index.js";

const listed = (ctx) => belt.catalog.listed(ctx.terminal.repl.catalog === null ? [] : ctx.terminal.repl.catalog, ctx.client.app.bridge.draft, ctx.terminal.repl.candidates);

export const repl = new Vector()
  .open(
    { nature: "/repl", rank: "hidden", valence: "the repl opens on the catalog — every repl command and the attached mode's stickers, narrowed as you type; a turn ending in @ stays in the dock and the repl holds only its @ word. Example: /repl", chord: "leader/leader" },
    (ctx) => {
      ctx.terminal.repl.$catalog.set([
        ...shard.keymap.catalog(ctx.terminal.repl.commands),
        ...(belt.harness.mounted(ctx.terminal.thread)
          ? shard.keymap.stickers(ctx.terminal.thread.mode.metadata.harness.stickers)
          : []),
      ]);
      ctx.client.app.bridge.$draft.set(belt.catalog.opened(ctx.client.app.bridge.draft));
      ctx.client.app.bridge.$selected.set(0);
      ctx.client.app.bridge.$focus.set("repl.input");
    },
  )
  .open(
    { nature: "/repl/close", rank: "hidden", valence: "the repl closes — the catalog drops and the line typed into it is dropped too; a turn stays. Example: /repl/close", chord: "esc" },
    (ctx) => {
      if (ctx.terminal.repl.catalog !== null) belt.focus.back(ctx.client.app.bridge);
      ctx.terminal.repl.$catalog.set(null);
      ctx.terminal.repl.$candidates.set(null);
      ctx.client.app.bridge.$draft.set(belt.catalog.closed(ctx.client.app.bridge.draft));
      ctx.client.app.bridge.$selected.set(0);
    },
  )
  .open(
    { nature: "/repl/complete", rank: "hidden", valence: "the selected row fills the draft — its command, a space when it takes an argument; in a chooser, the command and the selected word; a candidate in place of the typed term, and a finished sticker closes the repl. Example: /repl/complete" },
    async (ctx) => {
      const completion = listed(ctx)[ctx.client.app.bridge.selected];
      if (completion === undefined) return "nothing to complete";
      ctx.client.app.bridge.$draft.set(completion);
      ctx.client.app.bridge.$selected.set(0);
      if (belt.catalog.worded(completion) === null) await ctx.terminal.repl.dispatch("/repl/close");
      return completion;
    },
  );

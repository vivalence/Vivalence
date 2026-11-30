import { v, Vector } from "@vivalence/typology";
import { open, status } from "../harness.js";

const written = async (ctx, patch) => {
  const buffer = await open(ctx);
  if (!buffer) throw new Error("[vega] no cut editor is open on this thread — ask the operator to open one");
  buffer.data = { ...buffer.data, ...patch };
  await ctx.entities.em.flush();
  return { message: status(buffer.data), buffer: [buffer], object: patch };
};

export const tools = new Vector()
  .open(
    {
      nature: "/open",
      valence: 'Put a cut on the operator\'s screen, every decision folded. Example: { cut: "harbour-cut" }',
      input: v.object({ cut: v.string().desc('The cut. Example: "harbour-cut"') }),
    },
    async (ctx) => {
      const cut = await ctx.entities.literal.named(ctx.input.cut);
      if (cut.ontology !== "cut") throw new Error(`[vega] "${cut.slug}" is a ${cut.ontology}, not a cut`);
      return written(ctx, { cut: cut.slug, upto: undefined, selected: [] });
    },
  )
  .open(
    {
      nature: "/upto",
      valence: "Move the upto line: the viewer shows the subject with that many decisions folded. Example: { upto: 1 }",
      input: v.object({ upto: v.integer({ minimum: 0 }) }),
    },
    (ctx) => written(ctx, { upto: ctx.input.upto }),
  )
  .open(
    {
      nature: "/select",
      valence: 'Select decisions on the screen, whole. Example: { slugs: ["recast-mara"] }',
      input: v.object({ slugs: v.array(v.string()) }),
    },
    (ctx) => written(ctx, { selected: ctx.input.slugs }),
  );

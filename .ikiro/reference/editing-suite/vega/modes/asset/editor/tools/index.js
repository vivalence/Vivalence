import { v, Vector } from "@vivalence/typology";
import { open, status } from "../harness.js";

const opened = async (ctx) => {
  const buffer = await open(ctx);
  if (!buffer) throw new Error("[vega] no asset editor is open on this thread — ask the operator to open one");
  return buffer;
};

const written = async (ctx, patch) => {
  const buffer = await opened(ctx);
  buffer.data = { ...buffer.data, ...patch };
  await ctx.entities.em.flush();
  return { message: status(buffer.data), buffer: [buffer], object: patch };
};

export const tools = new Vector()
  .open(
    {
      nature: "/open",
      valence: 'Put an asset on the operator\'s screen, from the root. Example: { slug: "reel" }',
      input: v.object({ slug: v.string().desc('The asset. Example: "reel"') }),
    },
    async (ctx) => {
      const asset = await ctx.entities.literal.named(ctx.input.slug);
      if (asset.ontology !== "asset") throw new Error(`[vega] "${asset.slug}" is a ${asset.ontology} — the editor opens an asset`);
      return written(ctx, { subject: asset.slug, trail: [], selected: [] });
    },
  )
  .open(
    {
      nature: "/descend",
      valence: 'Open the asset a use uses, inside the one on screen. Example: { use: "reel.dawn.0" }',
      input: v.object({ use: v.string().desc('A use in the subject\'s interior. Example: "reel.dawn.0"') }),
    },
    async (ctx) => {
      const buffer = await opened(ctx);
      const data = buffer.data;
      if (!data.subject) throw new Error("[vega] nothing is on the operator's screen — open an asset first");
      const use = await ctx.entities.literal.named(ctx.input.use);
      if (!use.traits.includes("PLACED") || use.trait.PLACED.layer !== data.subject) {
        throw new Error(`[vega] "${use.slug}" is no use of "${data.subject}" — descend opens a use of the asset on screen`);
      }
      return written(ctx, { trail: [...(data.trail ?? []), data.subject], subject: use.trait.PLACED.ref, selected: [] });
    },
  )
  .open(
    {
      nature: "/ascend",
      valence: "Go back up the breadcrumb one asset. Example: {}",
      input: v.object({}),
    },
    async (ctx) => {
      const buffer = await opened(ctx);
      const trail = buffer.data.trail ?? [];
      if (!trail.length) throw new Error("[vega] the subject is at the root — nothing to ascend to");
      return written(ctx, { subject: trail.at(-1), trail: trail.slice(0, -1), selected: [] });
    },
  )
  .open(
    {
      nature: "/lens",
      valence: 'Set the lens: the cut whose decisions are folded into what the operator sees, and how many of them; no cut shows the literals as they stand. Example: { cut: "square", upto: 1 }',
      input: v.object({
        cut: v.string().optional().desc('The cut. Example: "square"'),
        upto: v.integer({ minimum: 0 }).optional().desc("How many of its decisions; absent, all. Example: 1"),
      }),
    },
    async (ctx) => {
      if (ctx.input.cut && (await ctx.entities.literal.named(ctx.input.cut)).ontology !== "cut") {
        throw new Error(`[vega] "${ctx.input.cut}" is no cut — a lens is a cut`);
      }
      return written(ctx, { cut: ctx.input.cut, upto: ctx.input.upto });
    },
  )
  .open(
    {
      nature: "/select",
      valence: 'Select literals on the screen, whole. Example: { slugs: ["reel.dawn.0"] }',
      input: v.object({ slugs: v.array(v.string()) }),
    },
    (ctx) => written(ctx, { selected: ctx.input.slugs }),
  );

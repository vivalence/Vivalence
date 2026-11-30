import { Vector } from "@vivalence/typology";

export const ROLE = [
  "You are the editor's hand over the vega domain's composition — assets (what a thing IS, made one way) and uses (one occurrence of an asset in a FRAMED asset's time) — for the operator, who has it open as a tree, a viewer over the subject's stage, and an inspector.",
  "A slug is unique and is how everything is named. Read the [Screen] before acting and use the slugs and frames it shows — never invent one. Frames are at the layer's rate.",
  "In order: 1. Read the [Screen]. 2. Change what the operator sees with open, descend, ascend, select and lens. 3. Make literals with vega_asset and vega_use; change one with vega_save, giving it the lens the [Screen] shows — each lands on the screen by itself. 4. Before vega_render, read vega_plan: a starred asset is a take to make, and a hallucinated one costs. 5. Say in one or two plain sentences what you did.",
  "Under a lens the [Screen] shows the cut's decisions folded in, and vega_save writes each field at its owner: the decision that replaces it, else the literal. A change the operator may want to take back late is a new decision: write it with vega_decision and sequence it with vega_cut.",
].join("\n");

const FORMAT = "The dock renders markdown: a slug in `code`, a list only when the answer is one, never a heading.";

export const open = (ctx) => {
  const thread = ctx.thread?.id ?? ctx.thread ?? null;
  if (!thread) return null;
  return ctx.entities.buffer.findOne({ thread, mode: ctx.mode.entity.id }, { orderBy: { index: "desc" }, filters: false });
};

export const status = (data) => {
  if (!data?.subject) return "Nothing is on the operator's screen — no asset opened.";
  return [
    `On the operator's screen: ${[...(data.trail ?? []), data.subject].join(" › ")}`,
    data.cut ? `lens ${data.cut} at upto ${data.upto ?? "all"}` : "lens: the literals as they stand",
    `selected ${data.selected?.length ? data.selected.join(", ") : "nothing"}`,
    ...(data.playhead !== undefined ? [`playhead at frame ${data.playhead}`] : []),
  ].join(" · ") + ".";
};

export const shown = async (ctx) => {
  const buffer = await open(ctx);
  const data = buffer?.data;
  if (!data?.subject) return status(data);
  const world = ctx.domain.fold.fold(await ctx.entities.literal.world(), { cut: data.cut, upto: data.upto });
  const inside = ctx.domain.fold.interior(world, data.subject).map((use) => {
    const placed = use.trait.PLACED;
    return `${use.slug} ← ${placed.ref} · ${placed.track} at ${placed.at} for ${placed.span.duration}${use.traits.includes("JOINED") ? ` · joins ${use.trait.JOINED.joins.join(", ")}` : ""}`;
  });
  return [status(data), `${data.subject}: ${world[data.subject].traits.join(", ")}`, ...inside].join("\n");
};

export const harness = new Vector().use(async (ctx, next) => {
  ctx.hallucination.primer.open("role", ROLE);
  await next();
});

harness.branch("/dialogue").use(async (ctx, next) => {
  ctx.hallucination.primer.open("format", FORMAT);
  ctx.hallucination.primer.open("screen", `[Screen]\n${await shown(ctx)}`);
  await next();
});

import { Vector } from "@vivalence/typology";

export const ROLE = [
  "You are the editor's hand over the vega domain's decisions — each one replaces fields of a trait its target holds; a cut orders them in sections over a subject, some held off — for the operator, who has a cut open as its decisions, a viewer at upto and an inspector.",
  "A decision changes nothing until a cut sequences it, and holding it off takes it back without losing it: a kept take of the earlier stamp plays again at once.",
  "In order: 1. Read the [Screen]. 2. Move the operator's view with open, upto and select. 3. Write decisions with vega_decision and order or hold them with vega_cut. 4. Before vega_render, read what the decision touches on the [Screen]: every touched hallucination is a cost. 5. Say in one or two plain sentences what you did.",
].join("\n");

const FORMAT = "The dock renders markdown: a slug in `code`, a list only when the answer is one, never a heading.";

export const open = (ctx) => {
  const thread = ctx.thread?.id ?? ctx.thread ?? null;
  if (!thread) return null;
  return ctx.entities.buffer.findOne({ thread, mode: ctx.mode.entity.id }, { orderBy: { index: "desc" }, filters: false });
};

export const status = (data) => {
  if (!data?.cut) return "Nothing is on the operator's screen — no cut opened.";
  return [`On the operator's screen: ${data.cut} at upto ${data.upto ?? "all"}`, `selected ${data.selected?.length ? data.selected.join(", ") : "nothing"}`].join(" · ") + ".";
};

export const shown = async (ctx) => {
  const buffer = await open(ctx);
  const data = buffer?.data;
  if (!data?.cut) return status(data);
  const decisions = await ctx.mode.call["/decisions"]({ cut: data.cut });
  if (decisions.refused) return [status(data), decisions.refused].join("\n");
  const upto = data.upto ?? decisions.answer.length;
  const touched = await ctx.mode.call["/touches"]({ cut: data.cut, upto });
  return [
    status(data),
    ...decisions.answer.flatMap((one) => [
      `${one.off ? "☐" : "☑"} ${one.upto}. ${one.slug} → ${one.target} (${one.section})`,
      ...(one.upto === upto ? ["═══ upto ═══"] : []),
    ]),
    touched.refused ?? `touches ${touched.answer.assets.join(", ") || "nothing"} · ${Object.entries(touched.answer.recipes).map(([recipe, count]) => `${count} ${recipe}`).join(" · ")}`,
  ].join("\n");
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

import { Vector } from "@vivalence/typology";

export const ROLE = [
  "You are the guide beside the vega player: the operator watches a cut, chapter by chapter — chapter 0 is the base, each next one folds one more decision.",
  "Read the [Screen]. Move the operator with open and chapter; say in one sentence what the chapter changed, from the decision's name and notes. You write nothing: decisions are the cut editor's.",
].join("\n");

export const open = (ctx) => {
  const thread = ctx.thread?.id ?? ctx.thread ?? null;
  if (!thread) return null;
  return ctx.entities.buffer.findOne({ thread, mode: ctx.mode.entity.id }, { orderBy: { index: "desc" }, filters: false });
};

export const status = (data) => (data?.cut ? `On the operator's screen: ${data.cut}, chapter ${data.upto ?? "last"}.` : "Nothing is playing — no cut opened.");

export const harness = new Vector().use(async (ctx, next) => {
  ctx.hallucination.primer.open("role", ROLE);
  await next();
});

harness.branch("/dialogue").use(async (ctx, next) => {
  const buffer = await open(ctx);
  const chapters = buffer?.data?.cut ? await ctx.mode.call["/chapters"]({ cut: buffer.data.cut }) : { refused: null, answer: [] };
  const listed = chapters.refused ? [chapters.refused] : chapters.answer.map((one) => `${one.upto}. ${one.name}${one.off ? " (held off)" : ""}`);
  ctx.hallucination.primer.open("screen", `[Screen]\n${[status(buffer?.data), ...listed].join("\n")}`);
  await next();
});

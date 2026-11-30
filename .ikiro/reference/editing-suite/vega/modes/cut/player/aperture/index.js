import { Vector } from "@vivalence/typology";
import { CUT, UPTO } from "../schematics.js";
import { answered, handing } from "../../../asset/editor/aperture/answered.js";

export const aperture = handing(
  new Vector()
    .open(
      {
        nature: "/chapters",
        valence: 'A cut\'s chapters — 0 the base, then one per decision in order, each saying whether it is held off. Example: { cut: "short" }',
        input: CUT,
      },
      answered(CUT, async (ctx) => {
        const cut = await ctx.entities.literal.named(ctx.input.cut);
        if (cut.ontology !== "cut") throw new ctx.domain.Refusal(`[vega] "${cut.slug}" is a ${cut.ontology}, not a cut`);
        const world = await ctx.entities.literal.world();
        return [
          { upto: 0, name: "base" },
          ...ctx.domain.fold.order(world[cut.slug]).map((slug, index) => ({
            upto: index + 1,
            slug,
            name: world[slug].trait.LABELED.name,
            off: cut.trait.SEQUENCED.off.includes(slug),
          })),
        ];
      }),
    )
    .open(
      {
        nature: "/playable",
        valence: 'The subject at upto: its stamp, its mark — kept, stale or never — the file that plays, and every asset under it with no kept take. Example: { cut: "short", upto: 1 }',
        input: UPTO,
      },
      answered(UPTO, async (ctx) => {
        const cut = await ctx.entities.literal.named(ctx.input.cut);
        if (cut.ontology !== "cut") throw new ctx.domain.Refusal(`[vega] "${cut.slug}" is a ${cut.ontology}, not a cut`);
        const plan = await ctx.entities.literal.plan({ ...ctx.input, asset: cut.trait.SEQUENCED.subject });
        return { ...plan.at(-1), missing: plan.filter((one) => one.mark !== "kept").map((one) => one.asset) };
      }),
    ),
  ["/asset", "/use", "/move", "/split", "/retime", "/decision", "/save", "/cut", "/retract", "/tree", "/mark", "/unmark", "/search", "/plan", "/touches", "/render"],
);

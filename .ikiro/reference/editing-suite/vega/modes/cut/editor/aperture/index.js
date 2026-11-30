import { Vector } from "@vivalence/typology";
import { CUT, UPTO } from "../schematics.js";
import { answered, handing } from "../../../asset/editor/aperture/answered.js";

export const aperture = handing(
  new Vector()
    .open(
      {
        nature: "/decisions",
        valence: 'A cut\'s decisions in order — each with its section, its place on the upto line, its target, whether it is held off. Example: { cut: "short" }',
        input: CUT,
      },
      answered(CUT, async (ctx) => {
        const cut = await ctx.entities.literal.named(ctx.input.cut);
        if (cut.ontology !== "cut") throw new ctx.domain.Refusal(`[vega] "${cut.slug}" is a ${cut.ontology}, not a cut`);
        const world = await ctx.entities.literal.world();
        const sequenced = world[cut.slug].trait.SEQUENCED;
        return sequenced.sections
          .flatMap((section) => section.decisions.map((slug) => ({ section: section.name, slug })))
          .map((one, index) => ({
            ...one,
            upto: index + 1,
            name: world[one.slug].trait.LABELED.name,
            target: world[one.slug].trait.DECIDED.target,
            off: sequenced.off.includes(one.slug),
          }));
      }),
    )
    .open(
      {
        nature: "/touches",
        valence: 'What the last decision folded re-renders under the cut\'s subject, and how many takes of each recipe that is. Example: { cut: "short", upto: 1 }',
        input: UPTO,
      },
      answered(UPTO, async (ctx) => {
        const cut = await ctx.entities.literal.named(ctx.input.cut);
        if (cut.ontology !== "cut") throw new ctx.domain.Refusal(`[vega] "${cut.slug}" is a ${cut.ontology}, not a cut`);
        const assets = await ctx.entities.literal.touches({ ...ctx.input, asset: cut.trait.SEQUENCED.subject });
        const world = await ctx.entities.literal.world();
        const recipes = Object.groupBy(assets, (slug) => ctx.domain.fold.recipe(world[slug]));
        return { assets, recipes: Object.fromEntries(Object.entries(recipes).map(([recipe, held]) => [recipe, held.length])) };
      }),
    ),
  ["/asset", "/use", "/move", "/split", "/retime", "/decision", "/save", "/cut", "/retract", "/tree", "/mark", "/unmark", "/search", "/plan", "/render"],
);

import { cortex, Vector } from "@vivalence/typology";
import { ASSET, LENS, MADE, NONE, TAKES } from "../schematics.js";
import { answered, handing } from "./answered.js";

export const aperture = handing(
  new Vector()
    .open(
      {
        nature: "/schematics",
        valence: "The domain's schematics as JSON schema — every ontology's traits, the recipes, every trait's payload. The inspector's form is drawn from these. Example: {}",
        input: NONE,
      },
      answered(NONE, (ctx) => ({
        ONTOLOGIES: ctx.domain.schematics.ONTOLOGIES,
        RECIPES: ctx.domain.schematics.RECIPES,
        TRAITS: ctx.domain.schematics.TRAITS,
      })),
    )
    .open(
      {
        nature: "/vocabulary",
        valence: "The installed symbols by family, the ontology roots left out — what a symbols field takes. Example: {}",
        input: NONE,
      },
      answered(NONE, async (ctx) => {
        const symbols = await ctx.entities.symbol.find({ slug: { $like: "%.%" } }, { fields: ["slug"] });
        return Object.groupBy(symbols.map((symbol) => symbol.slug), (slug) => slug.slice(0, slug.indexOf(".")));
      }),
    )
    .open(
      {
        nature: "/tree",
        valence:
          "The domain's /tree under the lens, each entry with its asset's name, kind symbols, recipe and mark — kept (a take of its stamp), stale (a take of an older stamp) or never; an op's use has no take and its mark is null. " +
          'A FRAMED asset also carries its frame, its length in frames (where its last live picture ends) and how many cuts are over it. Example: { cut: "square", upto: 1 }',
        input: LENS,
      },
      answered(LENS, async (ctx) => {
        const literals = await ctx.entities.literal.world();
        if (ctx.input.cut && (!Object.hasOwn(literals, ctx.input.cut) || literals[ctx.input.cut].ontology !== "cut")) {
          throw new ctx.domain.Refusal(`[vega] "${ctx.input.cut}" is no cut — a lens is a cut`);
        }
        const world = ctx.domain.fold.fold(literals, ctx.input);
        const takes = await ctx.entities.note.takes();
        const tree = ctx.domain.fold.tree(world);
        const kinds = new Map(
          (await ctx.entities.literal.find({}, { populate: ["symbols"] })).map((literal) => [
            literal.slug,
            literal.symbols.getItems().map((symbol) => symbol.slug).filter((slug) => slug.startsWith("kind.")),
          ]),
        );
        const marks = new Map();
        for (const root of tree.filter((entry) => entry.depth === 0)) {
          for (const one of await ctx.domain.fold.plan(world, takes, root.asset)) marks.set(one.asset, one.mark);
        }
        return tree.map((entry) => {
          const asset = world[entry.asset];
          return {
            ...entry,
            name: asset.traits.includes("LABELED") ? asset.trait.LABELED.name : asset.slug,
            kinds: kinds.get(entry.asset),
            recipe: ctx.domain.fold.recipe(asset),
            mark: marks.has(entry.asset) ? marks.get(entry.asset) : null,
            ...(asset.traits.includes("FRAMED") && {
              frame: asset.trait.FRAMED,
              length: Math.max(
                0,
                ...ctx.domain.fold
                  .timed(world, asset.slug)
                  .filter((one) => one.live && ctx.domain.fold.lane(world[one.use].trait.PLACED.track) === "picture")
                  .map((one) => one.at + one.duration),
              ),
              cuts: Object.values(literals).filter((one) => one.ontology === "cut" && one.trait.SEQUENCED.subject === asset.slug).length,
            }),
          };
        });
      }),
    )
    .open(
      {
        nature: "/versions",
        valence:
          "The cuts over an asset, the base left out — each with the frame it decides (the asset's FRAMED with all its decisions folded) and the uses it holds out. " +
          'The version key switches between them. Example: { asset: "reel" }',
        input: ASSET,
      },
      answered(ASSET, async (ctx) => {
        const literals = await ctx.entities.literal.world();
        const slug = ctx.input.asset;
        if (!Object.hasOwn(literals, slug) || literals[slug].ontology !== "asset") {
          throw new ctx.domain.Refusal(`[vega] "${slug}" is no asset — a version is a cut over an asset`);
        }
        return Object.values(literals)
          .filter((one) => one.ontology === "cut" && one.trait.SEQUENCED.subject === slug)
          .toSorted((one, other) => (one.slug < other.slug ? -1 : 1))
          .map((cut) => {
            const folded = ctx.domain.fold.fold(literals, { cut: cut.slug });
            return {
              slug: cut.slug,
              name: cut.trait.LABELED.name,
              frame: folded[slug].traits.includes("FRAMED") ? folded[slug].trait.FRAMED : null,
              holds: ctx.domain.fold
                .uses(folded, slug)
                .filter((use) => !use.trait.PLACED.active && literals[use.slug].trait.PLACED.active)
                .map((use) => use.slug),
            };
          });
      }),
    )
    .open(
      {
        nature: "/takes",
        valence:
          "An asset's takes, newest last: each TAKEN note with its facts — stamp, file, the File's id, seconds, rate, width, height, whether it sounds — and kept, whether its stamp is the asset's under the lens. " +
          'Example: { asset: "reel-dawn" }',
        input: TAKES,
      },
      answered(TAKES, async (ctx) => {
        const literals = await ctx.entities.literal.world();
        const slug = ctx.input.asset;
        if (!Object.hasOwn(literals, slug) || literals[slug].ontology !== "asset") {
          throw new ctx.domain.Refusal(`[vega] "${slug}" is no asset — a take is a note on an asset`);
        }
        if (ctx.input.cut && (!Object.hasOwn(literals, ctx.input.cut) || literals[ctx.input.cut].ontology !== "cut")) {
          throw new ctx.domain.Refusal(`[vega] "${ctx.input.cut}" is no cut — a lens is a cut`);
        }
        const takes = await ctx.entities.note.takes();
        const plan = await ctx.domain.fold.plan(ctx.domain.fold.fold(literals, ctx.input), takes, slug);
        return takes
          .filter((take) => take.asset === slug)
          .map(({ asset, ...taken }) => ({ ...taken, kept: taken.stamp === plan.at(-1).stamp }));
      }),
    )
    .open(
      {
        nature: "/palette",
        valence:
          "The node types a graph can hold — every node.* symbol with its name, its family (the second word of its slug: asset, text, ours, comfy), its input and output ports by kind, and its values as JSON schema. Example: {}",
        input: NONE,
      },
      answered(NONE, async (ctx) =>
        (await ctx.entities.symbol.find({ slug: { $like: "node.%" } }))
          .toSorted((one, other) => (one.slug < other.slug ? -1 : 1))
          .map((symbol) => ({
            slug: symbol.slug,
            name: symbol.trait.LABELED.name,
            family: symbol.slug.split(".")[1],
            inputs: symbol.trait.PORTED.inputs,
            outputs: symbol.trait.PORTED.outputs,
            values: symbol.trait.PORTED.values,
          }))
      ),
    )
    .open(
      {
        nature: "/faculties",
        valence:
          "What a make box can pick: the picture and speech faculties that reach this mode, each its type, id and tune; with none, an empty list and a sentence that says so. Example: {}",
        input: NONE,
      },
      answered(NONE, (ctx) => {
        const faculties = cortex
          .strip(ctx.mode.cortex)
          .filter((faculty) => MADE.includes(faculty.type))
          .map((faculty) => ({ type: faculty.type, id: faculty.id, tune: faculty.tune }));
        if (faculties.length) return { faculties, sentence: null };
        return { faculties, sentence: `no ${MADE.join(" or ")} faculty reaches this mode — the recipe's hallucinators name none` };
      }),
    ),
  ["/asset", "/use", "/move", "/split", "/retime", "/decision", "/save", "/cut", "/retract", "/mark", "/unmark", "/search", "/plan", "/touches", "/render"],
);

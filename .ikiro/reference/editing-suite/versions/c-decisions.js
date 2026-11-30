import { hash, v } from "@vivalence/typology";
import { FRAMED, HALLUCINATED, JOINED, PARAMETRIC, PLACED, SOURCED } from "./a-uses.js";

export const ONTOLOGIES = {
  asset: { traits: ["LABELED", "SOURCED", "HALLUCINATED", "PARAMETRIC", "FRAMED"], layer: true },
  use: { traits: ["LABELED", "PLACED", "JOINED"], layer: false },
  decision: { traits: ["LABELED", "DECIDED", "ANNOTATED"], layer: false },
  cut: { traits: ["LABELED", "SEQUENCED"], layer: false },
  take: { traits: ["TAKEN"], layer: false },
};

export const DECIDED = v.object({
  target: v.string().desc("The asset or use it speaks over").example("mara"),
  trait: v.record(v.string(), v.record(v.string(), v.any()))
    .desc("Trait to the fields it replaces; what it leaves out stays")
    .example({ HALLUCINATED: { prompt: "mara, grey-haired now, same coat" } }),
}).desc("One opinion, layered over the asset in cut order");

export const SEQUENCED = v.object({
  subject: v.string().desc("The asset this cut renders").example("harbour"),
  sections: v.array(v.object({
    name: v.string().example("casting"),
    decisions: v.array(v.string()).example(["recast-mara"]),
  })),
  off: v.array(v.string()).desc("Decisions held out of the fold").example([]),
});

export const TAKEN = v.object({
  asset: v.string().example("dawn"),
  stamp: v.string().desc("The effective recipe and every input, hashed").example("9c1e04aa"),
  file: v.string().example("takes/dawn-9c1e04aa.mp4"),
}).desc("A result as a literal: never overwritten, found again by its stamp");

export const TRAITS = { SOURCED, HALLUCINATED, PARAMETRIC, FRAMED, PLACED, JOINED, DECIDED, SEQUENCED, TAKEN };

export const order = (cut) => cut.trait.SEQUENCED.sections.flatMap((section) => section.decisions);

export const fold = (literals, cutSlug, upto) => {
  const cut = literals[cutSlug];
  const held = structuredClone(literals);
  const taken = order(cut).slice(0, upto ?? Infinity).filter((one) => !cut.trait.SEQUENCED.off.includes(one));
  for (const slug of taken) {
    const decided = literals[slug].trait.DECIDED;
    const target = held[decided.target];
    for (const [name, fields] of Object.entries(decided.trait)) {
      target.trait[name] = { ...target.trait[name], ...fields };
    }
  }
  return held;
};

const interior = (literals, slug) =>
  Object.values(literals).filter((literal) => literal.trait.PLACED?.layer === slug);

export const stamp = (literals, slug) => {
  const asset = literals[slug];
  const steered = (asset.trait.HALLUCINATED?.references ?? []).map((one) => stamp(literals, one.asset));
  const composed = interior(literals, slug).map((use) => [use.trait.PLACED, stamp(literals, use.trait.PLACED.ref)]);
  const recipe = { ...asset.trait, LABELED: undefined };
  return hash.object({ recipe, steered, composed }).toString(16).padStart(8, "0");
};

export const plan = (literals, cutSlug, upto) => {
  const folded = fold(literals, cutSlug, upto);
  const kept = new Set(Object.values(literals).filter((one) => one.trait.TAKEN).map((one) => one.trait.TAKEN.stamp));
  return Object.values(folded)
    .filter((literal) => !literal.trait.PLACED && !literal.trait.DECIDED && !literal.trait.SEQUENCED && !literal.trait.TAKEN)
    .map((asset) => ({ asset: asset.slug, stamp: stamp(folded, asset.slug) }))
    .map((one) => ({ ...one, cached: kept.has(one.stamp) }));
};

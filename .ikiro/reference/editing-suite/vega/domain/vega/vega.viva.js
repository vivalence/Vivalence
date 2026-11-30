export * as traits from "./traits/index.js";
export * as schematics from "./schematics.js";
export * as fold from "./fold.js";
export * as looks from "./looks.js";
export * as glyphs from "./glyphs.js";
export * as graph from "./graph.js";
export { Refusal } from "./refusal.js";
export * as executors from "./executors/index.js";
export { twitch } from "./twitch.js";
export { aperture } from "./aperture/index.js";
export { tools } from "./tools/index.js";

export const manifest = {
  type: "domain",
  slug: "vega",
  name: "Vega",
  description:
    "Assets, uses, decisions and cuts as literals — the one TOPOGRAPHICAL symbol says which. " +
    "An asset is what a thing IS and carries one recipe: SOURCED, HALLUCINATED, PARAMETRIC, GRAPHED or FRAMED; a use is one occurrence of an asset in a FRAMED asset's time; " +
    "a decision replaces fields of a trait its target holds; a cut orders decisions in sections over a subject, some held off. " +
    "A take is a TAKEN note on its asset, slugged take.<stamp>: the stamp hashes the folded recipe, the uses and every input's stamp, so a change re-renders what it reaches and nothing else.",
  version: "0.0.1",
  traits: ["EXPOSED", "TOOLING"],
};

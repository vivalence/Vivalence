import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topography",
  slug: "harbour",
  name: "Harbour",
  description:
    "A film of four shots and a crossfade over one character, and a cut that recasts her and warms the dawn: " +
    "mara a hallucinated still, dawn a hallucinated shot steered by her, dusk a graphed shot reading her, pier footage on the freight, harbour the frame.",
  version: "0.0.1",
  traits: ["DATASET", "FILESET"],
};

export const fileset = { path: "freight" };

export const dataset = new Dataset({ literal: "dataset/literals" });

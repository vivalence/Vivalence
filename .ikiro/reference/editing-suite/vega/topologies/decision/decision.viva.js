import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topology",
  slug: "decision",
  name: "Decisions",
  description: "One opinion over an asset or a use. This mount ships the ontology's root symbol.",
  version: "0.0.1",
  traits: ["DATASET"],
};

export const dataset = new Dataset({ symbol: "dataset/symbols" });

import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topology",
  slug: "asset",
  name: "Assets",
  description: "What a thing is, made one way. This mount ships the ontology's root symbol and the kind.* and source.* vocabulary.",
  version: "0.0.1",
  traits: ["DATASET"],
};

export const dataset = new Dataset({ symbol: "dataset/symbols" });

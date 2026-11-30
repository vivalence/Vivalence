import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topology",
  slug: "cut",
  name: "Cuts",
  description: "A subject and its decisions in order. This mount ships the ontology's root symbol.",
  version: "0.0.1",
  traits: ["DATASET"],
};

export const dataset = new Dataset({ symbol: "dataset/symbols" });

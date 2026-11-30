import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topology",
  slug: "use",
  name: "Uses",
  description: "One occurrence of an asset in a FRAMED asset's time. This mount ships the ontology's root symbol and the op.* vocabulary an op's use wears.",
  version: "0.0.1",
  traits: ["DATASET"],
};

export const dataset = new Dataset({ symbol: "dataset/symbols" });

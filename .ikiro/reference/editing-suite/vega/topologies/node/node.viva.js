import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topology",
  slug: "node",
  name: "Nodes",
  description: "The node types a GRAPHED recipe draws, each a node.* symbol wearing PORTED: its inputs, its outputs, its values.",
  version: "0.0.1",
  traits: ["DATASET"],
};

export const dataset = new Dataset({ symbol: "dataset/symbols" });

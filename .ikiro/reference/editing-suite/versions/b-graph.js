import { hash, v } from "@vivalence/typology";

export const ONTOLOGIES = {
  asset: { traits: ["LABELED", "SOURCED", "GRAPHED", "TAKEN"], layer: false },
};

export const PORTED = v.object({
  inputs: v.record(v.string(), v.string()).desc("Port name to kind").example({ subject: "image", prompt: "text" }),
  outputs: v.record(v.string(), v.string()).desc("Port name to kind").example({ take: "video" }),
  values: v.record(v.string(), v.any()).desc("Its widgets, as JSON schema").example({ faculty: { type: "string" } }),
}).desc("A node type, worn by a symbol: what it takes, what it gives, what it is set by");

export const LINK = v.object({
  node: v.string().example("1"),
  port: v.string().example("take"),
});

export const NODE = v.object({
  type: v.string().desc("A node.* symbol").example("node.movie"),
  at: v.array(v.number(), { minItems: 2, maxItems: 2 }).desc("Where it sits on the canvas").example([320, 80]),
  values: v.record(v.string(), v.any()).example({ faculty: "google/veo-3.1" }),
  inputs: v.record(v.string(), LINK).example({ subject: { node: "1", port: "take" } }),
});

export const GRAPHED = v.object({
  nodes: v.record(v.string(), NODE),
  output: LINK.desc("The port whose result is this asset's take"),
});

export const CLIP = v.object({
  type: v.const("clip"),
  input: v.string().desc("The sequence node's input port it reads").example("dawn"),
  source: v.object({ start: v.integer({ minimum: 0 }), duration: v.integer({ minimum: 1 }) }),
});

export const GAP = v.object({ type: v.const("gap"), duration: v.integer({ minimum: 1 }) });

export const SEQUENCE = v.object({
  rate: v.integer({ minimum: 1 }).example(24),
  tracks: v.array(v.object({ kind: v.enum(["video", "audio"]), items: v.array(v.union([CLIP, GAP])) })),
}).desc("The values of a node.sequence: media's Composition, a clip reads a port, never a file");

export const TAKEN = v.object({
  takes: v.array(v.object({ file: v.string(), stamp: v.string() })),
  chosen: v.union([v.string(), v.null()]),
});

export const TRAITS = { GRAPHED, TAKEN };

export const stamp = (literals, slug) => {
  const graph = literals[slug].trait.GRAPHED;
  const node = (id) => {
    const held = graph.nodes[id];
    const inputs = Object.values(held.inputs).map((link) => node(link.node));
    const asset = held.type === "node.asset" ? stamp(literals, held.values.asset) : null;
    return hash.object({ type: held.type, values: held.values, inputs, asset });
  };
  return node(graph.output.node).toString(16).padStart(8, "0");
};

export const uses = (literal) =>
  Object.values(literal.trait.GRAPHED.nodes)
    .filter((node) => node.type === "node.asset")
    .map((node) => node.values.asset);

export const stale = (literals) =>
  Object.values(literals)
    .filter((literal) => literal.trait.TAKEN)
    .filter((literal) => literal.trait.TAKEN.chosen !== stamp(literals, literal.slug))
    .map((literal) => literal.slug);

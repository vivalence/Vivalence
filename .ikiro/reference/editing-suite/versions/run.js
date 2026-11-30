import * as a from "./a-uses.js";
import * as b from "./b-graph.js";
import * as c from "./c-decisions.js";

const literal = (slug, trait) => ({ slug, traits: Object.keys(trait), trait });
const faults = (traits, literals) =>
  Object.values(literals).flatMap((one) =>
    Object.entries(one.trait)
      .filter(([name]) => traits[name])
      .flatMap(([name, payload]) => [...traits[name].errors(payload)].map((error) => `${one.slug} ${name}${error.path} ${error.message}`)),
  );

const assets = () => ({
  mara: literal("mara", {
    LABELED: { name: "Mara" },
    HALLUCINATED: { faculty: "openai/gpt-image-2.6-sunburst", prompt: "mara, 30s, oilskin coat, harbour light", references: [], settings: { aspect: "2:3" } },
  }),
  dawn: literal("dawn", {
    LABELED: { name: "Dawn on the wall" },
    HALLUCINATED: { faculty: "google/veo-3.1", prompt: "mara walks the harbour wall at dawn, 35mm", references: [{ asset: "mara", role: "subject" }], settings: { seconds: 4 } },
  }),
  dusk: literal("dusk", {
    LABELED: { name: "Dusk at the pier" },
    HALLUCINATED: { faculty: "google/veo-3.1", prompt: "mara at the pier at dusk, back to camera", references: [{ asset: "mara", role: "subject" }], settings: { seconds: 4 } },
  }),
  pier: literal("pier", {
    LABELED: { name: "Empty pier" },
    SOURCED: { file: "media/3f9a1c2d4b6e7f80.mp4", hash: "3f9a1c2d4b6e7f80" },
  }),
  crossfade: literal("crossfade", { LABELED: { name: "Crossfade" }, PARAMETRIC: { generator: "op.crossfade", params: { frames: 12 } } }),
  harbour: literal("harbour", { LABELED: { name: "Harbour" }, FRAMED: { rate: 24, width: 1920, height: 1080 } }),
});

const use = (name, ref, at, extra = {}) =>
  literal(`harbour.${name}`, {
    LABELED: { name },
    PLACED: { layer: "harbour", name, ref, track: "V1", at, span: { start: 0, duration: 96 } },
    ...extra,
  });

const uses = () => ({
  "harbour.dawn.0": use("dawn.0", "dawn", 0),
  "harbour.dusk.0": use("dusk.0", "dusk", 96),
  "harbour.pier.0": use("pier.0", "pier", 192),
  "harbour.crossfade.0": use("crossfade.0", "crossfade", 84, { JOINED: { joins: ["dawn.0", "dusk.0"] } }),
});

console.log("— A · assets and uses");
const world = { ...assets(), ...uses() };
for (const slug of ["mara", "dawn", "dusk", "pier", "harbour"]) {
  world[slug].trait.TAKEN = { takes: [{ file: `takes/${slug}.mp4`, stamp: a.stamp(world, slug) }], chosen: a.stamp(world, slug) };
}
console.log("faults", faults(a.TRAITS, world));
console.log("stale before", a.stale(world));
world.mara.trait.HALLUCINATED = { ...world.mara.trait.HALLUCINATED, prompt: "mara, grey-haired now, same coat" };
console.log("stale after the recast", a.stale(world));

console.log("— B · the graph is the asset");
const text = (value) => ({ type: "node.text", at: [0, 0], values: { text: value }, inputs: {} });
const ref = (asset) => ({ type: "node.asset", at: [0, 120], values: { asset }, inputs: {} });
const movie = (inputs) => ({ type: "node.movie", at: [320, 60], values: { faculty: "google/veo-3.1", seconds: 4 }, inputs });
const graphs = {
  mara: literal("mara", {
    GRAPHED: {
      nodes: { 1: text("mara, 30s, oilskin coat"), 2: { type: "node.picture", at: [320, 0], values: { faculty: "openai/gpt-image-2.6-sunburst" }, inputs: { prompt: { node: "1", port: "text" } } } },
      output: { node: "2", port: "take" },
    },
  }),
  dawn: literal("dawn", {
    GRAPHED: { nodes: { 1: ref("mara"), 2: text("mara on the wall at dawn"), 3: movie({ subject: { node: "1", port: "take" }, prompt: { node: "2", port: "text" } }) }, output: { node: "3", port: "take" } },
  }),
  pier: literal("pier", {
    GRAPHED: { nodes: { 1: { type: "node.file", at: [0, 0], values: { file: "media/3f9a1c2d4b6e7f80.mp4" }, inputs: {} } }, output: { node: "1", port: "take" } },
  }),
  harbour: literal("harbour", {
    GRAPHED: {
      nodes: {
        1: ref("dawn"),
        2: ref("pier"),
        3: {
          type: "node.sequence",
          at: [400, 60],
          values: { rate: 24, tracks: [{ kind: "video", items: [{ type: "clip", input: "dawn", source: { start: 0, duration: 96 } }, { type: "clip", input: "pier", source: { start: 0, duration: 96 } }] }] },
          inputs: { dawn: { node: "1", port: "take" }, pier: { node: "2", port: "take" } },
        },
      },
      output: { node: "3", port: "take" },
    },
  }),
};
for (const slug of Object.keys(graphs)) graphs[slug].trait.TAKEN = { takes: [], chosen: b.stamp(graphs, slug) };
console.log("faults", faults(b.TRAITS, graphs), [...b.SEQUENCE.errors(graphs.harbour.trait.GRAPHED.nodes[3].values)]);
console.log("symbol node.movie", b.PORTED.check({ inputs: { subject: "image", prompt: "text" }, outputs: { take: "video" }, values: { faculty: { type: "string" } } }));
console.log("uses of harbour", b.uses(graphs.harbour));
graphs.mara.trait.GRAPHED.nodes[1].values.text = "mara, grey-haired now, same coat";
console.log("stale after the recast", b.stale(graphs));

console.log("— C · decisions over the assets");
const decided = (slug, name, target, trait) => literal(slug, { LABELED: { name }, DECIDED: { target, trait } });
const cutWorld = {
  ...assets(),
  ...uses(),
  "recast-mara": decided("recast-mara", "Recast Mara older", "mara", { HALLUCINATED: { prompt: "mara, grey-haired now, same coat" } }),
  "dawn-warmer": decided("dawn-warmer", "Warmer dawn", "dawn", { HALLUCINATED: { prompt: "mara walks the harbour wall at dawn, golden, 35mm" } }),
  "harbour-cut": literal("harbour-cut", {
    LABELED: { name: "Harbour, the cut" },
    SEQUENCED: { subject: "harbour", sections: [{ name: "casting", decisions: ["recast-mara"] }, { name: "grade", decisions: ["dawn-warmer"] }], off: [] },
  }),
};
console.log("faults", faults(c.TRAITS, cutWorld));
const render = (upto) => {
  for (const one of c.plan(cutWorld, "harbour-cut", upto).filter((one) => !one.cached)) {
    const slug = `take.${one.asset}.${one.stamp}`;
    cutWorld[slug] = literal(slug, { TAKEN: { asset: one.asset, stamp: one.stamp, file: `takes/${one.asset}-${one.stamp}.mp4` } });
  }
};
const shown = (upto) => c.plan(cutWorld, "harbour-cut", upto).map((one) => `${one.asset}${one.cached ? "" : "*"}`).join(" ");
render(0);
console.log("upto 0, rendered        ", shown(0));
console.log("upto 1, the recast      ", shown(1));
render(1);
console.log("upto 1, rendered        ", shown(1));
console.log("upto 0, back again      ", shown(0));
cutWorld["harbour-cut"].trait.SEQUENCED.off = ["recast-mara"];
console.log("recast off, warmer dawn ", shown(2));
console.log("takes kept", Object.keys(cutWorld).filter((slug) => slug.startsWith("take.")).length);

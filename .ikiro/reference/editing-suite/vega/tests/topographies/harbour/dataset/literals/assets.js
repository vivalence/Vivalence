export default [
  {
    slug: "mara",
    symbols: [{ slug: "asset" }, { slug: "kind.character" }, { slug: "source.hallucinated" }],
    traits: ["LABELED", "HALLUCINATED"],
    trait: {
      LABELED: { name: "Mara" },
      HALLUCINATED: { faculty: "openai/gpt-image-2.6-sunburst", prompt: "mara, 30s, oilskin coat, harbour light", references: [], settings: { aspect: "2:3" } },
    },
  },
  {
    slug: "dawn",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.hallucinated" }],
    traits: ["LABELED", "HALLUCINATED"],
    trait: {
      LABELED: { name: "Dawn on the wall" },
      HALLUCINATED: { faculty: "google/veo-3.1", prompt: "mara walks the harbour wall at dawn, 35mm", references: [{ asset: "mara", role: "subject" }], settings: { seconds: 4 } },
    },
  },
  {
    slug: "dusk",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.hallucinated" }],
    traits: ["LABELED", "GRAPHED"],
    trait: {
      LABELED: { name: "Dusk at the pier" },
      GRAPHED: {
        nodes: {
          1: { type: "node.asset", at: [0, 120], values: { asset: "mara" }, inputs: {} },
          2: { type: "node.text", at: [0, 0], values: { text: "mara at the pier at dusk" }, inputs: {} },
          3: { type: "node.comfy.wan", at: [320, 60], values: { steps: 30 }, inputs: { subject: { node: "1", port: "take" }, prompt: { node: "2", port: "text" } } },
        },
        output: { node: "3", port: "take" },
      },
    },
  },
  {
    slug: "pier",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.camera" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Empty pier" }, SOURCED: { file: "pier.mp4", hash: "d10ff661696e165d" } },
  },
  {
    slug: "crossfade",
    symbols: [{ slug: "asset" }, { slug: "source.generated" }],
    traits: ["LABELED", "PARAMETRIC"],
    trait: { LABELED: { name: "Crossfade" }, PARAMETRIC: { generator: "op.crossfade", params: {} } },
  },
  {
    slug: "harbour",
    symbols: [{ slug: "asset" }, { slug: "kind.film" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "Harbour" }, FRAMED: { rate: 24, width: 1920, height: 1080 } },
  },
];

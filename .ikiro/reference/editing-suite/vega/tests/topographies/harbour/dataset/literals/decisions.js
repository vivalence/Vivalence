export default [
  {
    slug: "recast-mara",
    symbols: [{ slug: "decision" }],
    traits: ["LABELED", "DECIDED", "ANNOTATED"],
    trait: {
      LABELED: { name: "Recast Mara older" },
      DECIDED: { target: "mara", trait: { HALLUCINATED: { prompt: "mara, grey-haired now, same coat" } } },
      ANNOTATED: { notes: [{ text: "the producer wants her older" }] },
    },
  },
  {
    slug: "dawn-warmer",
    symbols: [{ slug: "decision" }],
    traits: ["LABELED", "DECIDED"],
    trait: {
      LABELED: { name: "Warmer dawn" },
      DECIDED: { target: "dawn", trait: { HALLUCINATED: { prompt: "mara walks the harbour wall at dawn, golden, 35mm" } } },
    },
  },
];

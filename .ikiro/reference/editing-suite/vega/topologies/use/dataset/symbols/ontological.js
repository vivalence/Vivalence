export default [
  {
    slug: "use",
    traits: ["ONTOLOGICAL", "LABELED", "TOPOGRAPHICAL"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Use", description: "One occurrence of an asset in a FRAMED asset's time. Core ontological dimension." }, TOPOGRAPHICAL: {} },
  },
  {
    slug: "op.crossfade",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Crossfade", description: "Joins two uses: the later comes in over the earlier, in a kind and a curve, on their overlap." } },
  },
  {
    slug: "op.grade",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Grade", description: "Joins one use or more: a look and an amount over its span." } },
  },
  {
    slug: "op.mask",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Mask", description: "Joins one use: a shape, feathered, that keeps its picture inside or outside over its span." } },
  },
  {
    slug: "op.duck",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Duck", description: "Joins a voice and a score: the score sinks while the voice sounds." } },
  },
];

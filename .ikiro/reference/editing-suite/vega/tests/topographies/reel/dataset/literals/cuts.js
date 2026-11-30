export default [
  {
    slug: "square",
    symbols: [{ slug: "cut" }],
    traits: ["LABELED", "SEQUENCED"],
    trait: { LABELED: { name: "square" }, SEQUENCED: { subject: "reel", sections: [{ name: "frame", decisions: ["reel-square"] }], off: [] } },
  },
  {
    slug: "wide",
    symbols: [{ slug: "cut" }],
    traits: ["LABELED", "SEQUENCED"],
    trait: { LABELED: { name: "wide" }, SEQUENCED: { subject: "reel", sections: [{ name: "frame", decisions: ["reel-wide"] }], off: [] } },
  },
  {
    slug: "short",
    symbols: [{ slug: "cut" }],
    traits: ["LABELED", "SEQUENCED"],
    trait: { LABELED: { name: "short" }, SEQUENCED: { subject: "reel", sections: [{ name: "hold", decisions: ["reel-short"] }], off: [] } },
  },
];

export default [
  {
    slug: "reel-square",
    symbols: [{ slug: "decision" }],
    traits: ["LABELED", "DECIDED"],
    trait: { LABELED: { name: "Square, for the feed" }, DECIDED: { target: "reel", trait: { FRAMED: { width: 1080, height: 1080 } } } },
  },
  {
    slug: "reel-wide",
    symbols: [{ slug: "decision" }],
    traits: ["LABELED", "DECIDED"],
    trait: { LABELED: { name: "Wide, for the screen" }, DECIDED: { target: "reel", trait: { FRAMED: { width: 1920, height: 1080 } } } },
  },
  {
    slug: "reel-short",
    symbols: [{ slug: "decision" }],
    traits: ["LABELED", "DECIDED"],
    trait: { LABELED: { name: "Hold the dusk" }, DECIDED: { target: "reel.dusk.0", trait: { PLACED: { active: false } } } },
  },
];

const use = (name, ref, at, duration, extra = {}, symbols = []) => ({
  slug: `harbour.${name}`,
  symbols: [{ slug: "use" }, ...symbols.map((slug) => ({ slug }))],
  traits: ["LABELED", "PLACED", ...Object.keys(extra)],
  trait: { LABELED: { name }, PLACED: { layer: "harbour", name, ref, track: "V1", at, span: { start: 0, duration }, active: true }, ...extra },
});

export default [
  use("dawn.0", "dawn", 0, 96),
  use("dusk.0", "dusk", 84, 96),
  use("pier.0", "pier", 180, 96),
  use("crossfade.0", "crossfade", 84, 12, { JOINED: { joins: ["dawn.0", "dusk.0"] } }, ["op.crossfade"]),
];

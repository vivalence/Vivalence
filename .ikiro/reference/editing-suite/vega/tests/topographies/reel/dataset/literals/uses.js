export default [
  {
    slug: "reel.dawn.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dawn.0" },
      PLACED: { layer: "reel", name: "dawn.0", ref: "reel-dawn", track: "V1", at: 0, span: { start: 0, duration: 240 }, active: true },
    },
  },
  {
    slug: "reel.dusk.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dusk.0" },
      PLACED: {
        layer: "reel", name: "dusk.0", ref: "reel-dusk", track: "V1", at: -30, span: { start: 0, duration: 270 }, active: true,
        from: { use: "dawn.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel.pier.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "pier.0" },
      PLACED: {
        layer: "reel", name: "pier.0", ref: "reel-pier", track: "V1", at: 0, span: { start: 0, duration: 300 }, active: true,
        from: { use: "dusk.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel.crossfade.0",
    symbols: [{ slug: "use" }, { slug: "op.crossfade" }],
    traits: ["LABELED", "PLACED", "JOINED"],
    trait: {
      LABELED: { name: "crossfade.0" },
      PLACED: {
        layer: "reel", name: "crossfade.0", ref: "reel-crossfade", track: "V1", at: 0, span: { start: 0, duration: 30 }, active: true,
        from: { use: "dusk.0", edge: "start" },
      },
      JOINED: { joins: ["dawn.0", "dusk.0"] },
    },
  },
  {
    slug: "reel.shot-once.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "shot-once.0" },
      PLACED: {
        layer: "reel", name: "shot-once.0", ref: "reel-shot-once", track: "T", at: 15, span: { start: 0, duration: 105 }, active: true,
        from: { use: "dawn.0", edge: "start" },
      },
    },
  },
  {
    slug: "reel.recast.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "recast.0" },
      PLACED: {
        layer: "reel", name: "recast.0", ref: "reel-recast", track: "T", at: 120, span: { start: 0, duration: 150 }, active: true,
        from: { use: "pier.0", edge: "start" },
      },
    },
  },
  {
    slug: "reel.grade.0",
    symbols: [{ slug: "use" }, { slug: "op.grade" }],
    traits: ["LABELED", "PLACED", "JOINED"],
    trait: {
      LABELED: { name: "grade.0" },
      PLACED: {
        layer: "reel", name: "grade.0", ref: "reel-grade", track: "fx", at: 0, span: { start: 0, duration: 270 }, active: true,
        from: { use: "dusk.0", edge: "start" },
      },
      JOINED: { joins: ["dusk.0"] },
    },
  },
  {
    slug: "reel.gull.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "gull.0" },
      PLACED: {
        layer: "reel", name: "gull.0", ref: "reel-gull", track: "fx", at: 30, span: { start: 0, duration: 180 }, active: true,
        from: { use: "pier.0", edge: "start" },
        pose: { x: 0.72, y: 0.22, scale: 0.25, turn: -8, opacity: 1, blend: "screen" },
      },
    },
  },
  {
    slug: "reel.voice.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "voice.0" },
      PLACED: {
        layer: "reel", name: "voice.0", ref: "reel-voice", track: "A1", at: 0, span: { start: 0, duration: 330 }, active: true,
        from: { use: "dawn.0", edge: "start" },
      },
    },
  },
  {
    slug: "reel.score.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "score.0" },
      PLACED: { layer: "reel", name: "score.0", ref: "reel-score", track: "A2", at: 0, span: { start: 0, duration: 780 }, active: true, volume: 0.5 },
    },
  },
  {
    slug: "reel-cold-open.dawn.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dawn.0" },
      PLACED: { layer: "reel-cold-open", name: "dawn.0", ref: "reel-dawn", track: "V1", at: 0, span: { start: 0, duration: 240 }, active: true },
    },
  },
  {
    slug: "reel-cold-open.dusk.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dusk.0" },
      PLACED: {
        layer: "reel-cold-open", name: "dusk.0", ref: "reel-dusk", track: "V1", at: 0, span: { start: 0, duration: 270 }, active: true,
        from: { use: "dawn.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel-crossing.pier.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "pier.0" },
      PLACED: { layer: "reel-crossing", name: "pier.0", ref: "reel-pier", track: "V1", at: 0, span: { start: 0, duration: 300 }, active: true },
    },
  },
  {
    slug: "reel-crossing.dawn.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dawn.0" },
      PLACED: {
        layer: "reel-crossing", name: "dawn.0", ref: "reel-dawn", track: "V1", at: 0, span: { start: 0, duration: 240 }, active: true,
        from: { use: "pier.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel-storm.dusk.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "dusk.0" },
      PLACED: { layer: "reel-storm", name: "dusk.0", ref: "reel-dusk", track: "V1", at: 0, span: { start: 0, duration: 270 }, active: true },
    },
  },
  {
    slug: "reel-storm.pier.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "pier.0" },
      PLACED: {
        layer: "reel-storm", name: "pier.0", ref: "reel-pier", track: "V1", at: 0, span: { start: 0, duration: 300 }, active: true,
        from: { use: "dusk.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel-film.cold-open.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "cold-open.0" },
      PLACED: { layer: "reel-film", name: "cold-open.0", ref: "reel-cold-open", track: "V1", at: 0, span: { start: 0, duration: 510 }, active: true },
    },
  },
  {
    slug: "reel-film.crossing.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "crossing.0" },
      PLACED: {
        layer: "reel-film", name: "crossing.0", ref: "reel-crossing", track: "V1", at: 0, span: { start: 0, duration: 540 }, active: true,
        from: { use: "cold-open.0", edge: "end" },
      },
    },
  },
  {
    slug: "reel-film.storm.0",
    symbols: [{ slug: "use" }],
    traits: ["LABELED", "PLACED"],
    trait: {
      LABELED: { name: "storm.0" },
      PLACED: {
        layer: "reel-film", name: "storm.0", ref: "reel-storm", track: "V1", at: 0, span: { start: 0, duration: 570 }, active: true,
        from: { use: "crossing.0", edge: "end" },
      },
    },
  },
];

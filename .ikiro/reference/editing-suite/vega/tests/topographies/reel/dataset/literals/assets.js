export default [
  {
    slug: "reel",
    symbols: [{ slug: "asset" }, { slug: "kind.reel" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "Harbour, the reel" }, FRAMED: { rate: 30, width: 1080, height: 1920 } },
  },
  {
    slug: "reel-dawn",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.camera" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Dawn" }, SOURCED: { file: "reel/dawn.mp4", hash: "97fecff8867745ac" } },
  },
  {
    slug: "reel-plate",
    symbols: [{ slug: "asset" }, { slug: "kind.location" }, { slug: "source.camera" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Dusk, the plate" }, SOURCED: { file: "reel/dusk.mp4", hash: "89966fc422178f4d" } },
  },
  {
    slug: "reel-dusk",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.generated" }],
    traits: ["LABELED", "GRAPHED"],
    trait: {
      LABELED: { name: "Dusk" },
      GRAPHED: {
        nodes: {
          plate: { type: "node.asset", at: [0, 0], values: { asset: "reel-plate" }, inputs: {} },
          trim: {
            type: "node.ours.trim",
            at: [0, 130],
            values: { start: 0, length: 9 },
            inputs: { movie: { node: "plate", port: "take" } },
          },
          look: {
            type: "node.ours.look",
            at: [0, 260],
            values: { filter: "cold", amount: 0.4 },
            inputs: { movie: { node: "trim", port: "movie" } },
          },
        },
        output: { node: "look", port: "movie" },
      },
    },
  },
  {
    slug: "reel-pier",
    symbols: [{ slug: "asset" }, { slug: "kind.shot" }, { slug: "source.camera" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Pier" }, SOURCED: { file: "reel/pier.mp4", hash: "07484c440eddd8a5" } },
  },
  {
    slug: "reel-crossfade",
    symbols: [{ slug: "asset" }, { slug: "source.generated" }],
    traits: ["LABELED", "PARAMETRIC"],
    trait: { LABELED: { name: "Crossfade" }, PARAMETRIC: { generator: "op.crossfade", params: {} } },
  },
  {
    slug: "reel-grade",
    symbols: [{ slug: "asset" }, { slug: "source.generated" }],
    traits: ["LABELED", "PARAMETRIC"],
    trait: { LABELED: { name: "Warm" }, PARAMETRIC: { generator: "op.grade", params: { filter: "warm", amount: 0.6 } } },
  },
  {
    slug: "reel-shot-once",
    symbols: [{ slug: "asset" }, { slug: "kind.text" }, { slug: "source.generated" }],
    traits: ["LABELED", "PARAMETRIC"],
    trait: { LABELED: { name: "Shot once" }, PARAMETRIC: { generator: "title", params: { text: "Shot once", style: "meme" } } },
  },
  {
    slug: "reel-recast",
    symbols: [{ slug: "asset" }, { slug: "kind.text" }, { slug: "source.generated" }],
    traits: ["LABELED", "PARAMETRIC"],
    trait: { LABELED: { name: "Recast in post" }, PARAMETRIC: { generator: "title", params: { text: "Recast in post", style: "caption" } } },
  },
  {
    slug: "reel-gull",
    symbols: [{ slug: "asset" }, { slug: "kind.sticker" }, { slug: "source.generated" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Gull" }, SOURCED: { file: "reel/gull.png", hash: "1df84e8e61499837" } },
  },
  {
    slug: "reel-voice",
    symbols: [{ slug: "asset" }, { slug: "kind.voice" }, { slug: "source.generated" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Voice" }, SOURCED: { file: "reel/voice.mp3", hash: "73aef15500975a6e" } },
  },
  {
    slug: "reel-score",
    symbols: [{ slug: "asset" }, { slug: "kind.music" }, { slug: "source.generated" }],
    traits: ["LABELED", "SOURCED"],
    trait: { LABELED: { name: "Score" }, SOURCED: { file: "reel/score.mp3", hash: "295b82bb07661d0f" } },
  },
  {
    slug: "reel-film",
    symbols: [{ slug: "asset" }, { slug: "kind.film" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "Harbour, the film" }, FRAMED: { rate: 30, width: 1920, height: 1080 } },
  },
  {
    slug: "reel-cold-open",
    symbols: [{ slug: "asset" }, { slug: "kind.sequence" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "cold open" }, FRAMED: { rate: 30, width: 1920, height: 1080 } },
  },
  {
    slug: "reel-crossing",
    symbols: [{ slug: "asset" }, { slug: "kind.sequence" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "the crossing" }, FRAMED: { rate: 30, width: 1920, height: 1080 } },
  },
  {
    slug: "reel-storm",
    symbols: [{ slug: "asset" }, { slug: "kind.sequence" }],
    traits: ["LABELED", "FRAMED"],
    trait: { LABELED: { name: "storm" }, FRAMED: { rate: 30, width: 1920, height: 1080 } },
  },
];

export default [
  [
    "node.ours.trim",
    "Trim",
    "A movie cut to a length from a start, in seconds.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: {
        start: { type: "number", minimum: 0, default: 0 },
        length: { type: "number", minimum: 0.04, default: 3 },
      },
      ours: {
        filters: ["trim", "setpts", "atrim", "asetpts"],
        video: "[movie]trim=start={start}:duration={length},setpts=PTS-STARTPTS",
        audio: "[movie]atrim=start={start}:duration={length},asetpts=PTS-STARTPTS",
        conform: null,
      },
    },
  ],
  [
    "node.ours.speed",
    "Speed",
    "A movie played faster or slower, its sound with it.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: { factor: { type: "number", minimum: 0.5, maximum: 2, multipleOf: 0.25, default: 2 } },
      ours: {
        filters: ["setpts", "atempo"],
        video: "[movie]setpts=PTS/{factor}",
        audio: "[movie]atempo={factor}",
        conform: null,
      },
    },
  ],
  [
    "node.ours.reverse",
    "Reverse",
    "A movie played backwards, its sound with it.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: {},
      ours: { filters: ["reverse", "areverse"], video: "[movie]reverse", audio: "[movie]areverse", conform: null },
    },
  ],
  [
    "node.ours.look",
    "Look",
    "A movie under one of the looks, as strong as its amount.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: {
        filter: { type: "string", enum: ["none", "warm", "cold", "mono", "fade", "film", "neon"], default: "warm" },
        amount: { type: "number", minimum: 0, maximum: 1, default: 0.6 },
      },
      ours: { filters: [], video: "[movie]@looks", audio: null, conform: null },
    },
  ],
  [
    "node.ours.upscale",
    "Upscale",
    "A movie scaled up with lanczos, to even sides.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: { scale: { type: "number", minimum: 1, maximum: 4, multipleOf: 0.5, default: 2 } },
      ours: {
        filters: ["scale"],
        video: "[movie]scale=trunc(iw*{scale}/2)*2:trunc(ih*{scale}/2)*2:flags=lanczos",
        audio: null,
        conform: null,
      },
    },
  ],
  [
    "node.ours.smooth",
    "Smooth",
    "A movie with in-between frames made up to a rate.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: { rate: { type: "integer", minimum: 24, maximum: 120, multipleOf: 1, default: 48 } },
      ours: {
        filters: ["minterpolate"],
        video: "[movie]minterpolate=fps={rate}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1",
        audio: null,
        conform: null,
      },
    },
  ],
  [
    "node.ours.still",
    "Still",
    "A picture held as a silent movie.",
    {
      inputs: { picture: "picture" },
      outputs: { movie: "movie" },
      values: {
        seconds: { type: "number", minimum: 0.5, maximum: 60, default: 3 },
        rate: { type: "integer", minimum: 12, maximum: 120, multipleOf: 1, default: 24 },
      },
      ours: {
        filters: ["loop", "fps", "trim", "setpts"],
        video: "[picture]loop=loop=-1:size=1,fps={rate},trim=duration={seconds},setpts=PTS-STARTPTS",
        audio: false,
        conform: null,
      },
    },
  ],
  [
    "node.ours.overlay",
    "Overlay",
    "One movie laid over another at a place, as opaque as its opacity; the base's sound stays.",
    {
      inputs: { base: "movie", top: "movie" },
      outputs: { movie: "movie" },
      values: {
        x: { type: "number", minimum: 0, maximum: 1, default: 0.5 },
        y: { type: "number", minimum: 0, maximum: 1, default: 0.5 },
        opacity: { type: "number", minimum: 0, maximum: 1, default: 1 },
      },
      ours: {
        filters: ["format", "colorchannelmixer", "overlay"],
        video: "[top]format=rgba,colorchannelmixer=aa={opacity}[lifted];[base][lifted]overlay=x=(W-w)*{x}:y=(H-h)*{y}:shortest=1",
        audio: null,
        conform: null,
      },
    },
  ],
  [
    "node.ours.join",
    "Join",
    "Two movies one after the other; the second is conformed to the first.",
    {
      inputs: { first: "movie", second: "movie" },
      outputs: { movie: "movie" },
      values: {},
      ours: {
        filters: ["concat"],
        video: "[first][second]concat=n=2:v=1:a=0",
        audio: "[first][second]concat=n=2:v=0:a=1",
        conform: "first",
      },
    },
  ],
  [
    "node.ours.mix",
    "Mix",
    "Two voices heard together, the second as loud as its gain.",
    {
      inputs: { first: "speech", second: "speech" },
      outputs: { speech: "speech" },
      values: { gain: { type: "number", minimum: 0, maximum: 2, default: 1 } },
      ours: {
        filters: ["volume", "amix"],
        video: false,
        audio: "[second]volume={gain}[balanced];[first][balanced]amix=inputs=2:duration=longest:normalize=0",
        conform: null,
      },
    },
  ],
].map(([slug, name, description, ported]) => ({
  slug,
  traits: ["ONTOLOGICAL", "LABELED", "PORTED"],
  trait: { ONTOLOGICAL: {}, LABELED: { name, description }, PORTED: ported },
}));

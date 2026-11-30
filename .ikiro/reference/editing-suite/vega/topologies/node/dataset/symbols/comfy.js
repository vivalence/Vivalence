export default [
  [
    "node.comfy.wan-latent",
    "Wan latent",
    "The board's Wan: a picture, a movie and a text become a latent; decode makes the movie.",
    {
      inputs: { ref: "picture", start: "movie", text: "text" },
      outputs: { latent: "latent" },
      values: {
        steps: { type: "integer", minimum: 1, maximum: 60, multipleOf: 1, default: 30 },
        cfg: { type: "number", minimum: 1, maximum: 12, multipleOf: 0.5, default: 6 },
        seconds: { type: "integer", minimum: 1, maximum: 20, multipleOf: 1, default: 9 },
        seed: { type: "integer", minimum: 0, default: 7 },
      },
      comfy: { class: "WanImageToVideo", widgets: ["seed", "steps", "cfg", "seconds"], controls: ["seed"] },
    },
  ],
  [
    "node.comfy.decode",
    "Decode",
    "A latent decoded into a movie.",
    {
      inputs: { latent: "latent" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "VAEDecode", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.rife",
    "Rife",
    "Frame interpolation: a movie with more frames between its own.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: { factor: { type: "integer", minimum: 2, maximum: 8, multipleOf: 1, default: 2 } },
      comfy: { class: "RIFE VFI", widgets: ["factor"], controls: [] },
    },
  ],
  [
    "node.comfy.upscale",
    "Upscale",
    "A movie at a larger size.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: { scale: { type: "number", minimum: 1, maximum: 4, multipleOf: 0.5, default: 2 } },
      comfy: { class: "ImageScaleBy", widgets: [null, "scale"], controls: [] },
    },
  ],
  [
    "node.comfy.color-match",
    "Color match",
    "A movie graded to the colours of a picture.",
    {
      inputs: { movie: "movie", reference: "picture" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "ColorMatch", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.lipsync",
    "Lipsync",
    "A movie whose mouths follow a voice.",
    {
      inputs: { movie: "movie", voice: "speech" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "Wav2Lip", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.extend",
    "Extend",
    "A movie that goes on, as a text says.",
    {
      inputs: { movie: "movie", text: "text" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "WanVideoExtend", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.depth",
    "Depth",
    "A movie read as depth.",
    {
      inputs: { movie: "movie" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "DepthAnythingV2Preprocessor", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.last-frame",
    "Last frame",
    "The last picture of a movie.",
    {
      inputs: { movie: "movie" },
      outputs: { picture: "picture" },
      values: {},
      comfy: { class: "ImageFromBatch", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.sequence",
    "Sequence",
    "Two movies one after the other.",
    {
      inputs: { first: "movie", second: "movie" },
      outputs: { movie: "movie" },
      values: {},
      comfy: { class: "ImageBatch", widgets: [], controls: [] },
    },
  ],
  [
    "node.comfy.video-combine",
    "Video combine",
    "A movie and a voice made one file.",
    {
      inputs: { movie: "movie", voice: "speech" },
      outputs: { movie: "movie" },
      values: { fps: { type: "integer", minimum: 12, maximum: 120, multipleOf: 1, default: 24 } },
      comfy: { class: "CreateVideo", widgets: ["fps"], controls: [] },
    },
  ],
].map(([slug, name, description, ported]) => ({
  slug,
  traits: ["ONTOLOGICAL", "LABELED", "PORTED"],
  trait: { ONTOLOGICAL: {}, LABELED: { name, description }, PORTED: ported },
}));

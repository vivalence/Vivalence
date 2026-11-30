import { hash, v } from "@vivalence/typology";

export const ONTOLOGIES = {
  asset: { traits: ["LABELED", "SOURCED", "HALLUCINATED", "PARAMETRIC", "FRAMED", "TAKEN"], layer: true },
  use: { traits: ["LABELED", "PLACED", "JOINED"], layer: false },
};

export const SPAN = v.object({
  start: v.integer({ minimum: 0 }).desc("First frame, at the rate of the layer").example(0),
  duration: v.integer({ minimum: 1 }).desc("Frames").example(96),
});

export const SOURCED = v.object({
  file: v.string().desc("The File the bytes landed as").example("media/3f9a1c2d4b6e7f80.mp4"),
  hash: v.string().desc("Content hash of those bytes").example("3f9a1c2d4b6e7f80"),
});

export const REFERENCE = v.object({
  asset: v.string().desc("An asset whose chosen take steers this one").example("mara"),
  role: v.enum(["style", "subject", "structure", "init", "voice"]).example("subject"),
});

export const HALLUCINATED = v.object({
  faculty: v.string().desc("The faculty that makes it, picked exactly").example("google/veo-3.1"),
  prompt: v.string().example("mara walks the harbour wall at dawn, 35mm"),
  references: v.array(REFERENCE).example([{ asset: "mara", role: "subject" }]),
  settings: v.record(v.string(), v.any()).example({ aspect: "16:9", seconds: 4 }),
});

export const PARAMETRIC = v.object({
  generator: v.string().desc("A key in generators/").example("op.crossfade"),
  params: v.record(v.string(), v.any()).example({ frames: 12 }),
});

export const FRAMED = v.object({
  rate: v.integer({ minimum: 1 }).example(24),
  width: v.integer({ minimum: 16 }).example(1920),
  height: v.integer({ minimum: 16 }).example(1080),
});

export const TAKE = v.object({
  file: v.string().desc("The File it rendered to").example("takes/dawn-9c1e04aa.mp4"),
  stamp: v.string().desc("The recipe and every input it was made from, hashed").example("9c1e04aa"),
});

export const TAKEN = v.object({
  takes: v.array(TAKE).desc("Every result kept, oldest first; none is overwritten"),
  chosen: v.union([v.string(), v.null()]).desc("The stamp of the take in use").example("9c1e04aa"),
});

export const PLACED = v.object({
  layer: v.string().desc("The asset whose interior this use belongs to").example("harbour"),
  name: v.string().desc("Its name among its siblings").example("dawn.0"),
  ref: v.string().desc("The asset it uses").example("dawn"),
  track: v.string().example("V1"),
  at: v.integer({ minimum: 0 }).desc("Its first frame in the layer").example(0),
  span: SPAN.desc("What of the ref's take it plays"),
  params: v.record(v.string(), v.any()).optional().desc("This occurrence's own recipe over the ref's"),
  active: v.boolean().optional(),
});

export const JOINED = v.object({
  joins: v.array(v.string()).desc("The uses an op holds, by path").example(["dawn.0", "dusk.0"]),
});

export const TRAITS = { SOURCED, HALLUCINATED, PARAMETRIC, FRAMED, TAKEN, PLACED, JOINED };

export const interior = (literals, slug) =>
  Object.values(literals).filter((literal) => literal.trait.PLACED?.layer === slug);

export const stamp = (literals, slug) => {
  const asset = literals[slug];
  const recipe = { ...asset.trait, TAKEN: undefined, LABELED: undefined };
  const steered = (asset.trait.HALLUCINATED?.references ?? []).map((one) => stamp(literals, one.asset));
  const composed = interior(literals, slug).map((use) => [
    use.trait.PLACED,
    use.trait.JOINED ?? null,
    stamp(literals, use.trait.PLACED.ref),
  ]);
  return hash.object({ recipe, steered, composed }).toString(16).padStart(8, "0");
};

export const stale = (literals) =>
  Object.values(literals)
    .filter((literal) => literal.trait.TAKEN)
    .filter((literal) => literal.trait.TAKEN.chosen !== stamp(literals, literal.slug))
    .map((literal) => literal.slug);

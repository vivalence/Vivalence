import { v } from "@vivalence/typology";

export const ONTOLOGIES = {
  asset: { traits: ["LABELED", "SOURCED", "HALLUCINATED", "PARAMETRIC", "GRAPHED", "FRAMED"], layer: true },
  use: { traits: ["LABELED", "PLACED", "JOINED"], layer: false },
  decision: { traits: ["LABELED", "DECIDED", "ANNOTATED"], layer: false },
  cut: { traits: ["LABELED", "SEQUENCED"], layer: false },
};

export const RECIPES = ["SOURCED", "HALLUCINATED", "PARAMETRIC", "GRAPHED", "FRAMED"];

export const SPAN = v.object({
  start: v.integer({ minimum: 0 }).desc("First frame, at the rate of the layer").example(0),
  duration: v.integer({ minimum: 1 }).desc("Frames").example(96),
}, { additionalProperties: false });

export const FROM = v.object({
  use: v.string().desc("The sibling use it is counted from, by its name in the layer").example("dawn.0"),
  edge: v.enum(["start", "end"]).desc("start: it rides the sibling; end: it follows it").example("end"),
}, { additionalProperties: false });

export const CROP = v.object({
  x: v.number({ minimum: 0, maximum: 1 }).example(0),
  y: v.number({ minimum: 0, maximum: 1 }).example(0),
  width: v.number({ exclusiveMinimum: 0, maximum: 1 }).example(1),
  height: v.number({ exclusiveMinimum: 0, maximum: 1 }).example(1),
}, { additionalProperties: false }).desc("The part of the ref's picture it shows, as fractions of it");

export const POSE = v.object({
  x: v.number().desc("Its centre across the frame: 0 the left edge, 1 the right").example(0.5),
  y: v.number().desc("Its centre down the frame: 0 the top edge, 1 the bottom").example(0.5),
  scale: v.number({ exclusiveMinimum: 0 }).desc("1 fits the picture inside the frame").example(1),
  turn: v.number().desc("Degrees, clockwise").example(0),
  opacity: v.number({ minimum: 0, maximum: 1 }).example(1),
  blend: v.enum(["normal", "multiply", "screen", "overlay", "darken", "lighten", "difference"]).example("normal"),
}, { additionalProperties: false });

export const KEY = v.object({
  at: v.integer({ minimum: 0 }).desc("Frame inside the use, counted from its first").example(0),
  value: v.number().example(1),
}, { additionalProperties: false });

export const KEYED = ["volume", "pose.x", "pose.y", "pose.scale", "pose.turn", "pose.opacity"];

export const LANES = [
  ["V[1-9][0-9]*", "picture"],
  ["T", "text"],
  ["fx", "effect"],
  ["A[1-9][0-9]*", "sound"],
];

export const SOURCED = v.object({
  file: v.string().desc("The File the bytes landed as, by its path in the mode that holds it").example("pier.mp4"),
  hash: v.string().desc("The first 16 hex of the bytes' sha-256").example("d10ff661696e165d"),
}, { additionalProperties: false }).desc("Bytes that came in: the take is the file itself");

export const REFERENCE = v.object({
  asset: v.string().desc("An asset whose take steers this one").example("mara"),
  role: v.enum(["style", "subject", "structure", "init"]).example("subject"),
}, { additionalProperties: false });

export const HALLUCINATED = v.object({
  faculty: v.string().desc("The faculty that makes it, picked exactly").example("google/veo-3.1"),
  prompt: v.string().example("mara walks the harbour wall at dawn, 35mm"),
  references: v.array(REFERENCE).example([{ asset: "mara", role: "subject" }]),
  settings: v.record(v.string(), v.any()).example({ aspect: "16:9", seconds: 4 }),
  seed: v.integer().optional().desc("Which roll of the same ask").example(7),
}, { additionalProperties: false }).desc("Made by a faculty from a prompt and the takes of other assets");

export const PARAMETRIC = v.object({
  generator: v.string().desc("A key of GENERATORS, which make bytes, or of OPS, which a FRAMED asset applies as it renders").example("title"),
  params: v.record(v.string(), v.any()).example({ text: "Harbour", seconds: 3, width: 1920, height: 1080, rate: 24 }),
}, { additionalProperties: false }).desc("Made by a generator of ours from its params: a title has a take; an op — a crossfade, a grade — has none, its recipe is stamped into the frame that applies it");

export const LINK = v.object({
  node: v.string().example("1"),
  port: v.string().example("take"),
}, { additionalProperties: false });

export const NODE = v.object({
  type: v.string().desc("A node.* symbol").example("node.movie"),
  at: v.array(v.number(), { minItems: 2, maxItems: 2 }).desc("Where it sits on the canvas").example([320, 80]),
  values: v.record(v.string(), v.any()).example({ faculty: "google/veo-3.1" }),
  inputs: v.record(v.string(), LINK).example({ subject: { node: "1", port: "take" } }),
  bypass: v.boolean().optional().desc("true passes its input through untouched").example(false),
}, { additionalProperties: false });

export const GRAPHED = v.object({
  nodes: v.record(v.string(), NODE),
  output: LINK.desc("The port whose result is this asset's take"),
}, { additionalProperties: false }).desc("Made by a node graph; a node.asset node reads another asset's take");

export const FRAMED = v.object({
  rate: v.integer({ minimum: 12, maximum: 120 }).desc("Frames a second: the layer's clock").example(24),
  width: v.integer({ minimum: 240, maximum: 4320, multipleOf: 2 }).example(1920),
  height: v.integer({ minimum: 240, maximum: 4320, multipleOf: 2 }).example(1080),
  codec: v.enum(["h264", "hevc", "prores"]).optional().example("h264"),
}, { additionalProperties: false }).desc("Composed: its interior is the uses that name it as their layer");

export const PLACED = v.object({
  layer: v.string().desc("The asset whose interior this use belongs to").example("harbour"),
  name: v.string().desc("Its name among its siblings").example("dawn.0"),
  ref: v.string().desc("The asset it uses").example("dawn"),
  track: v.string({ pattern: `^(${LANES.map(([pattern]) => pattern).join("|")})$` }).desc("Its lane: V1 V2 … pictures, T texts, fx ops and stickers, A1 A2 … sound").example("V1"),
  at: v.integer().desc("Its first frame in the layer; with from, frames from that edge").example(0),
  span: SPAN.desc("What of the ref's take it plays"),
  params: v.record(v.string(), v.any()).optional().desc("An op's use: its own params over the op's"),
  active: v.boolean().desc("false holds it out of the interior").example(true),
  from: FROM.optional(),
  speed: v.number({ minimum: 0.25, maximum: 4 }).optional().desc("It lasts span.duration / speed frames").example(1),
  reversed: v.boolean().optional().desc("It plays its span backwards").example(false),
  volume: v.number({ minimum: 0, maximum: 2 }).optional().desc("1 is the take's own level").example(1),
  crop: CROP.optional(),
  pose: POSE.optional(),
  keys: v.record(v.string(), v.array(KEY)).optional().desc("A number of this use over time, by its name").example({ volume: [{ at: 0, value: 0 }, { at: 12, value: 1 }] }),
}, { additionalProperties: false }).desc("One occurrence of an asset in another asset's time");

export const JOINED = v.object({
  joins: v.array(v.string()).desc("The sibling uses an op holds, by name").example(["dawn.0", "dusk.0"]),
}, { additionalProperties: false }).desc("Worn by an op's use and by no other: the siblings it holds — a crossfade its two shots, a grade its range");

export const DECIDED = v.object({
  target: v.string().desc("The asset or use it speaks over").example("mara"),
  trait: v.record(v.string(), v.record(v.string(), v.any()))
    .desc("Trait to the fields it replaces; what it leaves out stays")
    .example({ HALLUCINATED: { prompt: "mara, grey-haired now, same coat" } }),
}).desc("One opinion, layered over its target in cut order");

export const ANNOTATED = v.object({
  notes: v.array(v.object({ text: v.string().example("the producer wants her older") })),
});

export const SEQUENCED = v.object({
  subject: v.string().desc("The asset this cut renders").example("harbour"),
  sections: v.array(v.object({
    name: v.string().example("casting"),
    decisions: v.array(v.string()).example(["recast-mara"]),
  })),
  off: v.array(v.string()).desc("Decisions held out of the fold").example([]),
}).desc("A subject and its decisions in order, some held off");

export const TAKEN = v.object({
  stamp: v.string().desc("The first 16 hex of the sha-256 over the folded recipe, the interior and every input's stamp").example("9c1e04aa5b02d377"),
  file: v.string().desc("The path the take landed at, as paladin.write.stream answered it").example("takes/dawn-9c1e04aa5b02d377.mp4"),
  id: v.string().optional().desc("The File's id").example("01JF3Q8K2M"),
  seconds: v.number({ minimum: 0 }).optional().example(4),
  rate: v.number({ exclusiveMinimum: 0 }).optional().example(24),
  width: v.integer({ minimum: 1 }).optional().example(1920),
  height: v.integer({ minimum: 1 }).optional().example(1080),
  sounds: v.boolean().optional().desc("Whether it carries sound").example(false),
}).desc("A result as a note on its asset, slugged take.<stamp>: never overwritten, found again by its stamp");

export const MARKED = v.object({
  at: v.integer({ minimum: 0 }).desc("The frame of the asset it speaks at").example(48),
  text: v.string().example("the gull crosses here"),
}).desc("A note on an asset at a frame, slugged mark.<asset>.<at>: in no stamp");

export const PLACED_ABSENT = {
  speed: 1,
  reversed: false,
  volume: 1,
  crop: { x: 0, y: 0, width: 1, height: 1 },
  pose: { x: 0.5, y: 0.5, scale: 1, turn: 0, opacity: 1, blend: "normal" },
  keys: {},
};

export const LOADER = v.object({
  class: v.string().desc("The ComfyUI class that loads a file of this kind").example("LoadImage"),
  input: v.string().desc("The class's input that names the file").example("image"),
}, { additionalProperties: false });

export const COMFY = v.object({
  class: v.string().optional().desc("The ComfyUI class it lowers to").example("WanImageToVideo"),
  loads: v.record(v.string(), LOADER).optional()
    .desc("node.asset's: the loader by its asset's kind, in place of one class")
    .example({ picture: { class: "LoadImage", input: "image" } }),
  widgets: v.array(v.union([v.string(), v.null()]))
    .desc("Its values in ComfyUI's widget order; null a widget it does not keep").example(["seed", "steps"]),
  controls: v.array(v.string())
    .desc("Values that carry a control widget after them in widgets_values").example(["seed"]),
}, { additionalProperties: false }).desc("How a node is lowered to ComfyUI and lifted back");

export const OURS = v.object({
  filters: v.array(v.string()).desc("The ffmpeg filters it needs, held before a run").example(["trim", "setpts"]),
  video: v.union([v.string(), v.null(), v.const(false)])
    .desc("Its picture's filter graph over {value}s; null passes the first input on, false gives none")
    .example("[movie]setpts=PTS/{factor}"),
  audio: v.union([v.string(), v.null(), v.const(false)])
    .desc("Its sound's filter graph; null passes the first input on, false gives none")
    .example("[movie]atempo={factor}"),
  conform: v.union([v.const("first"), v.null()])
    .desc("first: every picture input is scaled to the first's size and rate first").example(null),
}, { additionalProperties: false }).desc("How a node of ours runs on ffmpeg");

export const PORTED = v.object({
  inputs: v.record(v.string(), v.string()).desc("Port name to kind").example({ subject: "image", prompt: "text" }),
  outputs: v.record(v.string(), v.string()).desc("Port name to kind").example({ take: "video" }),
  values: v.record(v.string(), v.any()).desc("Its widgets, as JSON schema").example({ faculty: { type: "string" } }),
  comfy: COMFY.optional(),
  ours: OURS.optional(),
}, { additionalProperties: false }).desc("A node type, worn by a node.* symbol: what it takes, what it gives, what it is set by");

export const TRAITS = {
  SOURCED, HALLUCINATED, PARAMETRIC, GRAPHED, FRAMED, PLACED, JOINED, DECIDED, ANNOTATED, SEQUENCED, TAKEN, MARKED,
};

export const SLUG = v.string({ pattern: "^[a-z0-9]+(?:[-_.][a-z0-9]+)*$" }).desc("A literal's address, unique in the daemon").example("dawn");
export const NAME = v.string().desc("A name for eyes").example("Dawn on the wall");
export const SYMBOLS = v.array(v.string()).optional().desc("Its kind.* source.* op.* symbols, whole").example(["kind.shot"]);
export const UPTO = v.integer({ minimum: 0 }).optional().desc("How many of the cut's decisions are folded; absent, all").example(1);

export const MOVED = {
  at: PLACED.properties.at.optional(),
  track: PLACED.properties.track.optional(),
  span: SPAN.optional(),
  active: PLACED.properties.active.optional(),
  from: v.union([FROM, v.null()]).optional().desc("null counts it from the layer's first frame again").example({ use: "dawn.0", edge: "end" }),
  speed: PLACED.properties.speed,
  reversed: PLACED.properties.reversed,
  volume: PLACED.properties.volume,
  crop: PLACED.properties.crop,
  pose: PLACED.properties.pose,
  keys: PLACED.properties.keys,
};

export const INPUTS = {
  asset: v.object({
    slug: SLUG,
    name: NAME.optional(),
    sourced: SOURCED.optional(),
    hallucinated: HALLUCINATED.optional(),
    parametric: PARAMETRIC.optional(),
    graphed: GRAPHED.optional(),
    framed: FRAMED.optional(),
    symbols: SYMBOLS,
  }, { additionalProperties: false }),
  use: v.object({ ...PLACED.properties, joins: JOINED.properties.joins.optional(), symbols: SYMBOLS }, { additionalProperties: false }),
  move: v.object({ slug: SLUG.example("harbour.dawn.0"), ...MOVED }, { additionalProperties: false }),
  split: v.object({
    slug: SLUG.example("harbour.dawn.0"),
    at: v.integer({ minimum: 1 }).desc("The frame of the layer it is cut at").example(48),
  }, { additionalProperties: false }),
  retime: v.object({ layer: SLUG.example("harbour"), rate: FRAMED.properties.rate }, { additionalProperties: false }),
  decision: v.object({
    slug: SLUG.example("recast-mara"),
    name: NAME.optional(),
    target: DECIDED.properties.target,
    trait: DECIDED.properties.trait,
    notes: ANNOTATED.properties.notes.optional(),
  }, { additionalProperties: false }),
  cut: v.object({
    slug: SLUG.example("harbour-cut"),
    name: NAME.optional(),
    subject: SEQUENCED.properties.subject,
    sections: SEQUENCED.properties.sections.optional(),
    off: SEQUENCED.properties.off.optional(),
  }, { additionalProperties: false }),
  save: v.object({
    target: SLUG.example("mara"),
    trait: DECIDED.properties.trait,
    cut: SLUG.optional().example("harbour-cut"),
    upto: UPTO,
  }, { additionalProperties: false }),
  retract: v.object({ slugs: v.array(SLUG, { minItems: 1 }).example(["harbour.pier.0"]) }, { additionalProperties: false }),
  mark: v.object({ asset: SLUG.example("dawn"), ...MARKED.properties }, { additionalProperties: false }),
  unmark: v.object({ slug: v.string().example("mark.dawn.48") }, { additionalProperties: false }),
  search: v.object({ text: v.string({ minLength: 1 }).example("dawn") }, { additionalProperties: false }),
  plan: v.object({ asset: SLUG.example("harbour"), cut: SLUG.optional().example("harbour-cut"), upto: UPTO }, { additionalProperties: false }),
  touches: v.object({ asset: SLUG.example("harbour"), cut: SLUG.example("harbour-cut"), upto: UPTO }, { additionalProperties: false }),
};

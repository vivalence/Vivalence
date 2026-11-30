import { v } from "@vivalence/typology";

export const KINDS = ["shot", "still", "sticker", "voice", "music"];

export const EVENT = v.object({
  stage: v.enum(["received", "probed", "kept"]).optional().desc("Where the file stands: its bytes landed, its streams read, its take kept").example("probed"),
  refused: v.string().optional().desc("The sentence that ended the intake; the last event, with nothing else").example('[vega] "notes.txt" is no picture, no movie and no sound the intake takes — mp4, mov, webm, m4a, mp3, wav, png, jpg'),
  name: v.string().optional().desc("The name the file came with").example("pier.mp4"),
  path: v.string().optional().desc("Its File's path under the mode's mountpoint").example("intake/pier.d10ff661.mp4"),
  id: v.string().optional().desc("Its File's id: what the media route is asked for").example("01a25912-c3b7-74d4-a5d2-6a2d7aefe7fa"),
  mime: v.string().optional().desc("The media type the File keeps and the media route answers").example("video/mp4"),
  bytes: v.integer({ minimum: 0 }).optional().example(382180),
  kind: v.enum(KINDS).optional().desc("What its streams show it is").example("shot"),
  kinds: v.array(v.enum(KINDS)).optional()
    .desc("Every kind a commit may make of it, the first what it is").example(["still", "sticker"]),
  seconds: v.number({ minimum: 0 }).optional().desc("0 for a picture that stands still").example(4),
  rate: v.number({ exclusiveMinimum: 0 }).optional().example(24),
  width: v.integer({ minimum: 1 }).optional().example(640),
  height: v.integer({ minimum: 1 }).optional().example(360),
  pictures: v.boolean().optional().example(true),
  sounds: v.boolean().optional().example(false),
  alpha: v.boolean().optional().desc("A still that carries an alpha channel").example(false),
  asset: v.string().optional().desc("The asset a brought take was kept for").example("dusk"),
  stamp: v.string().optional().desc("The stamp it was kept at").example("9c1e04aa5b02d377"),
  mark: v.enum(["kept", "stale", "never"]).optional().desc("The asset's mark after the take was kept").example("kept"),
}, { additionalProperties: false }).desc('One event of an intake as it streams. Example: { stage: "probed", name: "pier.mp4", path: "intake/pier.d10ff661.mp4", kind: "shot", seconds: 4, width: 640, height: 360 }');

export const COMMIT = v.object({
  path: v.string().desc('A file the intake received, by the path its events named. Example: "intake/pier.d10ff661.mp4"'),
  slug: v.string().optional().desc('The asset\'s slug; the file\'s name, slugged, when absent. Example: "pier"'),
  name: v.string().optional().desc('Its name; the file\'s own when absent. Example: "Empty pier"'),
  kind: v.enum(KINDS).optional().desc('Which of the kinds its streams allow; the first allowed when absent. Example: "voice"'),
}, { additionalProperties: false });

export const PEAKS = v.object({
  id: v.string().desc("A File's id"),
  buckets: v.integer({ minimum: 1, maximum: 4096 }).desc("How many numbers; each the loudest sample of its slice. Example: 64"),
}, { additionalProperties: false });

export const FRAMES = v.object({
  count: v.integer({ minimum: 1, maximum: 64 }).desc("How many frames side by side. Example: 8"),
  height: v.integer({ minimum: 16, maximum: 720 }).desc("Pixels, each frame's. Example: 90"),
}, { additionalProperties: false });

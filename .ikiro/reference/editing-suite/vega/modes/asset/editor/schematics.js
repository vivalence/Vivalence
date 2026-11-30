import { v } from "@vivalence/typology";

export const NONE = v.object({}).desc("Nothing");

export const LENS = v.object({
  cut: v.string().optional().desc("The lens' cut").example("square"),
  upto: v.integer({ minimum: 0 }).optional().desc("How many of its decisions; absent, all").example(1),
}, { additionalProperties: false }).desc("A lens: a cut and its upto; absent, the literals as they stand");

export const ASSET = v.object({
  asset: v.string().desc("An asset, by its slug").example("reel"),
}, { additionalProperties: false });

export const TAKES = v.object({
  asset: v.string().desc("An asset, by its slug").example("reel-dawn"),
  cut: v.string().optional().desc("The lens' cut, which decides which stamp is kept").example("square"),
  upto: v.integer({ minimum: 0 }).optional().desc("How many of its decisions; absent, all").example(1),
}, { additionalProperties: false });

export const MADE = ["picture", "speech"];

export const WRITE = v.object({
  nature: v.string().desc("The route a write calls").example("/move"),
  input: v.record(v.string(), v.any())
    .desc("What it hands the route").example({ slug: "reel.dusk.0", at: 96 }),
}).desc("One write of a command");

export const ENTRY = v.object({
  words: v.string().desc("The command as the echo printed it").example("/speed 2.00×"),
  writes: v.array(WRITE).desc("The writes it made, in order"),
  back: v.array(WRITE).desc("The writes that put it back, derived from the world before it"),
}).desc("One change of the undo or the redo list");

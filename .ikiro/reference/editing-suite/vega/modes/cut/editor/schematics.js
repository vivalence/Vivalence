import { v } from "@vivalence/typology";

export const CUT = v.object({
  cut: v.string().desc("The cut, by its slug").example("short"),
}, { additionalProperties: false });

export const UPTO = v.object({
  cut: v.string().desc("The cut, by its slug").example("short"),
  upto: v.integer({ minimum: 0 }).optional().desc("How many of its decisions; absent, all").example(1),
}, { additionalProperties: false });

import { v } from "../v.js";

// TODO this file will define the whole signature space: every key a signature carries
// TODO (nature · valence · chord · input · output · yields · feeds · load · rank) and the strip node.

export const Rank = v.enum(["active", "hidden", "void"]);

export const CandidateEnum = v.union([
  v.const("buffer"),
  v.const("literal"),
  v.const("symbol"),
  v.const("mode"),
  v.const("thread"),
  v.const("file"),
  v.const("primer"),
  v.string(),
]);

export const Candidates = v.object(
  {},
  {
    additionalProperties: false,
    patternProperties: {
      "^:[a-z]+$": CandidateEnum,
      "^[a-z]+$": CandidateEnum,
      "^--[a-z]+$": CandidateEnum,
      "^\\*$": CandidateEnum,
    },
  },
);

export const Match = v.object({
  by: v.string().desc("the algorithm that matched").example("prefix"),
  key: v.string().desc("the field it read").example("slug"),
  score: v.number().desc("how strongly, 0 to 1, comparable across algorithms").example(0.9),
  hits: v
    .array(v.array(v.number()))
    .optional()
    .desc("start and end offsets into the value at key; absent when the algorithm points at no characters")
    .example([[0, 3]]),
});

export const Candidate = v.union([
  v.object({
    candidate: v.const("entity"),
    type: v.string().desc("the entity kind").example("buffer"),
    id: v.string().desc("its id").example("01a09010-13aa-778b-bce7-19c38f835337"),
    slug: v.string().optional().desc("what is typed to name it").example("4"),
    reference: v.string().optional().desc("its address").example("/daemon/dewey/mode/teacher/chess"),
    name: v.string().optional().desc("its name, read in the list").example("Octopus garden"),
    description: v.string().optional().desc("what it is").example("Notes on the garden"),
    traits: v.array(v.string()).optional().desc("its trait claims").example(["LABELED"]),
    trait: v.object({}, { additionalProperties: true }).optional().desc("its traits").example({ LABELED: { name: "Octopus garden" } }),
    matched: v.array(Match).desc("why it is in the list; empty before a match ran"),
  }),
  v.object({
    candidate: v.const("signature"),
    type: v.string().desc("the vector it is a leaf of").example("primer"),
    reference: v.string().desc("its path in that vector").example("/tactics/voice"),
    valence: v.string().optional().desc("the leaf's valence").example("the voice the archivist writes in"),
    matched: v.array(Match).desc("why it is in the list; empty before a match ran"),
  }),
  v.object({
    candidate: v.const("member"),
    type: v.string().desc("the parameter whose set it belongs to").example("side"),
    value: v.union([v.string(), v.number(), v.boolean()]).desc("the member").example("left"),
    matched: v.array(Match).desc("why it is in the list; empty before a match ran"),
  }),
]);

export const Found = v.object({
  count: v.number().desc("how many there are in all; the list is cut when it is shorter").example(2),
  candidates: v.array(Candidate),
});

export const Sticker = v.union([
  v.const("buffer"),
  v.const("literal"),
  v.const("symbol"),
  v.const("mode"),
  v.const("primer"),
  v.string(),
]);

import { v } from "../v.js";

// TODO this file will define the whole signature space: every key a signature carries
// TODO (nature · valence · chord · input · output · yields · feeds · load · rank) and the strip node.

export const Rank = v.enum(["active", "hidden", "void"]);

export const Candidate = v.union([
  v.const("buffer"),
  v.const("literal"),
  v.const("symbol"),
  v.const("mode"),
  v.const("thread"),
  v.const("primer"),
  v.string(),
]);

export const Query = v.object(
  {},
  {
    additionalProperties: false,
    patternProperties: {
      "^:[a-z]+$": Candidate,
      "^[a-z]+$": Candidate,
      "^--[a-z]+$": Candidate,
    },
  },
);

export const Sticker = v.union([
  v.const("buffer"),
  v.const("literal"),
  v.const("symbol"),
  v.const("mode"),
  v.const("primer"),
  v.string(),
]);

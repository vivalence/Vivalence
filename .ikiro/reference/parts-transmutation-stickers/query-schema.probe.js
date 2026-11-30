import { v } from "@vivalence/typology";

const Candidate = v.union([
  v.const("buffer"),
  v.const("literal"),
  v.const("symbol"),
  v.const("mode"),
  v.const("thread"),
  v.const("primer"),
  v.string(),
]);

const Query = v.object(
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

const faults = (value) => [...Query.errors(value)].length;
console.log("path step   ", faults({ ":query": "buffer" }));
console.log("key + flag  ", faults({ reference: "mode", "--slug": "mode" }));
console.log("mode's own  ", faults({ ":query": "lesson" }));
console.log("bad key     ", faults({ "/query": "buffer" }));
console.log("bad value   ", faults({ ":query": 3 }));

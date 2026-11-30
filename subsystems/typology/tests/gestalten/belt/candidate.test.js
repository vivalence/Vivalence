import { belt, specimen, v } from "@vivalence/typology";

const entity = (id, slug, name) => ({ candidate: "entity", type: "buffer", id, slug, name, matched: [] });

const HELD = [
  entity("b0", "0", "Octopuses"),
  entity("b1", "1", "Cuttlefish"),
  entity("b2", "4", "Octopus garden"),
  { candidate: "signature", type: "primer", reference: "/tactics/voice", valence: "the voice", matched: [] },
  { candidate: "member", type: "side", value: "left", matched: [] },
];

const SELECTED = [
  ["4", ["b2"], [{ by: "exact", key: "slug", score: 1, hits: [[0, 1]] }]],
  ["oct", ["b0", "b2"], [{ by: "prefix", key: "name", score: 0.9, hits: [[0, 3]] }]],
  ["0,4", ["b0", "b2"], [{ by: "exact", key: "slug", score: 1, hits: [[0, 1]] }]],
  ["0:2", ["b0", "b1"], [{ by: "range", key: "position", score: 1 }]],
  ["-1", [undefined], [{ by: "position", key: "position", score: 1 }]],
  ["cuttle,0", ["b1", "b0"], [{ by: "prefix", key: "name", score: 0.9, hits: [[0, 6]] }]],
  ["zzz", [], undefined],
];

specimen.describe("belt.candidate — one match for the list and for the sticker", () => {
  for (const [typed, ids, first] of SELECTED)
    specimen.it(`"${typed}" selects ${JSON.stringify(ids)}`, () => {
      const selected = belt.candidate.select(HELD, typed);
      specimen.expect(selected.map((candidate) => candidate.id)).toEqual(ids);
      if (first !== undefined) specimen.expect(selected[0].matched).toEqual(first);
      specimen.expect([...v.faults(v.primitives.signatures.Found, { count: selected.length, candidates: selected })]).toEqual([]);
    });

  specimen.it("an empty text keeps every candidate, unmatched", () => {
    specimen.expect(belt.candidate.matching(HELD, "")).toEqual(HELD);
  });

  specimen.it("a signature is matched on its reference and its valence, a member on its value", () => {
    const [voice] = belt.candidate.matching(HELD, "voi");
    specimen.expect(voice.matched.map((match) => [match.by, match.key])).toEqual([["substring", "reference"], ["substring", "valence"]]);
    const [left] = belt.candidate.matching(HELD, "left");
    specimen.expect(left.matched).toEqual([{ by: "exact", key: "value", score: 1, hits: [[0, 4]] }]);
  });

  specimen.it("the best score sorts first", () => {
    specimen.expect(belt.candidate.matching(HELD, "o").map((candidate) => candidate.matched[0].by)[0]).toBe("prefix");
  });

  specimen.it("source is not mutated", () => {
    specimen.expect(HELD.every((candidate) => candidate.matched.length === 0)).toBe(true);
  });

  specimen.it("an entity without an id faults", () => {
    const faults = [...v.faults(v.primitives.signatures.Candidate, { candidate: "entity", type: "mode", matched: [] })];
    specimen.expect(faults.length > 0).toBe(true);
  });
});

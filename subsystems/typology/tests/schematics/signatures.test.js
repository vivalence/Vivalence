import { specimen, v } from "@vivalence/typology";

const { CandidateEnum, Candidates, Sticker } = v.primitives.signatures;

const faults = (schema, value) => [...v.faults(schema, value)];

const SPELLED = [
  [{ ":buffer": "buffer" }, true],
  [{ reference: "mode" }, true],
  [{ "--slug": "mode" }, true],
  [{ reference: "mode", "--slug": "mode", ":buffer": "buffer" }, true],
  [{ reference: "lesson/of/a/mode" }, true],
  [{}, true],
  [{ "/candidates": "buffer" }, false],
  [{ Reference: "mode" }, false],
  [{ "-slug": "mode" }, false],
  [{ "::buffer": "buffer" }, false],
  [{ reference: 3 }, false],
  [{ reference: ["mode"] }, false],
];

specimen.describe("Candidates — a parameter as typed, mapped to a completer", () => {
  for (const [candidates, passes] of SPELLED)
    specimen.it(`${JSON.stringify(candidates)} ${passes ? "passes" : "faults"}`, () => {
      specimen.expect(faults(Candidates, candidates).length === 0).toBe(passes);
    });
});

specimen.describe("CandidateEnum · Sticker — open sets of natures", () => {
  specimen.it("a nature of a mode's own passes beside the named ones", () => {
    for (const nature of ["buffer", "literal", "symbol", "mode", "primer", "lesson"]) {
      specimen.expect(faults(CandidateEnum, nature)).toEqual([]);
      specimen.expect(faults(Sticker, nature)).toEqual([]);
    }
  });

  specimen.it("what is not a nature faults", () => {
    for (const value of [3, null, ["buffer"], { nature: "buffer" }]) {
      specimen.expect(faults(CandidateEnum, value).length > 0).toBe(true);
      specimen.expect(faults(Sticker, value).length > 0).toBe(true);
    }
  });
});

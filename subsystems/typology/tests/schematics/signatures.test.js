import { specimen, v } from "@vivalence/typology";

const { Candidate, Query, Sticker } = v.primitives.signatures;

const faults = (schema, value) => [...v.faults(schema, value)];

const SPELLED = [
  [{ ":query": "buffer" }, true],
  [{ reference: "mode" }, true],
  [{ "--slug": "mode" }, true],
  [{ reference: "mode", "--slug": "mode", ":query": "buffer" }, true],
  [{ reference: "lesson/of/a/mode" }, true],
  [{}, true],
  [{ "/query": "buffer" }, false],
  [{ Reference: "mode" }, false],
  [{ "-slug": "mode" }, false],
  [{ "::query": "buffer" }, false],
  [{ reference: 3 }, false],
  [{ reference: ["mode"] }, false],
];

specimen.describe("Query — a parameter as typed, mapped to a completer", () => {
  for (const [query, passes] of SPELLED)
    specimen.it(`${JSON.stringify(query)} ${passes ? "passes" : "faults"}`, () => {
      specimen.expect(faults(Query, query).length === 0).toBe(passes);
    });
});

specimen.describe("Candidate · Sticker — open sets of natures", () => {
  specimen.it("a nature of a mode's own passes beside the named ones", () => {
    for (const nature of ["buffer", "literal", "symbol", "mode", "primer", "lesson"]) {
      specimen.expect(faults(Candidate, nature)).toEqual([]);
      specimen.expect(faults(Sticker, nature)).toEqual([]);
    }
  });

  specimen.it("what is not a nature faults", () => {
    for (const value of [3, null, ["buffer"], { nature: "buffer" }]) {
      specimen.expect(faults(Candidate, value).length > 0).toBe(true);
      specimen.expect(faults(Sticker, value).length > 0).toBe(true);
    }
  });
});

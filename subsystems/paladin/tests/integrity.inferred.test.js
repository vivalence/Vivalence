import { specimen } from "@vivalence/typology";
import { INFERRED, probe, RULES } from "../prototypes/integrity.js";

const module = (traits) => ({ manifest: { slug: "probe", type: "teacher", traits }, tools: {} });
const folded = (traits) => probe(RULES)(module(traits), { fault: () => {} }).manifest.traits;

specimen.describe("paladin integrity — a trait another trait implies is completed on the manifest", () => {
  specimen.it("EMBEDDING is inferred from the harness and from the conversation, under their retired names too", () => {
    specimen.expect(INFERRED.EMBEDDING).toEqual(["HARNESS", "HARNESSED", "CONVERSATION", "CONVERSATIONAL"]);
    for (const bearer of INFERRED.EMBEDDING) specimen.expect(folded([bearer])).toEqual([bearer, "EMBEDDING"]);
  });

  specimen.it("worn once: both bearers, or already declared, add nothing more", () => {
    specimen.expect(folded(["CONVERSATION", "HARNESS", "TOOLING"])).toEqual(["CONVERSATION", "HARNESS", "TOOLING", "EMBEDDING"]);
    specimen.expect(folded(["EMBEDDING", "HARNESS"])).toEqual(["EMBEDDING", "HARNESS"]);
  });

  specimen.it("a module with neither bearer is left as it is", () => {
    specimen.expect(folded(["TOOLING"])).toEqual(["TOOLING"]);
    specimen.expect(folded([])).toEqual([]);
  });

  specimen.it("source is not mutated", () => {
    const given = module(["HARNESS"]);
    const before = JSON.stringify(given);
    probe(RULES)(given, { fault: () => {} });
    specimen.expect(JSON.stringify(given)).toBe(before);
  });
});

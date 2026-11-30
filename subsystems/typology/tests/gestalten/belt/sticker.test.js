import { belt, specimen } from "@vivalence/typology";

const STUCK = [
  ["look at @buffer/oct please", [{ from: 8, to: 19, nature: "buffer/oct" }]],
  ["@buffer/0,4 and @primer/tactics/voice.", [
    { from: 0, to: 11, nature: "buffer/0,4" },
    { from: 16, to: 38, nature: "primer/tactics/voice" },
  ]],
  ["@buffer/", [{ from: 0, to: 8, nature: "buffer" }]],
  ["@buffer/0, then", [{ from: 0, to: 10, nature: "buffer/0" }]],
  ["mail me at a@b.c", []],
];

specimen.describe("belt.sticker.stuck — the stickers of a text, where each stands and the nature it dispatches", () => {
  for (const [text, stuck] of STUCK)
    specimen.it(JSON.stringify(text), () => {
      specimen.expect(belt.sticker.stuck(text)).toEqual(stuck);
    });

  specimen.it("source is not mutated", () => {
    const text = "@buffer/0,4";
    belt.sticker.stuck(text);
    specimen.expect(text).toBe("@buffer/0,4");
  });
});

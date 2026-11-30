import { belt, specimen } from "@vivalence/typology";

const ENCLOSED = [
  [["note", { id: "n1", slug: "garden" }, "the octopus hides at noon"], '<note id="n1" slug="garden">\nthe octopus hides at noon\n</note>'],
  [["buffer", { id: "b1", index: 0 }, { run: { waypoint: 0 } }], '<buffer id="b1" index="0">\n{"run":{"waypoint":0}}\n</buffer>'],
  [["buffer", { id: "b1" }, {}], '<buffer id="b1">\n{}\n</buffer>'],
  [["mode", { slug: "dewey", version: null, name: undefined }, { traits: [] }], '<mode slug="dewey">\n{"traits":[]}\n</mode>'],
  [["file", { path: 'a "b" & c.md' }, "x"], '<file path="a &quot;b&quot; &amp; c.md">\nx\n</file>'],
];

specimen.describe("belt.envelope.enclosed — a thing as a model reads it: a tag, its identity, text or JSON inside", () => {
  for (const [given, text] of ENCLOSED)
    specimen.it(`${given[0]} ${JSON.stringify(given[1])}`, () => {
      const identity = structuredClone(given[1]);
      specimen.expect(belt.envelope.enclosed(...given)).toBe(text);
      specimen.expect(given[1]).toEqual(identity);
    });
});

import { shape, v, Vector } from "@vivalence/typology";
const seat = new Vector().open(
  { nature: "/seat", valence: "x", input: v.object({ id: v.string({ space: "thread", label: "id" }).desc("a thread") }) },
  () => 1,
);
const sticker = new Vector().open(
  { nature: "/buffer", valence: "x", input: v.object({ query: v.string({ space: "buffer", label: "trait.LABELED.name" }).desc("a buffer") }) },
  () => 1,
);
console.log(JSON.stringify(shape.strip(seat)));
console.log(JSON.stringify(shape.strip(sticker)));

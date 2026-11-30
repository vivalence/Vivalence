import { shape, Signal, steer, v, Vector } from "@vivalence/typology";

const candidates = new Vector()
  .open("buffer", () => ({ complete: true, candidates: [{ label: "Octopuses", value: "b0" }] }))
  .open("mode", () => ({ complete: true, candidates: [{ label: "nvim", value: "/runtime/mode/editor/nvim" }] }));

const vector = new Vector()
  .open(
    { nature: "/buffer/:query", valence: "a buffer of this thread", query: { ":query": "buffer" } },
    (ctx) => ctx.params.query,
  )
  .open(
    {
      nature: "/mode",
      valence: "move the thread",
      input: v.object({ reference: v.string(), slug: v.string().optional() }),
      query: { reference: "mode", "--slug": "mode" },
    },
    () => 1,
  );

const [, , steps] = steer.dispatch.traverse(vector, new Signal("/buffer/b0"));
console.log("on the live pattern:", JSON.stringify(steps.at(-1).query));
console.log("default strip:", JSON.stringify(shape.strip(vector).branches.buffer.branches[":query"].effect));
const plucked = shape.strip(vector, (pattern) => ({ valence: pattern.valence, input: pattern.input, query: pattern.query }));
const wire = JSON.parse(JSON.stringify(plucked));
console.log("with query plucked:", JSON.stringify(wire.branches.buffer.branches[":query"].effect));
console.log("                    ", JSON.stringify(wire.branches.mode.effect.query));
const answer = await steer.dispatch.execute(candidates, { typed: "oct" }, new Signal(wire.branches.buffer.branches[":query"].effect.query[":query"]));
console.log("resolved:", JSON.stringify(answer.candidates));

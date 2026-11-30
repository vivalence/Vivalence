import { shape, Signal, steer, v, Vector } from "@vivalence/typology";
import { match } from "../../../systems/ghost/gestalten/belt/catalog.js";

const candidates = new Vector().open("/buffer", (ctx) => ({
  complete: true,
  candidates: ctx.thread.buffers.map((buffer) => ({ label: buffer.name, value: buffer.id })),
}));

const stickers = new Vector().open(
  {
    nature: "/buffer/:query",
    valence: "a buffer of this thread",
    input: v.object({ query: v.string({ candidates: "/buffer" }) }),
  },
  (ctx) => ctx.params.query,
);

const die = { thread: { buffers: [{ id: "b0", name: "Octopuses" }, { id: "b1", name: "Cuttlefish" }, { id: "b2", name: "Octopus garden" }] } };

const STEPPED = [
  [(node, word) => word in node.branches, (node, word) => [node.branches[word], null]],
  [(node) => Object.keys(node.branches).some((key) => key.startsWith(":")), (node) => {
    const key = Object.keys(node.branches).find((held) => held.startsWith(":"));
    return [node.branches[key], key.slice(1)];
  }],
  [() => true, () => [null, null]],
];

const offered = async (stripped, draft) => {
  const words = draft.split("/").filter((word, index) => index > 0);
  const [node, name] = words.reduce(
    ([held], word) => (held === null ? [null, null] : STEPPED.find(([test]) => test(held, word))[1](held, word)),
    [stripped, null],
  );
  if (node === null || name === null) return null;
  const property = node.effect.input.properties[name];
  if (!("candidates" in property)) return null;
  const typed = words.at(-1);
  const answer = await steer.dispatch.execute(candidates, { ...die, typed }, new Signal(property.candidates));
  return answer.candidates.filter((candidate) => match(typed, candidate.label) !== null);
};

const wire = JSON.parse(JSON.stringify(shape.strip(stickers)));
console.log(JSON.stringify(wire));
console.log("/buffer/octo ", JSON.stringify(await offered(wire, "/buffer/octo")));
console.log("/buffer/     ", JSON.stringify(await offered(wire, "/buffer/")));
console.log("/buffer      ", JSON.stringify(await offered(wire, "/buffer")));
console.log("/ghost/x     ", JSON.stringify(await offered(wire, "/ghost/x")));
const picked = await steer.dispatch.traverse(stickers, new Signal("/buffer/b2"));
console.log("picked value dispatches:", picked[0] !== null);

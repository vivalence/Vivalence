import { shape, Signal, steer, v, Vector } from "@vivalence/typology";
import { match } from "../../../systems/ghost/gestalten/belt/catalog.js";

const candidates = new Vector()
  .open("/buffer", (ctx) => ({
    complete: true,
    candidates: ctx.thread.buffers.map((buffer) => ({ label: buffer.name, value: buffer.id })),
  }))
  .open("/mode", (ctx) => ({
    complete: true,
    candidates: ctx.modes.map((mode) => ({ label: mode, value: mode })),
  }));

const stickers = new Vector().open(
  { nature: "buffer", valence: "current buffer", input: v.object({ buffer: v.string({ candidates: "/buffer" }) }) },
  () => 1,
);
const commands = new Vector().open(
  { nature: "/mode", valence: "move the thread", input: v.object({ reference: v.string({ candidates: "/mode" }) }) },
  () => 1,
);

const die = {
  thread: { buffers: [{ id: "b0", name: "Octopuses" }, { id: "b1", name: "Cuttlefish" }, { id: "b2", name: "Octopus garden" }] },
  modes: ["/daemon/chess/mode/teacher/memo", "/runtime/mode/editor/nvim"],
};

const offered = async (stripped, nature, position, typed) => {
  const property = Object.values(stripped.branches[nature].effect.input.properties)[position];
  if (!("candidates" in property)) return null;
  const answer = await steer.dispatch.execute(candidates, { ...die, typed }, new Signal(property.candidates));
  return answer.candidates.filter((candidate) => match(typed, candidate.label) !== null);
};

const wire = (vector) => JSON.parse(JSON.stringify(shape.strip(vector)));
console.log(JSON.stringify(await offered(wire(stickers), "buffer", 0, "octo")));
console.log(JSON.stringify(await offered(wire(commands), "mode", 0, "nvim")));
console.log(JSON.stringify(await offered(wire(new Vector().open({ nature: "/say", input: v.object({ text: v.string() }) }, () => 1)), "say", 0, "x")));

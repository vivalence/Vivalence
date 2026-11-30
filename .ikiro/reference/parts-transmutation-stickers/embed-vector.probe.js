import { Signal, steer, Vector } from "@vivalence/typology";

const DISK = { f1: { mime: "image/png", data: "iVBORw0KGgo=" } };

const embedded = new Vector()
  .open({ nature: "file", valence: "a file pointer, as the part its mime carries" }, (ctx) => ({
    type: "image",
    ...DISK[ctx.part.file],
  }))
  .open({ nature: "buffer", valence: "a buffer of the turn, as text" }, (ctx) => ({
    type: "text",
    text: `[buffer ${ctx.part.buffer.slug}]\n${ctx.part.buffer.data.text}`,
  }))
  .open({ nature: "note", valence: "a note of the turn, as text" }, (ctx) => ({
    type: "text",
    text: `[note]\n${ctx.part.note.text}`,
  }))
  .open({ nature: "*", valence: "a part a message already takes" }, (ctx) => ctx.part);

const parsed = (turn) => [
  ...turn.parts,
  ...turn.buffers.map((buffer) => ({ type: "buffer", buffer })),
  ...turn.notes.map((note) => ({ type: "note", note })),
];

const embed = (vector, ctx) => async (turn) => ({
  role: turn.role,
  parts: (
    await Promise.all(
      parsed(turn).map((part) => steer.dispatch.execute(vector, { ...ctx, part }, new Signal(part.type))),
    )
  ).flat(),
  meta: turn.meta,
});

const turn = {
  role: "user",
  parts: [
    { type: "text", text: "why does @buffer fail?" },
    { type: "file", file: "f1" },
    { type: "tool_result", id: "c1", product: { total: 0 } },
  ],
  meta: null,
  buffers: [{ slug: "a.js", mime: "text/javascript", data: { text: "const a = 1;" } }],
  notes: [{ text: "a was renamed yesterday" }],
};

const before = JSON.stringify(turn);
console.log("message ", JSON.stringify((await embed(embedded, {})(turn)).parts));

const dojo = new Vector().open({ nature: "buffer", valence: "a dojo session" }, (ctx) => ({
  type: "text",
  text: `Dojo session on ${ctx.part.buffer.slug}`,
}));
const moded = new Vector().graft(embedded).graft(dojo);
console.log("a mode's ", JSON.stringify((await embed(moded, {})(turn)).parts.map((part) => part.text ?? part.type)));
console.log("source is not mutated:", before === JSON.stringify(turn));

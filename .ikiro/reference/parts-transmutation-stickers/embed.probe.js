const parsed = (turn) => [
  ...turn.parts,
  ...turn.buffers.map((buffer) => ({ type: "buffer", buffer })),
  ...turn.notes.map((note) => ({ type: "note", note })),
];

const embed = (cases) => async (turn) => ({
  role: turn.role,
  parts: (
    await Promise.all(
      parsed(turn).map((part) => cases.find(([applies]) => applies(part))[1](part)),
    )
  ).flat(),
  meta: turn.meta,
});

const DISK = { f1: { mime: "image/png", data: "iVBORw0KGgo=" } };

const EMBEDDED = [
  [(part) => part.type === "file", async (part) => ({ type: "image", ...DISK[part.file] })],
  [
    (part) => part.type === "buffer",
    async (part) => ({ type: "text", text: `[buffer ${part.buffer.slug}]\n${part.buffer.data.text}` }),
  ],
  [(part) => part.type === "note", async (part) => ({ type: "text", text: `[note]\n${part.note.text}` })],
  [() => true, (part) => part],
];

const turn = {
  role: "user",
  parts: [{ type: "text", text: "why does @buffer fail?" }, { type: "file", file: "f1" }],
  meta: null,
  buffers: [{ slug: "a.js", data: { text: "const a = 1;" } }],
  notes: [{ text: "a was renamed yesterday" }],
};

const before = JSON.stringify(turn);
console.log("parsed  ", JSON.stringify(parsed(turn).map((part) => part.type)));
console.log("message ", JSON.stringify((await embed(EMBEDDED)(turn)).parts));
console.log("source is not mutated:", before === JSON.stringify(turn));

import { Signal, steer, Vector } from "@vivalence/typology";

const stickers = new Vector()
  .open({ nature: "buffer", valence: "current buffer" }, (ctx) => {
    ctx.turn.buffers.push(ctx.terminal.buffer);
  })
  .open({ nature: "buffer/selection", valence: "the selection in the current buffer" }, (ctx) => {
    ctx.turn.parts.push({ text: ctx.terminal.buffer.data.selection });
  });

const terminal = { buffer: { id: "01JQ", data: { selection: "const a = 1;" } } };
for (const typed of ["buffer", "buffer/selection", "nothing"]) {
  const ctx = { terminal, turn: { buffers: [], parts: [] } };
  try {
    await steer.dispatch.execute(stickers, ctx, new Signal(typed));
    console.log(`@${typed}`, JSON.stringify(ctx.turn));
  } catch (error) {
    console.log(`@${typed}`, "THROWS", error.constructor.name, error.message);
  }
}

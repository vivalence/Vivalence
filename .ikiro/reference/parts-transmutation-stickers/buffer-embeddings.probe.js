import { encodeBase64 } from "@std/encoding/base64";
import { belt, Signal, steer, Vector } from "@vivalence/typology";

const [stored] = JSON.parse(await Deno.readTextFile(Deno.args[0]));
const files = JSON.parse(await Deno.readTextFile(Deno.args[1]));
const buffer = {
  ...stored,
  data: JSON.parse(stored.data),
  traits: JSON.parse(stored.traits),
  trait: JSON.parse(stored.trait),
  files,
};

const handed = (ctx) => async (part) => {
  const file = ctx.files.find((held) => held.id === part.file);
  return { type: "image", mime: file.mime, data: encodeBase64(await Deno.readFile(file.mount)), file: file.id };
};

const pointed = new Vector().open("buffer", (ctx) => ({
  type: "text",
  text: belt.hallucinate.speak({ buffer: [ctx.part.buffer] }),
}));

const whole = new Vector().open("buffer", async (ctx) => [
  {
    type: "text",
    text:
      `<buffer id="${ctx.part.buffer.id}" index="${ctx.part.buffer.index}" ` +
      `name="${ctx.part.buffer.trait.LABELED.name}" mime="${ctx.part.buffer.mime}">\n` +
      `${JSON.stringify(ctx.part.buffer.data, null, 2)}\n</buffer>`,
  },
  ...(await Promise.all(ctx.part.buffer.files.map((file) => handed(ctx)({ type: "file", file: file.id })))),
]);

const spelled = new Vector()
  .open("application/json", (ctx) => ({
    type: "text",
    text: belt.hallucinate.speak({ buffer: [ctx.part.buffer] }),
  }))
  .open("*", (ctx) => ({ type: "text", text: belt.hallucinate.speak({ buffer: [ctx.part.buffer] }) }));

const darkroom = new Vector().open("application/json", (ctx) => ({
  type: "text",
  text:
    `[buffer ${ctx.part.buffer.index} · ${ctx.part.buffer.trait.LABELED.name} · ${ctx.part.buffer.id}]\n` +
    ctx.part.buffer.data.pictures.map((picture) => `picture ${picture.file} · ${picture.model} · ${picture.prompt}`).join("\n"),
}));

const owned = new Vector().open("buffer", (ctx) =>
  steer.dispatch.execute(ctx.mode.embedders, ctx, new Signal(ctx.part.buffer.mime)),
);

const ctx = { files, mode: { embedders: new Vector().graft(spelled).graft(darkroom) } };
const VERSIONS = { pointed, whole, owned };

for (const [name, vector] of Object.entries(VERSIONS)) {
  const parts = [await steer.dispatch.execute(vector, { ...ctx, part: { type: "buffer", buffer } }, new Signal("buffer"))].flat();
  console.log(`\n── ${name}: ${parts.length} part(s), ${JSON.stringify(parts).length} chars`);
  for (const part of parts) console.log(JSON.stringify("data" in part ? { ...part, data: `${part.data.slice(0, 24)}… (${part.data.length} chars)` } : part, null, 2));
}

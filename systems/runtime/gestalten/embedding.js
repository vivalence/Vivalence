import { encodeBase64 } from "@std/encoding/base64";
import paladin from "@vivalence/paladin";
import { belt, mime, shape, Vector } from "@vivalence/typology";
import { present } from "./present.js";
import * as reference from "./reference/index.js";

const inline = (kind) => (file, bytes) => ({
  type: kind,
  mime: file.mime,
  data: encodeBase64(bytes),
  file: file.id,
});

const spelled = (file, bytes) => ({
  type: "text",
  text: belt.envelope.enclosed(
    "file",
    { id: file.id, path: file.path, mime: file.mime },
    new TextDecoder().decode(bytes),
  ),
  file: file.id,
});

const HANDED = [
  [(type) => type.startsWith("image/"), inline("image")],
  [(type) => type.startsWith("audio/"), inline("audio")],
  [(type) => type.startsWith("video/"), inline("video")],
  [(type) => type === "application/pdf", inline("document")],
  [(type) => type.startsWith("text/") || type === mime.json, spelled],
];

export const handed = (ctx) => async (part) => {
  const file = await ctx.entities.file.findOneOrFail({ id: part.file, threads: ctx.thread.id });
  const found = HANDED.find(([carries]) => carries(file.mime));
  if (!found) throw new Error(`[harness] no part carries '${file.mime}': ${file.path}`);
  return found[1](file, await paladin.read.bytes(file.mount));
};

export const embedding = new Vector()
  .open("file", (ctx) => handed(ctx)(ctx.part))
  .open("buffer", (ctx) => ({
    type: "text",
    text: belt.envelope.enclosed(
      "buffer",
      {
        id: ctx.part.buffer.id,
        index: ctx.part.buffer.index,
        name: ctx.part.buffer.trait.LABELED.name,
        mime: ctx.part.buffer.mime,
      },
      ctx.part.buffer.data,
    ),
  }))
  .open("literal", (ctx) => ({
    type: "text",
    text: belt.envelope.enclosed(
      "literal",
      { id: ctx.part.literal.id, slug: ctx.part.literal.slug, ontology: ctx.part.literal.ontology },
      { symbol: ctx.part.literal.symbol, trait: ctx.part.literal.trait },
    ),
  }))
  .open("symbol", (ctx) => ({
    type: "text",
    text: belt.envelope.enclosed(
      "symbol",
      { id: ctx.part.symbol.id, slug: ctx.part.symbol.slug },
      ctx.part.symbol.trait,
    ),
  }))
  .open("note", (ctx) => ({
    type: "text",
    text: belt.envelope.enclosed(
      "note",
      { id: ctx.part.note.id, slug: ctx.part.note.slug },
      ctx.part.note.trait,
    ),
  }))
  .open("mode", async (ctx) => {
    const held = reference.modes(ctx).find((entry) => entry.mode.id === ctx.part.mode);
    if (!held) throw new Error(`[harness] no live mode holds the entity ${ctx.part.mode}`);
    return {
      type: "text",
      text: belt.envelope.enclosed(
        "mode",
        {
          id: held.mode.id,
          type: held.mode.manifest.type,
          slug: held.mode.manifest.slug,
          name: held.mode.manifest.name,
          version: held.mode.manifest.version,
          description: held.mode.manifest.description,
        },
        await present(ctx, held.mode),
      ),
    };
  })
  .open("thread", async (ctx) => {
    const thread = await ctx.entities.thread.findOneOrFail({ id: ctx.part.thread });
    return {
      type: "text",
      text: belt.envelope.enclosed(
        "thread",
        { id: thread.id, name: thread.trait.LABELED.name, phase: thread.phase, buffers: thread.counter },
        thread.trait,
      ),
    };
  })
  .open("primer", async (ctx) => {
    const loaded = new Vector();
    for (const entry of reference.found(ctx, ctx.part.reference, (held) => held.primer))
      reference.section(ctx, loaded, entry, "eager");
    const [node] = shape.primer.nodes(loaded);
    if (!node) throw new Error(`[harness] no primer at ${ctx.part.reference}`);
    return {
      type: "text",
      text: belt.envelope.enclosed(
        "primer",
        { path: ctx.part.reference, valence: node.valence },
        await shape.primer.read(loaded, node.nature, ctx),
      ),
    };
  })
  .open("tool", (ctx) => {
    const [entry] = reference.found(ctx, ctx.part.reference);
    if (!entry) throw new Error(`[harness] no tool at ${ctx.part.reference}`);
    return {
      type: "text",
      text: belt.envelope.enclosed(
        "tool",
        { path: entry.reference, valence: entry.pattern.valence },
        entry.pattern.input,
      ),
    };
  })
  .open("*", (ctx) => ctx.part);

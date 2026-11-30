import { belt, Path, shape, Signal, steer, Vector } from "@vivalence/typology";
import { gestalten } from "@vivalence/runtime";

const francesca = {
  manifest: { type: "teacher", slug: "francesca" },
  tools: new Vector().open({ nature: "/drill", valence: "Deals a drill.", input: { type: "object", properties: { verb: { type: "string" } } } }, () => ({ output: {} })),
  primer: new Vector()
    .open({ nature: "role", valence: "who she is" }, "You are Francesca.")
    .open({ nature: "grammar", valence: "her grammar notes", load: "lazy" }, "Passato prossimo first."),
};
const education = { reference: new Path("/daemon/education"), modes: { teacher: { francesca } } };
const runtime = { reference: new Path("/runtime/runtime"), modes: {}, daemons: { education } };
const ctx = {
  runtime,
  daemon: education,
  reference: education.reference,
  mode: francesca,
  thread: { trait: { HARNESSED: { slugging: "deep" } } },
};

const embedded = new Vector()
  .open("primer", async (ctx) => {
    const loaded = new Vector();
    for (const entry of gestalten.reference.found(ctx, ctx.part.reference, (held) => held.primer))
      gestalten.reference.section(ctx, loaded, entry, "eager");
    const [node] = shape.primer.nodes(loaded);
    return {
      type: "text",
      text: belt.envelope.enclosed(
        "primer",
        { path: ctx.part.reference, valence: node.valence, load: node.load },
        await shape.primer.read(loaded, node.nature, ctx),
      ),
    };
  })
  .open("tool", (ctx) => {
    const [entry] = gestalten.reference.found(ctx, ctx.part.reference);
    return {
      type: "text",
      text: belt.envelope.enclosed("tool", { path: entry.reference, valence: entry.pattern.valence }, entry.pattern.input),
    };
  });

const PARTS = [
  { type: "primer", reference: "/daemon/education/mode/teacher/francesca/role" },
  { type: "primer", reference: "/daemon/education/mode/teacher/francesca/grammar" },
  { type: "tool", reference: "/daemon/education/mode/teacher/francesca/drill" },
];

for (const part of PARTS)
  try {
    const got = await steer.dispatch.execute(embedded, { ...ctx, part }, new Signal(part.type));
    console.log(`── ${part.type} ${part.reference}\n${got.text}\n`);
  } catch (fault) {
    console.log(`── ${part.type} ${part.reference}\nTHREW ${fault.message}\n${String(fault.stack).split("\n").slice(1, 4).join("\n")}\n`);
  }

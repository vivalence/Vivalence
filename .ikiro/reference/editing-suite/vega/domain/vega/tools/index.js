import { Vector } from "@vivalence/typology";
import { INPUTS } from "../schematics.js";
import { through } from "./through.js";

export const tools = new Vector()
  .open(
    {
      nature: "/asset",
      valence: 'Create or recast an asset — one recipe: sourced, hallucinated, parametric, graphed or framed. To change one inside a cut, write a decision instead. Example: { slug: "dawn", name: "Dawn on the wall", hallucinated: { faculty: "google/veo-3.1", prompt: "mara walks the harbour wall at dawn", references: [{ asset: "mara", role: "subject" }], settings: { seconds: 4 } } }',
      input: INPUTS.asset,
    },
    through("/asset"),
  )
  .open(
    {
      nature: "/use",
      valence: 'Place an asset on a FRAMED asset\'s timeline. Read the [Screen] for real slugs and frames. Example: { layer: "harbour", name: "pier.0", ref: "pier", track: "V1", at: 192, span: { start: 0, duration: 96 }, active: true }',
      input: INPUTS.use,
    },
    through("/use"),
  )
  .open(
    {
      nature: "/move",
      valence: 'Move or trim a use. Example: { slug: "harbour.dusk.0", at: 104 }',
      input: INPUTS.move,
    },
    through("/move"),
  )
  .open(
    {
      nature: "/split",
      valence: 'Cut a use in two at a frame of its layer; the second half is a new use of the same ref that follows the first. Example: { slug: "harbour.dawn.0", at: 48 }',
      input: INPUTS.split,
    },
    through("/split"),
  )
  .open(
    {
      nature: "/retime",
      valence: "Set a FRAMED asset's rate; every use of it is re-counted in the same write. Example: { layer: \"harbour\", rate: 30 }",
      input: INPUTS.retime,
    },
    through("/retime"),
  )
  .open(
    {
      nature: "/decision",
      valence: 'Write a decision over an asset or a use; sequence it into a cut with vega_cut. Example: { slug: "dawn-warmer", target: "dawn", trait: { HALLUCINATED: { prompt: "mara walks the harbour wall at dawn, golden" } } }',
      input: INPUTS.decision,
    },
    through("/decision"),
  )
  .open(
    {
      nature: "/save",
      valence: 'Change fields of an asset or a use the way the operator\'s editor does: under the lens on the [Screen] each field is written at its owner — the decision that replaces it, else the literal. Example: { target: "mara", trait: { HALLUCINATED: { prompt: "mara, 50s, same coat" } }, cut: "harbour-cut", upto: 2 }',
      input: INPUTS.save,
    },
    async (ctx) => {
      const written = await ctx.call["/save"]({ user: ctx.user, mode: ctx.mode, thread: ctx.thread, input: ctx.input });
      return { message: `written at ${written.map((literal) => literal.slug).join(", ")}`, entities: { literal: written }, object: { owners: written.map((literal) => literal.slug) } };
    },
  )
  .open(
    {
      nature: "/cut",
      valence: 'Set a cut\'s sections or its held-off decisions, whole. Example: { slug: "harbour-cut", subject: "harbour", off: ["recast-mara"] }',
      input: INPUTS.cut,
    },
    through("/cut"),
  )
  .open(
    {
      nature: "/plan",
      valence: 'What an asset is made from, inputs first: each asset it reaches, * where no take of its stamp is kept. Read it before you render; every starred hallucination costs. With a cut, after its decisions up to upto. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: INPUTS.plan,
    },
    async (ctx) => {
      const plan = await ctx.call["/plan"]({ user: ctx.user, mode: ctx.mode, thread: ctx.thread, input: ctx.input });
      return { message: plan.map((one) => `${one.asset}${one.mark === "kept" ? "" : "*"}`).join(" "), object: { plan } };
    },
  )
  .open(
    {
      nature: "/render",
      valence: 'Queue the starred takes of an asset. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: INPUTS.plan,
    },
    async (ctx) => {
      const queued = await ctx.call["/render"]({ user: ctx.user, mode: ctx.mode, thread: ctx.thread, input: ctx.input });
      return { message: `${queued.queued} takes queued`, object: queued };
    },
  );

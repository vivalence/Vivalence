import { v, Vector } from "@vivalence/typology";
import { INPUTS } from "../schematics.js";

export const aperture = new Vector()
  .open(
    {
      nature: "/asset",
      valence: 'Mint an asset — what a thing IS, made one way: sourced bytes, a faculty\'s answer, a generator, a node graph, or a frame whose interior is uses. The same slug again is an over; a new recipe replaces the old. Example: { slug: "mara", name: "Mara", hallucinated: { faculty: "openai/gpt-image-2.6-sunburst", prompt: "mara, 30s, oilskin coat", references: [], settings: { aspect: "2:3" } }, symbols: ["kind.character"] }',
      input: INPUTS.asset,
    },
    (ctx) => ctx.entities.literal.asset(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/use",
      valence: 'Place an asset in a FRAMED asset\'s time — its layer, its name among its siblings, what it uses, its track, its first frame, what of the take it plays. An op\'s use names the siblings it joins. The same layer and name again is an over. Example: { layer: "harbour", name: "dawn.0", ref: "dawn", track: "V1", at: 0, span: { start: 0, duration: 96 }, active: true }',
      input: INPUTS.use,
    },
    (ctx) => ctx.entities.literal.use(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/move",
      valence: 'Move a use in its layer\'s time — its first frame, its track, its span, whether it plays, what it is counted from (null: the layer\'s first frame), its speed, direction, volume, crop, pose and keys. A field written at its absent value is dropped. Another layer or name is a retract and a new use. Example: { slug: "harbour.dusk.0", from: { use: "dawn.0", edge: "end" }, at: -12 }',
      input: INPUTS.move,
    },
    (ctx) => ctx.entities.literal.move(ctx.input),
  )
  .open(
    {
      nature: "/split",
      valence: 'Cut a use in two at a frame of its layer: the first keeps its name and ends there, a second use of the same ref follows it from there. A use riding the second half rides the new one, a follower follows it. Example: { slug: "harbour.dawn.0", at: 48 }',
      input: INPUTS.split,
    },
    (ctx) => ctx.entities.literal.split(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/retime",
      valence: "Set a FRAMED asset's rate, re-counting every use of it — at, span and keys — in the same write. Example: { layer: \"harbour\", rate: 30 }",
      input: INPUTS.retime,
    },
    (ctx) => ctx.entities.literal.retime(ctx.input),
  )
  .open(
    {
      nature: "/decision",
      valence: 'Write a decision — the fields it replaces in a trait its target holds; what it leaves out stays. It changes nothing until a cut sequences it. Example: { slug: "recast-mara", name: "Recast Mara older", target: "mara", trait: { HALLUCINATED: { prompt: "mara, grey-haired now, same coat" } }, notes: [{ text: "the producer wants her older" }] }',
      input: INPUTS.decision,
    },
    (ctx) => ctx.entities.literal.decision(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/save",
      valence: 'Write fields of traits a literal holds, each at its owner: under a cut\'s decisions up to upto, the last decision that replaces the field; else the literal. Example: { target: "mara", trait: { HALLUCINATED: { prompt: "mara, 50s, same coat" } }, cut: "harbour-cut", upto: 2 }',
      input: INPUTS.save,
    },
    (ctx) => ctx.entities.literal.save(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/cut",
      valence: 'Write a cut — its subject, its decisions in sections, the ones held off. Each list given is carried whole. Example: { slug: "harbour-cut", subject: "harbour", sections: [{ name: "casting", decisions: ["recast-mara"] }], off: [] }',
      input: INPUTS.cut,
    },
    (ctx) => ctx.entities.literal.cut(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/retract",
      valence: 'Unmint literals; refused while a literal not named still names one. An op that joins a retracted clip goes with it and is named in joined. Their takes go with them. Example: { slugs: ["harbour.pier.0"] }',
      input: INPUTS.retract,
    },
    (ctx) => ctx.entities.literal.retract(ctx.input),
  )
  .open(
    {
      nature: "/tree",
      valence: "Every asset nothing uses at depth 0, each of its uses under it with the asset it uses, a used FRAMED asset's uses under that. Example: {}",
      input: v.object({}),
    },
    (ctx) => ctx.entities.literal.tree(),
  )
  .open(
    {
      nature: "/mark",
      valence: 'Write a note on an asset at a frame, slugged mark.<asset>.<at>; the same frame again rewrites its text. A mark is in no stamp. Example: { asset: "dawn", at: 48, text: "the gull crosses here" }',
      input: INPUTS.mark,
    },
    (ctx) => ctx.entities.note.mark(ctx.input, ctx.mode),
  )
  .open(
    {
      nature: "/unmark",
      valence: 'Remove a mark by its slug. Example: { slug: "mark.dawn.48" }',
      input: INPUTS.unmark,
    },
    (ctx) => ctx.entities.note.unmark(ctx.input),
  )
  .open(
    {
      nature: "/search",
      valence: 'The literals whose slug or name holds the text. Example: { text: "dawn" }',
      input: INPUTS.search,
    },
    (ctx) => ctx.entities.literal.matching(ctx.input),
  )
  .open(
    {
      nature: "/plan",
      valence: 'What an asset is made from, inputs first: each asset it reaches with its stamp and its mark — kept (a take of that stamp), stale (a take of an older stamp, its file given) or never. With a cut, after that cut\'s decisions up to upto. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: INPUTS.plan,
    },
    (ctx) => ctx.entities.literal.plan(ctx.input),
  )
  .open(
    {
      nature: "/touches",
      valence: 'The assets under an asset whose stamp the last decision folded moves — what that decision re-renders. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: INPUTS.touches,
    },
    (ctx) => ctx.entities.literal.touches(ctx.input),
  )
  .open(
    {
      nature: "/render",
      valence: 'Queue every take an asset\'s plan does not keep, inputs first, on @vega/asset/render. Example: { asset: "harbour", cut: "harbour-cut", upto: 1 }',
      input: INPUTS.plan,
    },
    (ctx) => ctx.modes.asset.render.call["/enqueue"]({ ...ctx.input, user: ctx.user.id, thread: ctx.thread?.id }),
  );

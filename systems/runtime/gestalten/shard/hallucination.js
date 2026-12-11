import { Controller, shape, Signal, soma, steer, Vector } from "@vivalence/typology";
import { found, section } from "../reference/index.js";
import { v7 } from "uuid";
import { FileEntity, TurnEntity } from "@vivalence/typology/entities";

export const activating = (seated) => async (ctx, next) => {
  if (!ctx.input.controller) {
    ctx.activity = await ctx.entities.activity.control(
      { user: ctx.user?.id ?? null, mode: ctx.mode.id, thread: seated(ctx).id },
      new Controller({ stdout: ctx.mode.stdout.branch("hallucination").branch(seated(ctx).id) }),
    );
  }
  ctx.controller = ctx.input.controller ?? ctx.activity.controller;
  await next();
};

export const priming = (seated) => async (ctx, next) => {
  const primer = new Vector();
  for (const [reference, load] of Object.entries(seated(ctx).trait.PRIMED))
    if (load === "eager")
      for (const entry of found(ctx, reference, (mode) => mode.primer))
        section(ctx, primer, entry, load);
  ctx.hallucination.system = {
    ...ctx.hallucination.system,
    ...(await shape.primer.load(primer, ctx)),
  };
  await next();
};

export const persisting = (seated) => async (ctx, next) => {
  await next();
  if (ctx.output?.[Symbol.asyncIterator]) ctx.output = recording(ctx, seated(ctx), ctx.output);
  else if (ctx.output?.turns) await appending(ctx, seated(ctx), ctx.output.turns);
};

const parsed = (turn) => [
  ...turn.parts.flatMap((part) =>
    part.type === "tool_result" && "file" in part.product
      ? [part, ...part.product.file.map((file) => ({ type: "file", file: file.id }))]
      : [part],
  ),
  ...("buffers" in turn ? turn.buffers.map((buffer) => ({ type: "buffer", buffer })) : []),
  ...("literals" in turn ? turn.literals.map((literal) => ({ type: "literal", literal })) : []),
  ...("symbols" in turn ? turn.symbols.map((symbol) => ({ type: "symbol", symbol })) : []),
  ...("notes" in turn ? turn.notes.map((note) => ({ type: "note", note })) : []),
];

export const embedded = (ctx, turns) =>
  Promise.all(
    turns.map(async (turn) => ({
      role: turn.role,
      parts: (
        await Promise.all(
          parsed(turn).map((part) =>
            steer.dispatch.execute(ctx.mode.embedding, { ...ctx, part }, new Signal(part.type)),
          ),
        )
      ).flat(),
      meta: turn.meta,
    })),
  );

export const narrating = async (ctx, next) => {
  await next();
  ctx.output = narrated(ctx.controller.stdout, ctx.output);
};

const OPENING = ["/turn/open", "/turn/full"];
const SEALING = ["/turn/close", "/turn/full"];

const NARRATED = [
  [
    (packet) => packet.event === "/turn/open",
    (packet) => ({ opened: packet.turn.role, turn: packet.turn.id }),
  ],
  [
    (packet) => SEALING.includes(packet.event),
    (packet, call) => ({
      sealed: call.turns.at(-1).role,
      turn: call.turns.at(-1).id,
      state: call.turns.at(-1).meta?.state,
      parts: call.turns.at(-1).parts.map((part) => part.text ?? part.name ?? part.type),
    }),
  ],
  [
    (packet) => packet.event === "/audio/close",
    (packet, call, audio) => ({ spoken: audio, state: packet.audio.meta.state }),
  ],
];

async function* narrated(span, packets) {
  let call = null;
  let audio = 0;
  for await (const packet of packets) {
    call = soma.transcript(call, packet);
    if (packet.event === "/audio/packet") audio += 1;
    const found = NARRATED.find(([tells]) => tells(packet));
    if (found) span.log(found[1](packet, call, audio));
    if (packet.event === "/audio/close") audio = 0;
    yield packet;
  }
}

export async function* recording(ctx, thread, packets) {
  const em = ctx.entities.em.fork();
  let folded = null;
  let parent = ctx.turn === null ? null : em.getReference(TurnEntity, ctx.turn.id);
  try {
    for await (const packet of packets) {
      if (packet.event === "/part/full" && packet.turn) {
        const sealed = await em.findOneOrFail(TurnEntity, packet.turn, { populate: ["files"] });
        sealed.parts = sealed.parts.with(packet.index, packet.part);
        sealed.files.set(soma.files(sealed.parts).map((id) => em.getReference(FileEntity, id)));
        await em.flush();
      }
      if (OPENING.includes(packet.event)) {
        parent = em.create(TurnEntity, {
          id: packet.turn.id ?? v7(),
          role: packet.turn.role,
          parts: [],
          parent,
          thread: thread.id,
          mode: ctx.mode.id,
        });
        packet.turn = { ...packet.turn, id: parent.id };
      }
      folded = soma.transcript(folded, packet);
      if (SEALING.includes(packet.event)) {
        Object.assign(parent, { parts: folded.turns.at(-1).parts, meta: folded.turns.at(-1).meta });
        parent.files.set(soma.files(parent.parts).map((id) => em.getReference(FileEntity, id)));
        await em.flush();
      }
      yield packet;
    }
    if (folded?.open) {
      Object.assign(parent, { parts: folded.open.parts, meta: folded.meta });
      folded = { ...folded, turns: [...folded.turns, folded.open], open: null };
    }
    parent = verdict(ctx, thread, em, folded, parent);
    await em.flush();
  } catch (error) {
    em.clear();
    throw error;
  }
}

const verdict = (ctx, thread, em, folded, parent) => {
  const close = folded?.meta;
  if (!close || close.state === "complete") return parent;
  const last = folded.turns.at(-1);
  if (last?.role === "assistant" && last.parts.length) return parent;
  if (last?.role === "assistant") {
    parent.meta = { ...last.meta, ...close };
    return parent;
  }
  return em.create(TurnEntity, {
    role: "assistant",
    parts: [],
    meta: close,
    parent,
    thread: thread.id,
    mode: ctx.mode.id,
  });
};

const appending = async (ctx, thread, turns) => {
  let parent = ctx.turn;
  for (const turn of turns) {
    parent = await ctx.entities.turn.chain({
      role: turn.role,
      parts: turn.parts,
      files: soma.files(turn.parts),
      meta: turn.meta,
      parent,
      thread: thread.id,
      mode: ctx.mode.id,
    });
  }
};

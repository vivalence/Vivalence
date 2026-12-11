import { RequestContext, serialize } from "@mikro-orm/core";
import { belt, Pipe, Queue, shard, soma } from "@vivalence/typology";
import { embedded, recording } from "./hallucination.js";

export const POLISH = [
  "You repair the formatting of a machine transcription of dictated speech.",
  "Fix punctuation and casing; normalize numbers, dates and units the way a careful typist would.",
  "Preserve every word as spoken, in whatever language it was spoken — never translate, never correct grammar or word choice, never add, remove or reorder content, never answer or comment.",
  "Output only the corrected transcript.",
].join(" ");

export const claiming = async (ctx, next) => {
  ctx.thread = await ctx.entities.thread.findOneOrFail({ id: ctx.input.thread });
  ctx.user ??= ctx.thread.user;
  ctx.conversational = ctx.thread.trait.CONVERSATIONAL;
  await next();
};

export const opening = async (ctx) => {
  const actorThread = ctx.entities.thread.create({
    user: ctx.thread.user,
    mode: ctx.thread.mode,
    parent: ctx.thread,
    traits: ["CONVERSATIONAL", "ACTED", "PRIMED"],
    trait: {
      CONVERSATIONAL: ctx.thread.trait.CONVERSATIONAL,
      PRIMED: ctx.thread.trait.CONVERSATIONAL.actor.primed,
    },
  });
  const directorThread = ctx.entities.thread.create({
    user: ctx.thread.user,
    mode: ctx.thread.mode,
    parent: ctx.thread,
    traits: ["TOOLED", "PRIMED", "DIRECTED"],
    trait: { TOOLED: {}, PRIMED: {}, DIRECTED: { actor: actorThread.id } },
  });
  await ctx.entities.em.flush();
  return {
    thread: serialize(ctx.thread),
    actorThread: serialize(actorThread),
    directorThread: serialize(directorThread),
  };
};

export const pairing = async (ctx, next) => {
  const children = await ctx.entities.thread.find(
    { parent: ctx.thread.id },
    { orderBy: { createdAt: "DESC" } },
  );
  ctx.directorThread = children.find((child) => child.traits.includes("DIRECTED"));
  if (ctx.directorThread === undefined)
    throw new Error(`[conversation] no conversation is open on thread ${ctx.thread.id}`);
  ctx.actorThread = await ctx.entities.thread.findOneOrFail({
    id: ctx.directorThread.trait.DIRECTED.actor,
  });
  ctx.said = await ctx.entities.turn.history(
    { thread: ctx.actorThread.id },
    { populate: ["buffers", "literals", "symbols", "notes"] },
  );
  ctx.directed = await ctx.entities.turn.history({ thread: ctx.directorThread.id });
  ctx.turn = ctx.said.at(-1) ?? null;
  await next();
};

export const composing = async (ctx, next) => {
  ctx.hallucination = {
    system: {},
    turns: belt.conversation.acting(await embedded(ctx, ctx.said)),
    policy: belt.object.pick(ctx.conversational.actor, ["provider", "id", "tier", "tune"]),
    settings: { effort: "none" },
  };
  await next();
};

export const requesting = async (ctx, next) => {
  const chat =
    ctx.directed.length === 0 ? await ctx.entities.turn.history({ thread: ctx.thread.id }) : [];
  ctx.hallucination = {
    parts: belt.conversation.telling([...chat, ...ctx.said], ctx.directed),
    system: {},
    tools: {},
  };
  await next();
};

export const replying = (ctx) => {
  if (ctx.said.findLast(belt.conversation.spoken)?.role !== "user")
    throw new Error(`[conversation] no learner's turn awaits the actor on ${ctx.actorThread.id}`);
  return ctx.cortex.hallucinate.dialogue.stream({
    ...ctx.hallucination,
    controller: ctx.controller,
  });
};

export const rounding = (ctx) => {
  if (ctx.hallucination.parts.length === 0)
    throw new Error(`[conversation] nothing to tell the director of thread ${ctx.thread.id}`);
  return ctx.mode.harness.dialogue.stream({
    thread: ctx.directorThread.id,
    ...belt.object.pluck(ctx.conversational.director, ["provider", "id", "tier", "tune"]),
    ...ctx.hallucination,
  });
};

async function* audible(source) {
  for await (const packet of source) if (packet.event === "/audio/packet") yield packet;
}

async function* voiced(packets) {
  let turn = null;
  let held = [];
  for await (const packet of packets) {
    if (packet.event === "/part/full" && "turn" in packet) {
      yield packet;
      continue;
    }
    if (packet.event === "/turn/open") held = [];
    turn = soma.pour(turn, packet);
    held.push(packet);
    if (!belt.conversation.worded(turn)) continue;
    yield* held;
    held = [];
  }
}

async function* sound(packets) {
  for await (const packet of packets) {
    if (packet.event === "/response/close" && packet.response.meta.state === "error")
      throw new Error(packet.response.meta.fault.message);
    yield packet;
  }
}

const speak = (ctx, replying, words) =>
  ctx.cortex.hallucinate.speech.stream({
    controller: replying.branch("speech"),
    source: words,
    settings: { language: ctx.conversational.language, ...ctx.conversational.speak.settings },
    policy: {
      tier: "fast",
      ...belt.object.pluck(ctx.conversational.speak, ["provider", "id", "tier", "tune"]),
    },
  });

async function* reply(ctx, replying) {
  const signal = replying.abort.signal;
  const mind = ctx.cortex.hallucinate.dialogue.stream({
    ...(await ctx.mode.conversation.actor.hallucination({
      thread: ctx.thread.id,
      controller: replying,
    })),
    controller: replying.branch("dialogue"),
  });
  const words = new Queue();
  let turn = null;
  let sealing = {};
  const thinking = (async function* () {
    try {
      for await (const packet of sound(await mind)) {
        if (packet.event === "/response/close") continue;
        if (packet.event === "/turn/close") {
          sealing = packet.turn;
          continue;
        }
        turn = soma.pour(turn, packet);
        if (packet.event === "/part/delta" && turn.parts[packet.index].type === "text")
          words.enqueue(packet.part.text);
        yield packet;
      }
    } finally {
      words.close();
    }
  })();
  try {
    yield* soma.merge(thinking, await speak(ctx, replying, words.drain(signal)));
  } catch (fault) {
    if (!signal.aborted) throw fault;
  }
  if (!turn) return;
  const cut = signal.aborted && { state: "interrupted" };
  yield { event: "/turn/close", turn: { ...sealing, meta: { ...sealing.meta, ...cut } } };
}

async function* conversing(ctx, call, heard) {
  const packets = new Queue();
  const learned = new Queue();
  let learner = null;
  let hush = async () => {};
  let fault = null;

  const failed = (error) => {
    fault ??= error;
    packets.close();
  };

  const answer = () => {
    const replying = call.branch("actor");
    const answered = { ...ctx, turn: learner };
    const said = recording(answered, ctx.actorThread, voiced(reply(ctx, replying)));
    const settled = (async () => {
      for await (const packet of said) packets.enqueue(packet);
    })().catch(failed);
    return (reason) => (replying.abort.abort(reason), settled);
  };

  const round = () =>
    RequestContext.create(ctx.entities.em, async () => {
      const directed = await ctx.mode.conversation.director.stream({ thread: ctx.thread.id });
      for await (const packet of sound(directed));
    });

  const directing = (async () => {
    if (ctx.directed.length === 0) {
      const opening = await ctx.mode.conversation.director.hallucination({ thread: ctx.thread.id });
      if (opening.parts.length > 0) await round();
    }
    for await (const woken of learned.drain()) {
      learned.flush();
      await round();
    }
  })().catch(failed);

  (async () => {
    for await (const packet of recording(ctx, ctx.actorThread, voiced(heard))) {
      if (packet.event === "/turn/open") {
        await hush("interrupted");
        learner = packet.turn;
      }
      packets.enqueue(packet);
      if (packet.event !== "/turn/close") continue;
      hush = answer();
      learned.enqueue(packet);
    }
    await hush("closed");
    learned.close();
    await directing;
  })()
    .catch(failed)
    .finally(() => packets.close());

  try {
    yield* packets.drain();
    if (fault) throw fault;
  } finally {
    call.abort.abort("closed");
  }
}

export const calling = async (ctx) => {
  const call = ctx.controller.branch("call");
  const heard = await shard.hal.listening(ctx, call, audible(shard.hal.heard(ctx, "call")), {
    polish: POLISH,
    tier: "fast",
  });
  ctx.output = shard.hal.controlled(ctx.controller, conversing(ctx, call, heard));
};

async function* published(ctx, thread, packets) {
  for await (const packet of packets) {
    const held = ctx.mode.watched.get(thread.id);
    if (held && packet.event !== "/turn/full" && !packet.event.startsWith("/audio/")) {
      if (packet.event === "/turn/open") held.streamed.add(packet.turn.id);
      held.pipe.send(packet);
    }
    yield packet;
  }
}

export const publishing = (seated) => async (ctx, next) => {
  await next();
  if (ctx.output?.[Symbol.asyncIterator]) ctx.output = published(ctx, seated(ctx), ctx.output);
};

export const noticing = (mode) => (ctx) => {
  const turn = ctx.input.entity;
  const held = mode.watched.get(turn.thread.id);
  if (!held || held.streamed.delete(turn.id)) return;
  held.pipe.send({
    event: "/turn/full",
    turn: { id: turn.id, role: turn.role, parts: turn.parts, meta: turn.meta },
  });
};

export async function* watching(ctx) {
  if (!ctx.mode.watched.has(ctx.thread.id))
    ctx.mode.watched.set(ctx.thread.id, { pipe: new Pipe(), streamed: new Set() });
  const held = ctx.mode.watched.get(ctx.thread.id);
  try {
    yield* held.pipe.drain();
  } finally {
    if (held.pipe.listeners.size === 0) ctx.mode.watched.delete(ctx.thread.id);
  }
}

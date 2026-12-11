import { belt, contexts, shape, shard, steer, v, Vector } from "@vivalence/typology";
import * as gestalten from "../../../gestalten/index.js";

const { Packet, Audio } = v.primitives.hallucination;

const Conversing = v
  .object({
    thread: v.string().desc("The thread the conversation sits on, by id."),
  })
  .eg({ thread: "01a09010-13aa-778b-bce7-19c38f835337" });

export const CONVERSATION = (mode, modeDie) => {
  for (const op of ["create", "update"])
    mode.twitch.open(`/before/thread/${op}`, (ctx) => {
      const thread = ctx.input.entity;
      if (thread.mode?.id !== mode.id || thread.traits.includes("CONVERSATIONAL")) return;
      const starter = { CONVERSATIONAL: mode.trait.CONVERSATIONAL ?? {} };
      Object.assign(thread, belt.traits.patch(thread, starter));
    });

  mode.watched = new Map();
  mode.twitch.open("/after/turn/create", gestalten.shard.conversation.noticing(mode));

  const conversation = new Vector()
    .use(shard.context.spread(contexts.modeDie, modeDie))
    .use(shard.context.bind("mode", mode))
    .use(gestalten.shard.conversation.claiming)
    .open({ nature: "/open", input: Conversing }, gestalten.shard.conversation.opening);

  conversation
    .branch("/thread")
    .open(
      { nature: "/stream", input: Conversing, yields: Packet.Response },
      gestalten.shard.conversation.watching,
    );

  conversation
    .branch("/actor")
    .use(gestalten.shard.conversation.pairing)
    .use(gestalten.shard.hallucination.activating((ctx) => ctx.actorThread))
    .use(gestalten.shard.conversation.composing)
    .use(gestalten.shard.hallucination.priming((ctx) => ctx.actorThread))
    .open({ nature: "/hallucination", input: Conversing }, (ctx) => ctx.hallucination);
  conversation
    .branch("/actor/stream")
    .use(gestalten.shard.conversation.publishing((ctx) => ctx.actorThread))
    .use(gestalten.shard.hallucination.persisting((ctx) => ctx.actorThread));
  conversation
    .branch("/actor")
    .open(
      { nature: "/stream", input: Conversing, yields: Packet.Response },
      gestalten.shard.conversation.replying,
    );

  conversation
    .branch("/director")
    .use(gestalten.shard.conversation.pairing)
    .use(gestalten.shard.conversation.requesting)
    .open({ nature: "/hallucination", input: Conversing }, (ctx) => ctx.hallucination);
  conversation
    .branch("/director/stream")
    .use(gestalten.shard.conversation.publishing((ctx) => ctx.directorThread));
  conversation
    .branch("/director")
    .open(
      { nature: "/stream", input: Conversing, yields: Packet.Response },
      gestalten.shard.conversation.rounding,
    );

  const streams = (type) => modeDie.cortex.find({ type, via: "stream" }).length > 0;

  if (streams("verbatim"))
    conversation
      .branch("/verbatim")
      .use(gestalten.shard.hallucination.activating((ctx) => ctx.thread))
      .open(
        { nature: "/stream", feeds: Audio.Packet, yields: Packet.Response },
        shard.hal.verbatim({ polish: gestalten.shard.conversation.POLISH, tier: "fast" }),
      );

  if (["verbatim", "dialogue", "speech"].every(streams))
    conversation
      .branch("/call")
      .use(gestalten.shard.conversation.pairing)
      .use(gestalten.shard.hallucination.activating((ctx) => ctx.actorThread))
      .use(gestalten.shard.conversation.publishing((ctx) => ctx.actorThread))
      .use(gestalten.shard.hallucination.narrating)
      .open(
        {
          nature: "/stream",
          feeds: v.union([Audio.Packet, Audio.Played]),
          yields: Packet.Call,
        },
        gestalten.shard.conversation.calling,
      );

  if (mode.module.conversation) conversation.graft(mode.module.conversation);

  return () => {
    mode.conversation = shape.object(conversation, steer.strategy.echo);
    mode.aperture.branch("/conversation", conversation);
    mode.aperture.open("/metadata/conversation", () => ({ references: shape.strip(conversation) }));
  };
};

export const CONVERSATIONAL = CONVERSATION; //deprecated

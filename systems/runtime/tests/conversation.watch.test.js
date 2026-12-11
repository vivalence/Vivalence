import { Connection, shape, shard, sleep, specimen, Url, v, Vector } from "@vivalence/typology";
import { traits } from "@vivalence/runtime";
import { create } from "./scenarios/cortex.js";
import { speechFaculty, textStream, toolUseStream } from "./scenarios/fixtures.js";

const script = { director: [] };

const ear = {
  type: "verbatim",
  id: "utterance-ear",
  tune: [0.4, 0.5, 0.1],
  context: 0,
  channels: {
    stream: {
      in: [{ type: "audio", mime: ["audio/pcm;rate=16000;channels=1"] }],
      out: [{ type: "text" }],
      via: async function* ({ source }) {
        for await (const packet of source) {
          yield { event: "/turn/open", turn: { role: "user" } };
          yield { event: "/part/open", index: 0, part: { type: "text", text: "" } };
          yield { event: "/part/delta", index: 0, part: { text: packet.audio.data } };
          yield { event: "/part/close", index: 0 };
          yield { event: "/turn/close", turn: {} };
        }
      },
    },
  },
};

const actorMind = {
  type: "dialogue",
  id: "actor-mind",
  tune: [0.9, 0.1, 0.1],
  context: 8000,
  channels: {
    stream: {
      in: [{ type: "text" }],
      out: [{ type: "text" }],
      via: async () => textStream("Hola.")(),
    },
  },
};

const directorMind = {
  type: "dialogue",
  id: "director-mind",
  tune: [0.1, 0.9, 0.5],
  context: 200000,
  channels: {
    stream: {
      in: [{ type: "text" }, { type: "tool_result" }, { type: "tool_use" }],
      out: [{ type: "text" }, { type: "tool_use" }],
      via: async (request) => {
        if (script.director.length === 0) return textStream("Done.")();
        const [name, text] = script.director.shift();
        return toolUseStream(`call-${crypto.randomUUID()}`, name, { text })();
      },
    },
  },
};

const written = (ctx, role, thread) => ({
  valence: `Write a ${role} turn.`,
  input: v.object({ text: v.string().desc("The turn's text.") }),
  execute: async (tool) => {
    await ctx.entities.turn.chain({
      role,
      parts: [{ type: "text", text: tool.input.text }],
      thread: thread.id,
      mode: ctx.mode.id,
    });
    return { message: "written" };
  },
});

const conversation = new Vector();
conversation.branch("/director").use(async (ctx, next) => {
  ctx.hallucination.tools = {
    direct: written(ctx, "system", ctx.actorThread),
    post: written(ctx, "assistant", ctx.thread),
  };
  if (ctx.hallucination.parts.length === 0)
    ctx.hallucination.parts = [{ type: "text", text: "Go on." }];
  await next();
});

let scenario;

const seated = async () => {
  const thread = await scenario.createThread();
  thread.trait.HARNESSED = { ...thread.trait.HARNESSED, id: "director-mind" };
  thread.trait.CONVERSATIONAL = { ...thread.trait.CONVERSATIONAL, polish: { engaged: false } };
  await scenario.em.flush();
  return scenario.dewey.conversation.open({ thread: thread.id });
};

const watchers = (thread) =>
  scenario.dewey.watched.has(thread.id) ? scenario.dewey.watched.get(thread.id).pipe.listeners.size : 0;

const watch = async (thread) => {
  const before = watchers(thread);
  const watcher = { seen: [], left: false };
  watcher.gone = (async () => {
    for await (const packet of await scenario.dewey.conversation.thread.stream({ thread: thread.id })) {
      if (watcher.left) break;
      watcher.seen.push(packet);
    }
  })();
  while (watchers(thread) === before) await sleep.ms(5);
  return watcher;
};

const round = async (pair, ...tools) => {
  script.director = tools;
  for await (const packet of await scenario.dewey.conversation.director.stream({ thread: pair.thread.id }));
  await sleep.ms(20);
};

const turns = (seen) =>
  seen
    .filter((packet) => ["/turn/open", "/turn/full"].includes(packet.event))
    .map((packet) => packet.turn.id);

const stored = async (thread) => {
  scenario.em.clear();
  const history = await scenario.entities.turn.history({ thread: thread.id });
  return history.map((turn) => turn.id);
};

async function* microphone(word) {
  yield { event: "/audio/packet", audio: { data: word, mime: "audio/pcm" } };
  await sleep.ms(300);
}

specimen.describe(
  "conversation watch — /conversation/thread/stream: what happens on a thread, to whoever watches it",
  () => {
    specimen.beforeAll(async () => {
      scenario = await create({ faculties: [ear, speechFaculty(), actorMind, directorMind] });
      scenario.dewey.module.conversation = conversation;
      scenario.dewey.trait.CONVERSATIONAL = { actor: { id: "actor-mind" }, director: { id: "director-mind" } };
      traits.mode.CONVERSATION(scenario.dewey, scenario.daemon)();
    });

    specimen.afterAll(async () => {
      await scenario.orm.close();
    });

    specimen.it("a thread nobody watches costs nothing: no fan-out is made", async () => {
      const pair = await seated();
      await round(pair, ["direct", "Greet her."]);
      specimen.expect(scenario.dewey.watched.size).toBe(0);
    });

    specimen.it("a watcher on the director's thread sees a round it did not call, each turn once", async () => {
      const pair = await seated();
      const watcher = await watch(pair.directorThread);
      await round(pair, ["direct", "Greet her."]);
      specimen.expect(turns(watcher.seen)).toEqual(await stored(pair.directorThread));
      const whole = watcher.seen.filter((packet) => packet.event === "/turn/full");
      specimen.expect(whole[0].turn.role).toBe("user");
      specimen.expect(whole[0].turn.parts[0].text).toBe("Go on.");
      specimen.expect(whole.some((packet) => packet.turn.parts[0].type === "tool_result")).toBe(true);
      const closing = watcher.seen.filter((packet) => packet.event === "/part/delta");
      specimen.expect(closing.map((packet) => packet.part.text).join("")).toContain("Done.");
    });

    specimen.it("a post reaches the thread's watcher whole, a direction the actor's", async () => {
      const pair = await seated();
      const chat = await watch(pair.thread);
      const acting = await watch(pair.actorThread);
      await round(pair, ["post", "We start."], ["direct", "Ask for bread."]);
      specimen.expect(chat.seen.map((packet) => packet.event)).toEqual(["/turn/full"]);
      specimen.expect(chat.seen[0].turn.role).toBe("assistant");
      specimen.expect(chat.seen[0].turn.parts[0].text).toBe("We start.");
      specimen.expect(acting.seen.map((packet) => packet.event)).toEqual(["/turn/full"]);
      specimen.expect(acting.seen[0].turn.role).toBe("system");
      specimen.expect(turns(chat.seen)).toEqual(await stored(pair.thread));
    });

    specimen.it("during a call the actor's watcher sees what is spoken and what is directed, no audio", async () => {
      const pair = await seated();
      const watcher = await watch(pair.actorThread);
      script.director = [["direct", "Slow down."]];
      const call = { thread: pair.thread.id, source: microphone("la ronda") };
      for await (const packet of await scenario.dewey.conversation.call.stream(call));
      await sleep.ms(20);
      specimen.expect(turns(watcher.seen).toSorted()).toEqual((await stored(pair.actorThread)).toSorted());
      specimen.expect(watcher.seen.some((packet) => packet.event.startsWith("/audio/"))).toBe(false);
      const opened = watcher.seen.filter((packet) => packet.event === "/turn/open");
      specimen.expect(opened.map((packet) => packet.turn.role)).toEqual(["user", "assistant"]);
      const whole = watcher.seen.filter((packet) => packet.event === "/turn/full");
      specimen.expect(whole.map((packet) => packet.turn.role)).toEqual(["system"]);
    });

    specimen.it("two watchers see the same; one leaves, the other goes on; the last leaves, the fan-out is gone", async () => {
      const pair = await seated();
      const first = await watch(pair.directorThread);
      const second = await watch(pair.directorThread);
      await round(pair, ["direct", "One."]);
      specimen.expect(first.seen).toEqual(second.seen);
      const held = first.seen.length;
      first.left = true;
      await round(pair, ["direct", "Two."]);
      await first.gone;
      specimen.expect(first.seen.length).toBe(held);
      specimen.expect(second.seen.length).toBeGreaterThan(held);
      specimen.expect(watchers(pair.directorThread)).toBe(1);
      second.left = true;
      await round(pair, ["direct", "Three."]);
      await second.gone;
      specimen.expect(scenario.dewey.watched.has(pair.directorThread.id)).toBe(false);
    });

    specimen.it("through a client's connection: the pair and a tool cross as data, a watcher that leaves is freed", async () => {
      const served = shard.transmitter.inline(shape.http(scenario.dewey.aperture));
      const connection = new Connection(new Url("http://test"), served);
      const metadata = await connection.call("/metadata/conversation");
      const wired = shape.connection.wire(connection.branch("/conversation"), metadata.references);
      const thread = await scenario.createThread();
      thread.trait.HARNESSED = { ...thread.trait.HARNESSED, id: "director-mind" };
      await scenario.em.flush();
      const pair = await wired.open({ thread: thread.id });
      specimen.expect(pair.thread.id).toBe(thread.id);
      specimen.expect(pair.directorThread.trait.DIRECTED.actor).toBe(pair.actorThread.id);
      const handed = await wired.director.hallucination({ thread: thread.id });
      specimen.expect(Object.keys(handed.tools.direct).toSorted()).toEqual(["input", "valence"]);
      const seen = [];
      const watching = (async () => {
        for await (const packet of wired.thread.stream({ thread: pair.directorThread.id })) {
          seen.push(packet.event);
          if (seen.length === 2) break;
        }
      })();
      while (watchers(pair.directorThread) === 0) await sleep.ms(5);
      script.director = [["direct", "Greet her."]];
      for await (const packet of wired.director.stream({ thread: thread.id }));
      await watching;
      await sleep.ms(40);
      specimen.expect(seen).toEqual(["/turn/full", "/turn/open"]);
      specimen.expect(scenario.dewey.watched.has(pair.directorThread.id)).toBe(false);
    });
  },
);

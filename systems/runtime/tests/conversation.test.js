import { belt, specimen, v, Vector } from "@vivalence/typology";
import { traits } from "@vivalence/runtime";
import { create } from "./scenarios/cortex.js";
import { hasToolResult, textStream, toolUseStream } from "./scenarios/fixtures.js";

const asked = { actor: [], director: [] };
const script = { director: [], reply: "Hola. How do you say bread?" };

const actorMind = {
  type: "dialogue",
  id: "actor-mind",
  tune: [0.9, 0.1, 0.1],
  context: 8000,
  channels: {
    stream: {
      in: [{ type: "text" }],
      out: [{ type: "text" }],
      via: async (request) => {
        asked.actor.push(request);
        return textStream(script.reply)();
      },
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
        asked.director.push(request);
        if (hasToolResult(request.turns) && script.director.length === 0) return textStream("Done.")();
        const [name, input] = script.director.shift();
        return toolUseStream(`call-${asked.director.length}`, name, input)();
      },
    },
  },
};

const written = (role, home) => ({
  input: v.object({ text: v.string().desc("The turn's text.") }),
  role,
  home,
});

const conversation = new Vector();
conversation.branch("/actor").use(async (ctx, next) => {
  ctx.hallucination.system = { identity: "You are Dewey, on a call.", ...ctx.hallucination.system };
  ctx.hallucination.turns = ctx.hallucination.turns.slice(-ctx.conversational.actor.window);
  await next();
});
conversation.branch("/director").use(async (ctx, next) => {
  ctx.hallucination.system = { ...ctx.hallucination.system, director: "You direct Dewey's call." };
  ctx.hallucination.tools = {
    direct: {
      valence: "Write a direction to the actor.",
      input: written().input,
      execute: async (tool) => {
        await ctx.entities.turn.chain({
          role: "system",
          parts: [{ type: "text", text: tool.input.text }],
          thread: ctx.actorThread.id,
          mode: ctx.mode.id,
        });
        return { message: "The actor reads it." };
      },
    },
    post: {
      valence: "Write a turn into the chat.",
      input: written().input,
      execute: async (tool) => {
        await ctx.entities.turn.chain({
          role: "assistant",
          parts: [{ type: "text", text: tool.input.text }],
          thread: ctx.thread.id,
          mode: ctx.mode.id,
        });
        return { message: "It stands in the chat." };
      },
    },
  };
  if (ctx.directed.length === 0)
    ctx.hallucination.parts = [...ctx.hallucination.parts, { type: "text", text: "The call opens." }];
  await next();
});

let scenario;
let thread;
let pair;

const drained = async (packets) => {
  const seen = [];
  for await (const packet of await packets) seen.push(packet);
  return seen;
};
const texts = (turns) => turns.map((turn) => `${turn.role}: ${turn.parts.map((part) => part.text ?? part.type).join(" | ")}`);
const history = async (id) => {
  scenario.em.clear();
  return scenario.entities.turn.history({ thread: id });
};
const heard = async (text) => {
  await scenario.entities.turn.chain({ role: "user", parts: [{ type: "text", text }], thread: pair.actorThread.id, mode: scenario.dewey.id });
};

specimen.describe("conversation — a thread, an actor's thread and a director's; each mind is handed a fold of its own thread", () => {
  specimen.beforeAll(async () => {
    scenario = await create({ faculties: [actorMind, directorMind] });
    scenario.dewey.module.conversation = conversation;
    scenario.dewey.trait.CONVERSATIONAL = { actor: { id: "actor-mind", window: 4 }, director: { id: "director-mind" } };
    traits.mode.CONVERSATION(scenario.dewey, scenario.daemon)();
    thread = await scenario.createThread();
    await scenario.em.flush();
    await scenario.entities.turn.chain({ role: "user", parts: [{ type: "text", text: "Can we do a short call?" }], thread: thread.id, mode: scenario.dewey.id });
    await scenario.entities.turn.chain({ role: "assistant", parts: [{ type: "text", text: "Claro." }], thread: thread.id, mode: scenario.dewey.id });
  });

  specimen.afterAll(async () => {
    await scenario.orm.close();
  });

  specimen.it("no conversation is open: a leaf that needs the pair is loud", async () => {
    await specimen.expect(scenario.dewey.conversation.actor.hallucination({ thread: thread.id })).rejects.toThrow("no conversation is open");
  });

  specimen.it("/open makes the pair: two children, the actor's with its window, the director's with no load of its own", async () => {
    pair = await scenario.dewey.conversation.open({ thread: thread.id });
    specimen.expect(pair.thread.id).toBe(thread.id);
    scenario.em.clear();
    const children = await scenario.entities.thread.find({ parent: thread.id });
    specimen.expect(children.map((child) => child.id).sort()).toEqual([pair.actorThread.id, pair.directorThread.id].sort());
    const actorThread = children.find((child) => child.id === pair.actorThread.id);
    const directorThread = children.find((child) => child.id === pair.directorThread.id);
    specimen.expect(actorThread.traits).toEqual(["CONVERSATIONAL", "ACTED", "PRIMED"]);
    specimen.expect(directorThread.traits).toEqual(["TOOLED", "PRIMED", "DIRECTED", "CONVERSATIONAL"]);
    specimen.expect(directorThread.trait.TOOLED).toEqual({});
    specimen.expect(directorThread.trait.PRIMED).toEqual({});
    specimen.expect(actorThread.trait.CONVERSATIONAL.actor).toEqual({ id: "actor-mind", tier: "actor", window: 4, primed: {} });
    specimen.expect(directorThread.trait.DIRECTED).toEqual({ actor: pair.actorThread.id });
    specimen.expect(thread.trait.CONVERSATIONAL.director).toEqual({ id: "director-mind", tier: "director" });
  });

  specimen.it("/director/hallucination before a round: the chat told, the mode's opening, its section and its two tools", async () => {
    const handed = await scenario.dewey.conversation.director.hallucination({ thread: thread.id });
    specimen.expect(handed.parts.map((part) => part.text.replace(/ turn="[^"]+"/, ""))).toEqual([
      '<said role="user">\nCan we do a short call?\n</said>',
      '<said role="assistant">\nClaro.\n</said>',
      "The call opens.",
    ]);
    specimen.expect(Object.keys(handed.system)).toEqual(["director"]);
    specimen.expect(Object.keys(handed.tools)).toEqual(["direct", "post"]);
  });

  specimen.it("/director/stream, the opening round: direct writes the actor's thread, post writes the thread, both results stay with the director", async () => {
    script.director = [["direct", { text: "Card now: pan." }], ["post", { text: "Today: pan, agua." }]];
    const packets = await drained(scenario.dewey.conversation.director.stream({ thread: thread.id }));
    specimen.expect(packets.at(-1).event).toBe("/response/close");
    specimen.expect(texts(await history(pair.actorThread.id))).toEqual(["system: Card now: pan."]);
    specimen.expect(texts(await history(thread.id))).toEqual(["user: Can we do a short call?", "assistant: Claro.", "assistant: Today: pan, agua."]);
    const directed = await history(pair.directorThread.id);
    specimen.expect(directed.filter((turn) => turn.parts.some((part) => part.type === "tool_result")).length).toBe(2);
    specimen.expect(directed[0].role).toBe("user");
    specimen.expect(asked.director[0].tools.map((tool) => tool.name)).toEqual(specimen.expect.arrayContaining(["direct", "post"]));
    specimen.expect(Object.keys(asked.director[0].system)).toContain("director");
  });

  specimen.it("/actor/stream: the actor is handed her own thread folded, the direction in front of the learner's turn; her reply is stored there", async () => {
    await heard("hola");
    const handed = await scenario.dewey.conversation.actor.hallucination({ thread: thread.id });
    specimen.expect(texts(handed.turns)).toEqual(["user: <direction>\nCard now: pan.\n</direction> | hola"]);
    specimen.expect(Object.keys(handed.system)).toEqual(["identity"]);
    const packets = await drained(scenario.dewey.conversation.actor.stream({ thread: thread.id }));
    specimen.expect(packets.some((packet) => packet.event === "/part/delta")).toBe(true);
    specimen.expect(asked.actor.at(-1).turns).toEqual(handed.turns);
    specimen.expect(asked.actor.at(-1).tools ?? []).toEqual([]);
    specimen.expect(texts(await history(pair.actorThread.id))).toEqual(["system: Card now: pan.", "user: hola", "assistant: Hola. How do you say bread?"]);
    specimen.expect(texts(await history(thread.id)).length).toBe(3);
  });

  specimen.it("/actor/stream with no learner's turn waiting is loud", async () => {
    await specimen.expect(drained(scenario.dewey.conversation.actor.stream({ thread: thread.id }))).rejects.toThrow("no learner's turn awaits");
  });

  specimen.it("/director/stream, a wake: only what is untold is told, each turn named; a direction written now leaves her earlier request a prefix", async () => {
    const before = (await scenario.dewey.conversation.actor.hallucination({ thread: thread.id })).turns;
    script.director = [["direct", { text: "Next: agua." }]];
    await drained(scenario.dewey.conversation.director.stream({ thread: thread.id }));
    const wake = asked.director.at(-1).turns.findLast((turn) => turn.role === "user" && turn.parts.some((part) => part.type === "text"));
    specimen.expect(wake.parts.map((part) => part.text.replace(/ turn="[^"]+"/, ""))).toEqual([
      '<said role="user">\nhola\n</said>',
      '<said role="assistant">\nHola. How do you say bread?\n</said>',
    ]);
    await heard("pan");
    const after = (await scenario.dewey.conversation.actor.hallucination({ thread: thread.id })).turns;
    specimen.expect(after.slice(0, before.length)).toEqual(before);
    specimen.expect(texts(after).at(-1)).toBe("user: <direction>\nNext: agua.\n</direction> | pan");
  });

  specimen.it("/director/stream with nothing untold is loud; /director/hallucination says so with no parts", async () => {
    script.reply = "Eso. Pan.";
    await drained(scenario.dewey.conversation.actor.stream({ thread: thread.id }));
    script.director = [["direct", { text: "Hold." }]];
    await drained(scenario.dewey.conversation.director.stream({ thread: thread.id }));
    specimen.expect((await scenario.dewey.conversation.director.hallucination({ thread: thread.id })).parts).toEqual([]);
    await specimen.expect(drained(scenario.dewey.conversation.director.stream({ thread: thread.id }))).rejects.toThrow("nothing to tell the director");
  });

  specimen.it("the mode reads the actor's window off her thread: her request holds the latest 4", async () => {
    await heard("agua");
    script.reply = "Sí.";
    await drained(scenario.dewey.conversation.actor.stream({ thread: thread.id }));
    await heard("gracias");
    const handed = await scenario.dewey.conversation.actor.hallucination({ thread: thread.id });
    specimen.expect(handed.turns.length).toBe(4);
    specimen.expect(belt.conversation.acting(await history(pair.actorThread.id)).length).toBe(7);
  });

  specimen.it("the dock's list: the thread and the call's spoken turns by time, nothing stored twice", async () => {
    const turns = await history(thread.id);
    const said = await history(pair.actorThread.id);
    const shown = belt.conversation.conversed(turns, [said]);
    specimen.expect(shown.length).toBe(turns.length + said.filter(belt.conversation.spoken).length);
    specimen.expect(new Set(shown.map((turn) => turn.id)).size).toBe(shown.length);
    specimen.expect(turns.some((turn) => turn.parts[0].text === "hola")).toBe(false);
  });

  specimen.it("a part that is no text reaches the actor through the mode's embedding", async () => {
    scenario.dewey.embedding.graft(new Vector().open("thread", () => ({ type: "text", text: "THE CHAT, AS DEWEY TELLS IT" })));
    await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "about this:" }, { type: "thread", thread: thread.id }],
      thread: pair.actorThread.id,
      mode: scenario.dewey.id,
    });
    const handed = await scenario.dewey.conversation.actor.hallucination({ thread: thread.id });
    specimen.expect(texts(handed.turns).at(-1)).toContain("about this: THE CHAT, AS DEWEY TELLS IT");
  });

  specimen.it("the thread's harness is the director's: an effort set on the thread is in his next request", async () => {
    scenario.em.clear();
    const held = await scenario.entities.thread.findOneOrFail({ id: thread.id });
    held.trait.HARNESSED = { ...held.trait.HARNESSED, effort: "high" };
    await scenario.em.flush();
    await heard("otra vez");
    script.reply = "Vale.";
    await drained(scenario.dewey.conversation.actor.stream({ thread: thread.id }));
    script.director = [["direct", { text: "Hold." }]];
    const from = asked.director.length;
    await drained(scenario.dewey.conversation.director.stream({ thread: thread.id }));
    specimen.expect(asked.director[from].settings).toEqual({ effort: "high" });
  });

  specimen.it("a second /open makes a second pair; the leaves read the newest", async () => {
    const second = await scenario.dewey.conversation.open({ thread: thread.id });
    specimen.expect(second.actorThread.id).not.toBe(pair.actorThread.id);
    const handed = await scenario.dewey.conversation.actor.hallucination({ thread: thread.id });
    specimen.expect(handed.turns).toEqual([]);
  });
});

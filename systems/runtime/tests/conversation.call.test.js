import { shape, sleep, soma, specimen, v, Vector } from "@vivalence/typology";
import { traits } from "@vivalence/runtime";
import { create } from "./scenarios/cortex.js";
import { speechFaculty } from "./scenarios/fixtures.js";

const { Packet } = v.primitives.hallucination;

const minds = { actor: [], director: [], directed: [], slow: 60, pause: 0, fault: false, post: false };

const words = (turn) =>
  turn.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ");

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

const actor = {
  type: "dialogue",
  id: "actor-mind",
  tune: [0.4, 1.0, 0.8],
  context: 100000,
  channels: {
    stream: {
      in: [{ type: "text" }],
      out: [{ type: "text" }, { type: "thinking" }],
      via: async function* (request, { signal }) {
        minds.actor.push(request);
        if (minds.fault) throw new Error("the mind refused");
        yield { event: "/turn/open", turn: { role: "assistant" } };
        yield { event: "/part/open", index: 0, part: { type: "thinking", text: "" } };
        yield { event: "/part/delta", index: 0, part: { text: "a secret thought" } };
        yield { event: "/part/close", index: 0 };
        await sleep.ms(minds.pause);
        if (signal.aborted) throw new DOMException("aborted", "AbortError");
        yield { event: "/part/open", index: 1, part: { type: "text", text: "" } };
        const heard = request.turns.findLast((turn) => turn.role === "user").parts.at(-1).text;
        yield { event: "/part/delta", index: 1, part: { text: `re: ${heard}` } };
        await sleep.ms(120);
        if (signal.aborted) throw new DOMException("aborted", "AbortError");
        yield { event: "/part/close", index: 1 };
        yield { event: "/turn/close", turn: { meta: { state: "complete" } } };
      },
    },
  },
};

const director = {
  type: "dialogue",
  id: "director-mind",
  tune: [0.9, 0.2, 0.5],
  context: 100000,
  channels: {
    stream: {
      in: [{ type: "text" }, { type: "tool_result" }, { type: "tool_use" }],
      out: [{ type: "text" }, { type: "tool_use" }],
      via: async function* (request) {
        const answered = request.turns.at(-1);
        if (answered.role === "user" && answered.parts[0].type === "tool_result") {
          minds.directed.push(Date.now());
          return yield* soma.drain({
            role: "assistant",
            parts: [{ type: "text", text: "directed" }],
            meta: { state: "complete" },
          });
        }
        minds.director.push(request);
        const round = minds.director.length;
        await sleep.ms(minds.slow);
        const text = { text: `rep ${round}` };
        const posted = { type: "tool_use", id: `post-${round}`, name: "post", input: text };
        yield* soma.drain({
          role: "assistant",
          parts: [
            { type: "tool_use", id: `direct-${round}`, name: "direct", input: text },
            ...(minds.post ? [posted] : []),
          ],
          meta: { state: "tools" },
        });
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
  await next();
});

async function* microphone(script, hangup) {
  let clock = 0;
  for (const [at, word] of script) {
    await sleep.ms(at - clock);
    clock = at;
    yield { event: "/audio/packet", audio: { data: word, mime: "audio/pcm" } };
  }
  await sleep.ms(hangup);
}

let scenario;

const seated = async (chat = []) => {
  const thread = await scenario.createThread();
  thread.trait.HARNESSED = { ...thread.trait.HARNESSED, id: "director-mind" };
  thread.trait.CONVERSATIONAL = { ...thread.trait.CONVERSATIONAL, polish: { engaged: false } };
  await scenario.em.flush();
  for (const [role, text] of chat)
    await scenario.entities.turn.chain({
      role,
      parts: [{ type: "text", text }],
      thread: thread.id,
      mode: scenario.dewey.id,
    });
  return scenario.dewey.conversation.open({ thread: thread.id });
};

const called = async (script, hangup = 500, pair = null) => {
  Object.assign(minds, { actor: [], director: [], directed: [] });
  const held = pair ?? (await seated());
  scenario.em.clear();
  const packets = [];
  let audio = null;
  for await (const packet of await scenario.dewey.conversation.call.stream({
    source: microphone(script, hangup),
    thread: held.thread.id,
  })) {
    if (packet.event === "/audio/packet") audio ??= Date.now();
    packets.push(packet);
  }
  scenario.em.clear();
  return {
    ...held,
    packets,
    audio,
    chat: await scenario.entities.turn.history({ thread: held.thread.id }),
    said: await scenario.entities.turn.history({ thread: held.actorThread.id }),
    directed: await scenario.entities.turn.history({ thread: held.directorThread.id }),
  };
};

const kinds = (turn) => turn.parts.map((part) => part.type).join("+");

specimen.describe(
  "conversation call — /conversation/call/stream: the actor speaks on her thread, the director " +
    "steers on his, nothing is stored on the thread but what he posts",
  () => {
    specimen.beforeAll(async () => {
      scenario = await create({ faculties: [ear, speechFaculty(), actor, director] });
      scenario.dewey.module.conversation = conversation;
      scenario.dewey.trait.CONVERSATIONAL = { actor: { id: "actor-mind" }, director: { id: "director-mind" } };
      traits.mode.CONVERSATION(scenario.dewey, scenario.daemon)();
    });

    specimen.beforeEach(() => {
      Object.assign(minds, { slow: 60, pause: 0, fault: false, post: false });
    });

    specimen.afterAll(async () => {
      await scenario.orm.close();
    });

    specimen.it("a spoken turn is answered aloud; both turns stand on her thread alone", async () => {
      const { packets, said, chat } = await called([[0, "la ronda"]]);
      for (const packet of packets) specimen.expect([...Packet.Call.errors(packet)]).toEqual([]);
      const opened = packets.filter((packet) => packet.event === "/turn/open");
      specimen.expect(opened.map((packet) => packet.turn.role)).toEqual(["user", "assistant"]);
      specimen.expect(packets.some((packet) => packet.event === "/audio/packet")).toBe(true);
      const spoken = said.filter((turn) => turn.role !== "system");
      specimen.expect(spoken.map((turn) => turn.role)).toEqual(["user", "assistant"]);
      specimen.expect(spoken.map((turn) => turn.id)).toEqual(opened.map((packet) => packet.turn.id));
      specimen.expect(spoken[1].meta.state).toBe("complete");
      specimen.expect(chat).toEqual([]);
    });

    specimen.it("she never waits: her audio leaves before the director's round ends", async () => {
      minds.slow = 200;
      const { audio } = await called([[0, "la ronda"]]);
      specimen.expect(audio).toBeLessThan(minds.directed[0]);
    });

    specimen.it("her mind's request ends on the turn just heard", async () => {
      await called([[0, "la ronda"]]);
      specimen.expect(minds.actor.length).toBe(1);
      specimen.expect(minds.actor[0].turns.map(words)).toEqual(["la ronda"]);
      specimen.expect("tools" in minds.actor[0]).toBe(false);
      specimen.expect(minds.actor[0].settings.effort).toBe("none");
    });

    specimen.it("nothing directed and a chat to tell: the opening round runs first", async () => {
      const pair = await seated([
        ["user", "Can we do a short call?"],
        ["assistant", "Claro."],
      ]);
      const { directed } = await called([[250, "la ronda"]], 500, pair);
      const opening = words(minds.director[0].turns.at(-1));
      specimen.expect(opening).toContain("Can we do a short call?");
      specimen.expect(opening).toContain("Claro.");
      specimen.expect(opening).not.toContain("la ronda");
      specimen.expect(minds.actor[0].turns.map(words)).toEqual(["<direction>\nrep 1\n</direction> la ronda"]);
      specimen.expect(directed[0].role).toBe("user");
    });

    specimen.it("nothing directed and nothing to tell: no opening round, the first turn wakes one", async () => {
      const { directed } = await called([[0, "la ronda"]]);
      specimen.expect(minds.director.length).toBe(1);
      specimen.expect(words(minds.director[0].turns.at(-1))).toContain("la ronda");
      specimen
        .expect(directed.map((turn) => `${turn.role}:${kinds(turn)}`))
        .toEqual(["user:text", "assistant:tool_use", "user:tool_result", "assistant:text"]);
    });

    specimen.it("turns heard during one round wake one more round, not one each", async () => {
      minds.slow = 300;
      await called(
        [
          [0, "uno"],
          [150, "dos"],
          [300, "tres"],
        ],
        900,
      );
      specimen.expect(minds.director.length).toBe(2);
      const woken = words(minds.director[1].turns.at(-1));
      specimen.expect(woken).toContain("dos");
      specimen.expect(woken).toContain("tres");
      specimen.expect(woken).not.toContain(">\nuno\n<");
    });

    specimen.it("a direction written mid-call rides her next turn; her earlier request stays a prefix", async () => {
      await called(
        [
          [0, "la ronda"],
          [400, "la playa"],
        ],
        500,
      );
      specimen.expect(minds.actor[0].turns.map(words)).toEqual(["la ronda"]);
      specimen
        .expect(minds.actor[1].turns.map(words))
        .toEqual(["la ronda", "re: la ronda", "<direction>\nrep 1\n</direction> la playa"]);
      specimen.expect(minds.actor[1].turns.slice(0, 1)).toEqual(minds.actor[0].turns);
    });

    specimen.it("spoken over, the reply is stored interrupted and the director's round still lands", async () => {
      const { said, directed } = await called([
        [0, "la ronda"],
        [60, "espera"],
      ]);
      const replies = said.filter((turn) => turn.role === "assistant");
      specimen.expect(replies.map((turn) => turn.meta.state)).toEqual(["interrupted", "complete"]);
      specimen.expect(directed.some((turn) => kinds(turn).includes("tool_use"))).toBe(true);
    });

    specimen.it("a reply cut before its first word is not stored", async () => {
      minds.pause = 150;
      const { packets, said } = await called([
        [0, "la ronda"],
        [60, "espera"],
      ]);
      const replies = said.filter((turn) => turn.role === "assistant");
      specimen.expect(replies.map((turn) => turn.meta.state)).toEqual(["complete"]);
      const opened = packets.filter((packet) => packet.event === "/turn/open");
      specimen.expect(opened.map((packet) => packet.turn.role)).toEqual(["user", "user", "assistant"]);
    });

    specimen.it("an ear turn without a word cuts nothing and is not stored", async () => {
      const { said } = await called([
        [0, "la ronda"],
        [60, " "],
      ]);
      specimen.expect(said.filter((turn) => turn.role === "user").length).toBe(1);
      specimen.expect(said.find((turn) => turn.role === "assistant").meta.state).toBe("complete");
    });

    specimen.it("a thought is never spoken", async () => {
      const { packets } = await called([[0, "la ronda"]]);
      const spoken = packets
        .filter((packet) => packet.event === "/audio/packet")
        .map((packet) => packet.audio.data)
        .join("");
      specimen.expect(spoken).toBe("audio:re: la ronda");
    });

    specimen.it("a post during the call stands on the thread; the call's stream never carries it", async () => {
      minds.post = true;
      const { packets, chat, said } = await called([[0, "la ronda"]]);
      specimen.expect(chat.map((turn) => `${turn.role}: ${words(turn)}`)).toEqual(["assistant: rep 1"]);
      specimen.expect(said.filter((turn) => turn.role === "system").map(words)).toEqual(["rep 1"]);
      const carried = packets
        .filter((packet) => packet.event === "/part/delta")
        .map((packet) => packet.part.text);
      specimen.expect(carried.some((text) => text.includes("rep 1"))).toBe(false);
    });

    specimen.it("a mind that fails ends the call while the microphone still feeds", async () => {
      minds.fault = true;
      const began = Date.now();
      await specimen.expect(called([[0, "la ronda"]], 2000)).rejects.toThrow("the mind refused");
      specimen.expect(Date.now() - began).toBeLessThan(1500);
    });

    specimen.it("hung up mid-round, the director's round is still stored", async () => {
      minds.slow = 400;
      const { said, directed } = await called([[0, "la ronda"]], 200);
      const spoken = said.filter((turn) => turn.role !== "system");
      specimen.expect(spoken.map((turn) => turn.role)).toEqual(["user", "assistant"]);
      specimen.expect(directed.some((turn) => kinds(turn).includes("tool_result"))).toBe(true);
    });

    specimen.it("no conversation is open: the call is loud", async () => {
      const thread = await scenario.createThread();
      const calling = scenario.dewey.conversation.call.stream({
        source: microphone([], 0),
        thread: thread.id,
      });
      await specimen.expect(calling).rejects.toThrow("no conversation is open");
    });

    specimen.it("/conversation/verbatim/stream dictates and stores nothing", async () => {
      const pair = await seated();
      const packets = [];
      for await (const packet of await scenario.dewey.conversation.verbatim.stream({
        source: microphone([[0, "ciao"]], 0),
        thread: pair.thread.id,
      }))
        packets.push(packet);
      const text = packets.filter((packet) => packet.event === "/part/delta");
      specimen.expect(text.map((packet) => packet.part.text.trim())).toEqual(["ciao"]);
      scenario.em.clear();
      specimen.expect(await scenario.entities.turn.history({ thread: pair.thread.id })).toEqual([]);
    });

    specimen.it("no mouth in the cortex: no /call; no ear: no /verbatim either", async () => {
      const routes = async (faculties) => {
        const held = await create({ faculties });
        traits.mode.CONVERSATION(held.dewey, held.daemon)();
        const branches = Object.keys(shape.strip(held.dewey.aperture.branch("/conversation")).branches);
        await held.orm.close();
        return branches;
      };
      const mute = await routes([ear, actor]);
      specimen.expect(mute).toContain("verbatim");
      specimen.expect(mute).not.toContain("call");
      const whole = Object.keys(shape.strip(scenario.dewey.aperture.branch("/conversation")).branches);
      specimen.expect(whole).toContain("call");
    });
  },
);

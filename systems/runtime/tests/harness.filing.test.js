import { join } from "@std/path";
import { encodeBase64 } from "@std/encoding/base64";
import { belt, Path, shard, sleep, specimen, v, Vector } from "@vivalence/typology";
import { Runtime, traits } from "@vivalence/runtime";
import { create } from "./scenarios/cortex.js";
import { speechFaculty, textStream, textTurn } from "./scenarios/fixtures.js";

const BYTES = new TextEncoder().encode("OggS-a-voice-note");
const TAKEN = [{ type: "text" }, { type: "audio", mime: ["audio/ogg"] }, { type: "tool_result" }, { type: "tool_use" }];
const seen = [];

const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: {
    stream: {
      in: TAKEN,
      out: [{ type: "text" }],
      via: async (request) => {
        seen.push(request);
        return textStream("heard")();
      },
    },
    render: {
      in: TAKEN,
      out: [{ type: "text" }],
      via: async (request) => {
        seen.push(request);
        return textTurn("heard");
      },
    },
  },
};

const ear = {
  type: "verbatim",
  id: "filing-ear",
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

async function* microphone(words) {
  for (const word of words) yield { event: "/audio/packet", audio: { data: word, mime: "audio/pcm" } };
  await sleep.ms(400);
}

const VOICE = { valence: "the voice Dewey writes in", text: "Speak plainly." };
const DRILL = { valence: "Deals a drill.", input: { type: "object", properties: { verb: { type: "string" } } } };

let scenario;
let directory;

const noted = async (thread) => {
  const mount = join(directory, `${thread.id}.ogg`);
  await Deno.writeFile(mount, BYTES);
  return scenario.entities.file.upload({
    mode: scenario.fixtures.dewey,
    path: `${thread.id}.ogg`,
    mount,
    mime: "audio/ogg; codecs=opus",
    hash: thread.id,
    bytes: BYTES.length,
    thread: thread.id,
  });
};

const handed = (file) => ({
  type: "audio",
  mime: "audio/ogg; codecs=opus",
  data: encodeBase64(BYTES),
  file: file.id,
});

const drained = async (packets) => {
  for await (const _packet of packets);
};

specimen.describe("harness filing — a file part reaches a faculty as its bytes", () => {
  specimen.beforeAll(async () => {
    directory = await Deno.makeTempDir({ prefix: "viva-filing-" });
    scenario = await create({ faculties: [witness, ear, speechFaculty()] });
    const runtime = new Runtime({ mask: { manifest: { slug: "runtime" }, reference: new Path("/runtime/runtime") }, daemons: { [scenario.daemon.slug]: scenario.daemon } });
    scenario.dewey.aperture.branch("/harness").use(shard.context.bind("runtime", runtime));
    scenario.dewey.module.primer = new Vector().open({ nature: "voice", valence: VOICE.valence }, VOICE.text);
    traits.mode.PRIMER(scenario.dewey);
    scenario.dewey.tools = new Vector().open({ nature: "/drill", valence: DRILL.valence, input: DRILL.input }, () => ({ message: "dealt" }));
  });

  specimen.afterAll(async () => {
    await scenario.orm.close();
    await Deno.remove(directory, { recursive: true });
  });

  specimen.beforeEach(() => {
    seen.length = 0;
  });

  specimen.afterEach(() => {
    for (const part of seen.flatMap((request) => request.turns).flatMap((turn) => turn.parts))
      specimen.expect([...v.faults(v.primitives.hallucination.Part.Message, part)]).toEqual([]);
  });

  specimen.it("/dialogue: the file part is handed; the stored turn keeps the file", async () => {
    const thread = await scenario.createThread();
    const file = await noted(thread);
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "file", file: file.id }],
    });
    specimen.expect(seen[0].turns.at(-1).parts).toEqual([handed(file)]);
    scenario.em.clear();
    const stored = await scenario.entities.turn.history({ thread: thread.id });
    specimen.expect(stored[0].parts).toEqual([{ type: "file", file: file.id }]);
  });

  specimen.it("/object: a caller's file part is handed; its turns are not mutated", async () => {
    const thread = await scenario.createThread();
    const file = await noted(thread);
    const turns = [{ role: "user", parts: [{ type: "file", file: file.id }] }];
    await scenario.dewey.harness.object.render({ thread: thread.id, id: "witness", turns });
    specimen.expect(seen[0].turns.at(-1).parts).toEqual([handed(file)]);
    specimen.expect(turns).toEqual([{ role: "user", parts: [{ type: "file", file: file.id }] }]);
  });

  specimen.it("/call: a file part in the thread's history is handed to the mind", async () => {
    const thread = await scenario.createThread();
    const file = await noted(thread);
    await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "file", file: file.id }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    await drained(
      await scenario.dewey.harness.call.stream({
        source: microphone(["ciao"]),
        thread: thread.id,
        id: "witness",
      }),
    );
    specimen.expect(seen[0].turns[0].parts).toEqual([handed(file)]);
  });

  specimen.it("/dialogue: a buffer of an earlier turn is embedded; the stored turn is not mutated", async () => {
    const thread = await scenario.createThread();
    const turn = await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "look at this" }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const buffer = await scenario.entities.buffer.create({
      mode: scenario.dewey.id,
      mime: "text/javascript",
      data: { text: "const a = 1;" },
      thread: thread.id,
      turns: [turn.id],
    });
    await scenario.em.flush();
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "why does it fail?" }],
    });
    const [said, embedded] = seen[0].turns[0].parts;
    specimen.expect(seen[0].turns[0].parts).toHaveLength(2);
    specimen.expect(said).toEqual(turn.parts[0]);
    specimen.expect(embedded.type).toBe("text");
    specimen.expect(embedded.text).toContain(buffer.id);
    specimen.expect(embedded.text).toContain(buffer.mime);
    specimen.expect(embedded.text).toContain(JSON.stringify(buffer.data));
    specimen.expect(seen[0].turns[1].parts).toEqual([{ type: "text", text: "why does it fail?" }]);
    scenario.em.clear();
    const stored = await scenario.entities.turn.history({ thread: thread.id });
    specimen.expect(stored[0].parts).toEqual([{ type: "text", text: "look at this" }]);
  });

  specimen.it("/dialogue: a buffer edited between two requests is read fresh by the second", async () => {
    const thread = await scenario.createThread();
    const turn = await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "look at this" }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const buffer = await scenario.entities.buffer.create({
      mode: scenario.dewey.id,
      mime: "text/javascript",
      data: { text: "const a = 1;" },
      thread: thread.id,
      turns: [turn.id],
    });
    await scenario.em.flush();
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "why does it fail?" }],
    });
    scenario.em.clear();
    const edited = await scenario.entities.buffer.findOneOrFail({ id: buffer.id });
    edited.data = { text: "const a = 2;" };
    await scenario.em.flush();
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "and now?" }],
    });
    specimen.expect(seen[0].turns[0].parts[1].text).toContain(JSON.stringify({ text: "const a = 1;" }));
    specimen.expect(seen[1].turns[0].parts[1].text).toContain(JSON.stringify(edited.data));
    specimen.expect(seen[1].turns[0].parts[1].text).not.toContain(JSON.stringify({ text: "const a = 1;" }));
  });

  specimen.it("/dialogue: a buffer on an assistant turn that ends in tool_use rides after the tool_use", async () => {
    const thread = await scenario.createThread();
    const asked = await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "open the board" }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const calling = await scenario.entities.turn.chain({
      role: "assistant",
      parts: [{ type: "tool_use", id: "call-1", name: "surface", input: {} }],
      parent: asked.id,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "tool_result", id: "call-1", condition: "OK", product: { message: "surfaced" } }],
      parent: calling.id,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const buffer = await scenario.entities.buffer.create({
      mode: scenario.dewey.id,
      mime: "application/json",
      data: { board: "empty" },
      thread: thread.id,
      turns: [calling.id],
    });
    await scenario.em.flush();
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "what do you see?" }],
    });
    const [use, embedded] = seen[0].turns[1].parts;
    specimen.expect(seen[0].turns[1].role).toBe("assistant");
    specimen.expect(seen[0].turns[1].parts).toHaveLength(2);
    specimen.expect(use).toEqual(calling.parts[0]);
    specimen.expect(embedded.type).toBe("text");
    specimen.expect(embedded.text).toContain(JSON.stringify(buffer.data));
    specimen.expect(seen[0].turns[2].parts.map((part) => part.type)).toEqual(["tool_result"]);
  });

  specimen.it("/dialogue: a file a tool result names is handed right after the result", async () => {
    const thread = await scenario.createThread();
    const file = await noted(thread);
    const calling = await scenario.entities.turn.chain({
      role: "assistant",
      parts: [{ type: "tool_use", id: "call-1", name: "record", input: {} }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const result = { type: "tool_result", id: "call-1", condition: "OK", product: { file: [{ id: file.id }] } };
    await scenario.entities.turn.chain({
      role: "user",
      parts: [result],
      parent: calling.id,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "what was said?" }],
    });
    specimen.expect(seen[0].turns[1].parts).toEqual([result, handed(file)]);
    scenario.em.clear();
    const stored = await scenario.entities.turn.history({ thread: thread.id });
    specimen.expect(stored[1].parts).toEqual([result]);
  });

  specimen.it("/dialogue: a text file is handed inside its envelope", async () => {
    const thread = await scenario.createThread();
    const mount = join(directory, `${thread.id}.md`);
    await Deno.writeTextFile(mount, "# Tides\n");
    const file = await scenario.entities.file.upload({
      mode: scenario.fixtures.dewey,
      path: `${thread.id}.md`,
      mount,
      mime: "text/markdown",
      hash: `${thread.id}.md`,
      bytes: 8,
      thread: thread.id,
    });
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "file", file: file.id }],
    });
    specimen.expect(seen[0].turns.at(-1).parts).toEqual([
      {
        type: "text",
        text: belt.envelope.enclosed("file", { id: file.id, path: file.path, mime: file.mime }, "# Tides\n"),
        file: file.id,
      },
    ]);
  });

  specimen.it("/dialogue: a literal, a symbol and a note of an earlier turn are embedded, each in its envelope", async () => {
    const thread = await scenario.createThread();
    const turn = await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "what is this word?" }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    const literal = await scenario.entities.literal.create({
      slug: `casa.${thread.id}`,
      ontology: "word",
      symbol: { word: { lemma: "casa" } },
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    const symbol = await scenario.entities.symbol.create({
      slug: `noun.${thread.id}`,
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    const note = await scenario.entities.note.create({
      slug: `seen.${thread.id}`,
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    turn.literals.add(literal);
    turn.symbols.add(symbol);
    turn.notes.add(note);
    await scenario.em.flush();
    scenario.em.clear();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "and its kind?" }],
    });
    scenario.em.clear();
    const held = {
      literal: await scenario.entities.literal.findOneOrFail({ id: literal.id }),
      symbol: await scenario.entities.symbol.findOneOrFail({ id: symbol.id }),
      note: await scenario.entities.note.findOneOrFail({ id: note.id }),
    };
    specimen.expect(seen[0].turns[0].parts).toEqual([
      { type: "text", text: "what is this word?" },
      {
        type: "text",
        text: belt.envelope.enclosed(
          "literal",
          { id: held.literal.id, slug: held.literal.slug, ontology: held.literal.ontology },
          { symbol: held.literal.symbol, trait: held.literal.trait },
        ),
      },
      { type: "text", text: belt.envelope.enclosed("symbol", { id: held.symbol.id, slug: held.symbol.slug }, held.symbol.trait) },
      { type: "text", text: belt.envelope.enclosed("note", { id: held.note.id, slug: held.note.slug }, held.note.trait) },
    ]);
    const stored = await scenario.entities.turn.history({ thread: thread.id });
    specimen.expect(stored[0].parts).toEqual([{ type: "text", text: "what is this word?" }]);
  });

  specimen.it("/object: a mode part reads as the mode envelope, its traits detailed inside", async () => {
    const thread = await scenario.createThread();
    const turns = [{ role: "user", parts: [{ type: "mode", mode: scenario.fixtures.dewey.id }] }];
    await scenario.dewey.harness.object.render({ thread: thread.id, id: "witness", turns });
    const [open, inside, close] = seen[0].turns.at(-1).parts[0].text.split("\n");
    specimen.expect(seen[0].turns.at(-1).parts).toHaveLength(1);
    specimen.expect(
      open.startsWith(
        `<mode id="${scenario.dewey.id}" type="${scenario.dewey.manifest.type}" slug="${scenario.dewey.manifest.slug}"`,
      ),
    ).toBe(true);
    specimen.expect(Object.keys(JSON.parse(inside))).toEqual(scenario.dewey.manifest.traits);
    specimen.expect(close).toBe("</mode>");
  });

  specimen.it("/object: a thread, a primer and a tool part each read inside their envelope", async () => {
    const thread = await scenario.createThread();
    const home = `${scenario.daemon.reference.absolute}/mode/${scenario.dewey.manifest.type}/${scenario.dewey.manifest.slug}`;
    const turns = [
      {
        role: "user",
        parts: [
          { type: "thread", thread: thread.id },
          { type: "primer", reference: `${home}/voice` },
          { type: "tool", reference: `${home}/drill` },
        ],
      },
    ];
    await scenario.dewey.harness.object.render({ thread: thread.id, id: "witness", turns });
    scenario.em.clear();
    const held = await scenario.entities.thread.findOneOrFail({ id: thread.id });
    specimen.expect(seen[0].turns.at(-1).parts).toEqual([
      {
        type: "text",
        text: belt.envelope.enclosed(
          "thread",
          { id: held.id, name: held.trait.LABELED.name, phase: held.phase, buffers: held.counter },
          held.trait,
        ),
      },
      { type: "text", text: belt.envelope.enclosed("primer", { path: `${home}/voice`, valence: VOICE.valence }, VOICE.text) },
      { type: "text", text: belt.envelope.enclosed("tool", { path: `${home}/drill`, valence: DRILL.valence }, DRILL.input) },
    ]);
  });

  specimen.it("a file of another thread is not handed", async () => {
    const thread = await scenario.createThread();
    const file = await noted(await scenario.createThread());
    const turns = [{ role: "user", parts: [{ type: "file", file: file.id }] }];
    let fault = null;
    try {
      await scenario.dewey.harness.object.render({ thread: thread.id, id: "witness", turns });
    } catch (thrown) {
      fault = thrown;
    }
    specimen.expect(fault).not.toBe(null);
    specimen.expect(seen).toHaveLength(0);
  });
});

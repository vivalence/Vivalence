import { join } from "@std/path";
import { wrap } from "@mikro-orm/core";
import { create } from "../../../systems/runtime/tests/scenarios/cortex.js";
import { textTurn } from "../../../systems/runtime/tests/scenarios/fixtures.js";

const BYTES = new TextEncoder().encode("OggS-a-voice-note");
const TAKEN = [{ type: "text" }, { type: "audio", mime: ["audio/ogg"] }, { type: "tool_result" }, { type: "tool_use" }];
const seen = [];

const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: {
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

const directory = await Deno.makeTempDir({ prefix: "viva-embedders-" });
const scenario = await create({ faculties: [witness] });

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

const chained = (thread, parent, role, parts) =>
  scenario.entities.turn.chain({ role, parts, parent, thread: thread.id, mode: scenario.dewey.id });

const asking = (thread, parts) => scenario.dewey.harness.dialogue.render({ thread: thread.id, id: "witness", parts });

const CASES = {
  file: async (thread) => {
    const file = await noted(thread);
    await asking(thread, [{ type: "file", file: file.id }]);
    return { file: file.id };
  },
  tool_result: async (thread) => {
    const file = await noted(thread);
    const calling = await chained(thread, null, "assistant", [{ type: "tool_use", id: "call-1", name: "record", input: {} }]);
    await chained(thread, calling.id, "user", [
      { type: "tool_result", id: "call-1", condition: "OK", product: { file: [{ id: file.id }] } },
    ]);
    scenario.em.clear();
    await asking(thread, [{ type: "text", text: "what was said?" }]);
    return { file: file.id };
  },
  buffer: async (thread) => {
    const turn = await chained(thread, null, "user", [{ type: "text", text: "look at this" }]);
    const buffer = await scenario.entities.buffer.create({
      mode: scenario.dewey.id,
      mime: "text/javascript",
      data: { text: "const a = 1;" },
      thread: thread.id,
      turns: [turn.id],
    });
    await scenario.em.flush();
    scenario.em.clear();
    await asking(thread, [{ type: "text", text: "why does it fail?" }]);
    return { buffer: buffer.id };
  },
  related: async (thread) => {
    const turn = await chained(thread, null, "user", [{ type: "text", text: "what is this word?" }]);
    const literal = await scenario.entities.literal.create({
      slug: "abierto.adjective.feminine.singular",
      ontology: "word",
      symbol: { word: { gender: "feminine", lemma: "abierto", number: "singular", "part-of-speech": "adjective" }, proficiency: { cefr: "a1" } },
      traits: ["TRANSLATED"],
      trait: { TRANSLATED: { known: "open", learning: "abierta" } },
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    const symbol = await scenario.entities.symbol.create({
      slug: "proficiency.survival",
      traits: ["LABELED"],
      trait: { LABELED: { name: "Proficiency > Survival", description: "Bare minimum to operate in Spain on day one." } },
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    await scenario.entities.note.create({ slug: "seen", turn: turn.id, mode: scenario.dewey.id, daemon: scenario.daemon.slug });
    turn.literals.add(literal);
    turn.symbols.add(symbol);
    await scenario.em.flush();
    scenario.em.clear();
    await asking(thread, [{ type: "text", text: "and its kind?" }]);
    return {};
  },
  text: async (thread) => {
    const mount = join(directory, "tides.md");
    await Deno.writeTextFile(mount, "# Tides\n\nThe sea keeps its own clock.\n");
    const file = await scenario.entities.file.upload({
      mode: scenario.fixtures.dewey,
      path: "tides.md",
      mount,
      mime: "text/markdown",
      hash: thread.id,
      bytes: 36,
      thread: thread.id,
    });
    await asking(thread, [{ type: "file", file: file.id }]);
    return {};
  },
  "*": async (thread) => {
    const asked = await chained(thread, null, "user", [{ type: "text", text: "open the board" }]);
    const calling = await chained(thread, asked.id, "assistant", [
      { type: "thinking", text: "the board is closed" },
      { type: "tool_use", id: "call-1", name: "surface", input: {} },
    ]);
    await chained(thread, calling.id, "user", [
      { type: "tool_result", id: "call-1", condition: "OK", product: { message: "surfaced" } },
    ]);
    scenario.em.clear();
    await asking(thread, [{ type: "text", text: "what do you see?" }]);
    return {};
  },
};

const shown = (label, value) => console.log(`\n── ${label}\n${JSON.stringify(value, null, 2)}`);

try {
  const thread = await scenario.createThread();
  const held = await CASES[Deno.args[0]](thread);
  scenario.em.clear();
  const stored = await scenario.entities.turn.history({ thread: thread.id }, { populate: ["buffers"] });
  for (const [name, id] of Object.entries(held))
    shown(`the ${name} entity`, wrap(await scenario.entities[name].findOneOrFail({ id })).toPOJO());
  shown("the stored turns", stored.map((turn) => ({ role: turn.role, parts: turn.parts, buffers: turn.buffers.map((buffer) => buffer.id) })));
  shown("the request's turns, as the faculty got them", seen[0].turns);
} finally {
  await scenario.orm.close();
  await Deno.remove(directory, { recursive: true });
}

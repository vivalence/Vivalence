import { Signal, specimen, steer, Vector } from "@vivalence/typology";
import { traits } from "@vivalence/runtime";
import * as gestalten from "../gestalten/index.js";
import { create } from "./scenarios/cortex.js";
import { textTurn } from "./scenarios/fixtures.js";

const seen = [];
const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: {
    render: {
      in: [{ type: "text" }],
      out: [{ type: "text" }],
      via: async (request) => {
        seen.push(request);
        return textTurn("heard");
      },
    },
  },
};

const told = (text) => () => ({ type: "text", text });
const leaves = (vector) =>
  steer.trie
    .leaves(vector)
    .map((leaf) => leaf.steps.map((step) => step.nature).join("/"))
    .sort();
const worn = (module, domain) => {
  const mode = { module };
  traits.mode.EMBEDDING(mode, { domain });
  return mode;
};
const embed = (mode, part) => steer.dispatch.execute(mode.embedding, { part }, new Signal(part.type));
const note = { type: "note", note: { id: "n1", slug: "verb", trait: { RETAINED: { status: "learning" } } } };

specimen.describe("EMBEDDING — a mode's vector that turns a part into what a model reads: the default, then its domain's, then its own", () => {
  specimen.it("the default names every part a turn can hold that is not sent as it is", () => {
    specimen.expect(leaves(gestalten.embedding)).toEqual(["*", "buffer", "file", "literal", "mode", "note", "primer", "symbol", "thread", "tool"]);
  });

  specimen.it("a mode with none of its own wears the default; a plain part passes as it is", async () => {
    const mode = worn({});
    specimen.expect(leaves(mode.embedding)).toEqual(leaves(gestalten.embedding));
    specimen.expect(await embed(mode, { type: "text", text: "ciao" })).toEqual({ type: "text", text: "ciao" });
    specimen.expect((await embed(mode, note)).text).toBe('<note id="n1" slug="verb">\n{"RETAINED":{"status":"learning"}}\n</note>');
  });

  specimen.it("the mode's own is picked first; what it does not name stays the default's", async () => {
    const mode = worn({ embedding: new Vector().open("note", told("A NOTE, AS THE MODE TELLS IT")) });
    specimen.expect((await embed(mode, note)).text).toBe("A NOTE, AS THE MODE TELLS IT");
    specimen.expect(await embed(mode, { type: "text", text: "ciao" })).toEqual({ type: "text", text: "ciao" });
    specimen.expect(leaves(mode.embedding)).toEqual(leaves(gestalten.embedding));
  });

  specimen.it("the domain's sits between: it beats the default, the mode beats it", async () => {
    const domain = { embedding: new Vector().open("note", told("DOMAIN NOTE")).open("symbol", told("DOMAIN SYMBOL")) };
    const plain = worn({}, domain);
    specimen.expect((await embed(plain, note)).text).toBe("DOMAIN NOTE");
    const own = worn({ embedding: new Vector().open("note", told("MODE NOTE")) }, domain);
    specimen.expect((await embed(own, note)).text).toBe("MODE NOTE");
    specimen.expect((await embed(own, { type: "symbol", symbol: { id: "s1", slug: "greeting", trait: {} } })).text).toBe("DOMAIN SYMBOL");
  });

  specimen.it("a mode may name a part the default does not know", async () => {
    const mode = worn({ embedding: new Vector().open("card", (ctx) => ({ type: "text", text: `card ${ctx.part.front}` })) });
    specimen.expect((await embed(mode, { type: "card", front: "pan" })).text).toBe("card pan");
  });

  specimen.it("source is not mutated: a mode's graft leaves the default and its neighbour alone", async () => {
    worn({ embedding: new Vector().open("note", told("MINE")) });
    specimen.expect((await embed(worn({}), note)).text).toContain("<note");
    specimen.expect((await steer.dispatch.execute(gestalten.embedding, { part: note }, new Signal("note"))).text).toContain("<note");
  });

  specimen.it("the harness embeds a turn's parts through mode.embedding", async () => {
    const scenario = await create({ faculties: [witness] });
    scenario.dewey.embedding.graft(new Vector().open("thread", told("A THREAD, AS DEWEY TELLS IT")));
    const thread = await scenario.createThread();
    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [{ type: "text", text: "look at" }, { type: "thread", thread: thread.id }],
    });
    specimen.expect(seen.at(-1).turns.at(-1).parts.map((part) => part.text)).toEqual(["look at", "A THREAD, AS DEWEY TELLS IT"]);
    await scenario.orm.close();
  });
});

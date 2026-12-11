import { Connection, shape, specimen, Url, Vector } from "@vivalence/typology";
import * as catalog from "../../../../entities/mode/traits/index.js";

const served = () => {
  const conversation = new Vector().open("/open", () => null);
  conversation.branch("/actor").open("/stream", () => null).open("/hallucination", () => null);
  conversation.branch("/director").open("/stream", () => null).open("/hallucination", () => null);
  return { references: shape.strip(conversation) };
};

specimen.describe("ghost CONVERSATION — the client holds a mode's conversation the way it holds its harness", () => {
  specimen.it("the catalog names it, so a mode that wears CONVERSATION is wired", () => {
    specimen.expect(typeof catalog.CONVERSATION).toBe("function");
  });

  specimen.it("every leaf the runtime serves is a function on mode.conversation; the strip is kept as metadata", async () => {
    const asked = [];
    const mode = { connection: new Connection(new Url("http://probe.invalid"), {}), metadata: {} };
    mode.connection.call = async (route) => {
      asked.push(route);
      return served();
    };
    await catalog.CONVERSATION(mode);
    specimen.expect(asked).toEqual(["/metadata/conversation"]);
    specimen.expect(Object.keys(mode.metadata.conversation.references.branches).sort()).toEqual(["actor", "director", "open"]);
    for (const leaf of [mode.conversation.open, mode.conversation.actor.stream, mode.conversation.actor.hallucination, mode.conversation.director.stream, mode.conversation.director.hallucination])
      specimen.expect(typeof leaf).toBe("function");
  });

  specimen.it("a conversation that serves /call/stream grafts /call and /call/end; without it, none", async () => {
    const wired = async (strip) => {
      const mode = { connection: new Connection(new Url("http://probe.invalid"), {}), metadata: {}, repl: new Vector() };
      mode.connection.call = async () => strip;
      await catalog.CONVERSATION(mode);
      return Object.keys(shape.strip(mode.repl).branches);
    };
    const calling = new Vector().open("/open", () => null);
    calling.branch("/call").open("/stream", () => null);
    specimen.expect(await wired({ references: shape.strip(calling) })).toEqual(["call"]);
    specimen.expect(await wired(served())).toEqual([]);
  });
});

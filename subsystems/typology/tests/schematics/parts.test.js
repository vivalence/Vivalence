import { specimen, v } from "@vivalence/typology";

const { Part } = v.primitives.hallucination;

const fits = (schema, value) => [...v.faults(schema, value)].length === 0;

const PARTS = [
  [{ type: "text", text: "ciao" }, true, true],
  [{ type: "tool_use", id: "call-1", name: "look", input: {} }, true, true],
  [{ type: "tool_result", id: "call-1", product: { message: "seen" } }, true, true],
  [{ type: "thinking", text: "hm" }, true, true],
  [{ type: "alien", dialect: "anthropic", block: { type: "redacted_thinking" } }, true, true],
  [{ type: "file", file: "0190f5a0-0000-7000-8000-000000000000" }, true, false],
  [{ type: "mode", mode: "0190f5a0-0000-7000-8000-000000000000" }, true, false],
  [{ type: "thread", thread: "0190f5a0-0000-7000-8000-000000000000" }, true, false],
  [{ type: "image", mime: "image/png", data: "AAAA" }, false, true],
  [{ type: "audio", mime: "audio/ogg", data: "AAAA" }, false, true],
  [{ type: "video", mime: "video/mp4", data: "AAAA" }, false, true],
  [{ type: "document", mime: "application/pdf", data: "AAAA" }, false, true],
  [{ type: "object", data: { a: 1 } }, false, true],
  [{ type: "buffer", buffer: {} }, false, false],
  [{ type: "note" }, false, false],
];

specimen.describe("Part.Turn · Part.Message — what is stored, what is sent", () => {
  for (const [part, stored, sent] of PARTS)
    specimen.it(`${part.type}: a turn ${stored ? "holds" : "refuses"} it, a message ${sent ? "takes" : "refuses"} it`, () => {
      specimen.expect(fits(Part.Turn, part)).toBe(stored);
      specimen.expect(fits(Part.Message, part)).toBe(sent);
    });
});

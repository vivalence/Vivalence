import { belt, specimen } from "@vivalence/typology";

const { acting, telling, told, conversed } = belt.conversation;

const at = (second) => `2026-12-10T10:00:${String(second).padStart(2, "0")}.000Z`;
const turn = (id, role, second, text) => ({ id, role, createdAt: at(second), parts: [{ type: "text", text }] });
const used = (id, second, name) => ({
  id,
  role: "assistant",
  createdAt: at(second),
  parts: [{ type: "tool_use", id: `${id}.0`, name, input: { text: "x" } }],
});

const SAID = [
  turn("s1", "system", 3, "Ask bread."),
  turn("u1", "user", 10, "hola"),
  turn("a1", "assistant", 12, "How do you say bread?"),
  turn("s2", "system", 14, "Next: agua."),
  turn("u2", "user", 20, "pan"),
];

specimen.describe("belt.conversation — what each mind of a conversation is handed, folded from its threads", () => {
  specimen.it("acting: a direction rides in front of the learner's turn that follows it; nothing is cut", () => {
    const turns = acting(SAID);
    specimen.expect(turns.map((held) => held.role)).toEqual(["user", "assistant", "user"]);
    specimen.expect(turns[0].parts.map((part) => part.text)).toEqual(["<direction>\nAsk bread.\n</direction>", "hola"]);
    specimen.expect(turns[2].parts.map((part) => part.text)).toEqual(["<direction>\nNext: agua.\n</direction>", "pan"]);
    specimen.expect(acting(Array.from({ length: 40 }, (_, index) => turn(`t${index}`, index % 2 ? "assistant" : "user", index, "x"))).length).toBe(40);
  });

  specimen.it("acting: an earlier request is a prefix of a later one", () => {
    const before = acting(SAID.slice(0, 2));
    const after = acting(SAID);
    specimen.expect(after.slice(0, before.length)).toEqual(before);
  });

  specimen.it("acting: a direction after the last learner turn is not yet sent; a wordless turn never is", () => {
    specimen.expect(acting([...SAID, turn("s3", "system", 22, "Later.")]).length).toBe(3);
    specimen.expect(acting([{ id: "e", role: "assistant", createdAt: at(1), parts: [] }])).toEqual([]);
  });

  specimen.it("acting: a role it does not know is loud", () => {
    specimen.expect(() => acting([turn("x", "tool", 1, "x")])).toThrow();
  });

  specimen.it("acting: entities, whose createdAt is a Date, fold like the wire's turns", () => {
    const entities = SAID.map((held) => ({ ...held, createdAt: new Date(held.createdAt) }));
    specimen.expect(acting(entities)).toEqual(acting(SAID));
  });

  specimen.it("telling: each spoken turn is told once, named; a direction is never told", () => {
    const first = telling(SAID, []);
    specimen.expect(first.map((part) => part.text)).toEqual([
      '<said role="user" turn="u1">\nhola\n</said>',
      '<said role="assistant" turn="a1">\nHow do you say bread?\n</said>',
      '<said role="user" turn="u2">\npan\n</said>',
    ]);
    const wake = { id: "w1", role: "user", createdAt: at(21), parts: first.slice(0, 2) };
    specimen.expect(told([wake])).toEqual(["u1", "a1"]);
    specimen.expect(telling(SAID, [wake]).map((part) => part.text)).toEqual(['<said role="user" turn="u2">\npan\n</said>']);
  });

  specimen.it("telling: a turn that opened before a wake and sealed after it is still told", () => {
    const wake = { id: "w1", role: "user", createdAt: at(30), parts: telling(SAID.slice(0, 3), []) };
    specimen.expect(telling(SAID, [wake, used("d1", 31, "direct")]).map((part) => part.text)).toEqual(['<said role="user" turn="u2">\npan\n</said>']);
  });

  specimen.it("conversed: the thread's turns and each call's spoken turns, by time; a direction stays out", () => {
    const thread = [turn("c1", "user", 1, "Can we do a call?"), turn("p1", "assistant", 15, "como pan: no article."), turn("c2", "user", 40, "thanks")];
    specimen.expect(conversed(thread, [SAID]).map((held) => held.id)).toEqual(["c1", "u1", "a1", "p1", "u2", "c2"]);
    specimen.expect(conversed(thread, []).map((held) => held.id)).toEqual(["c1", "p1", "c2"]);
  });

  specimen.it("source is not mutated", () => {
    const before = JSON.stringify(SAID);
    acting(SAID);
    telling(SAID, []);
    conversed(SAID, [SAID]);
    specimen.expect(JSON.stringify(SAID)).toBe(before);
  });
});

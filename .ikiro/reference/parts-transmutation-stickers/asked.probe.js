import { shape, Signal, steer, v, Vector } from "@vivalence/typology";
import { match } from "../../../systems/ghost/gestalten/belt/catalog.js";
import { harness } from "../../../systems/ghost/gestalten/commands/content/harness.js";

const commands = new Vector()
  .graft(harness)
  .open(
    {
      nature: "/mode",
      valence: "move the thread",
      input: v.object({ reference: v.string(), slug: v.string().optional() }),
      query: { reference: "mode", "--slug": "mode" },
    },
    () => {},
  )
  .open(
    {
      nature: "/dock",
      valence: "two finite sets",
      input: v.object({ side: v.enum(["left", "right"]), view: v.enum(["full", "docked", "closed"]) }),
    },
    () => {},
  )
  .open(
    {
      nature: "/primer/pin",
      valence: "many of one set",
      input: v.object({ references: v.array(v.string()) }),
      query: { references: "primer" },
    },
    () => {},
  );

const stickers = new Vector()
  .open({ nature: "buffer", valence: "current buffer" }, () => {})
  .open(
    { nature: "buffer/:query", valence: "a buffer of this thread", query: { ":query": "buffer" } },
    () => {},
  );

const rows = (vector) =>
  steer.trie
    .leaves(vector)
    .map(({ steps }) => ({
      steps: steps.flatMap((step) => step.nature.split("/").filter((held) => held !== "")),
      input: steps.at(-1).input,
      query: steps.at(-1).query,
    }));

const members = (property) =>
  property.anyOf === undefined
    ? null
    : property.anyOf.filter((member) => Object.hasOwn(member, "const")).map((member) => member.const);

const SET = [
  [(row, key) => row.query !== undefined && key in row.query, (row, key) => ({ completer: row.query[key] })],
  [
    (row, key, name) => row.input !== undefined && name in row.input.properties && members(row.input.properties[name]) !== null,
    (row, key, name) => ({ members: members(row.input.properties[name]) }),
  ],
  [() => true, () => null],
];

const set = (row, key, name) => SET.find(([test]) => test(row, key, name))[1](row, key, name);

const stepped = (row, typed) =>
  row.steps.length === typed.length &&
  row.steps.slice(0, -1).every((step, index) => step === typed[index]) &&
  row.steps.at(-1).startsWith(":");

const named = (row, typed) =>
  row.steps.length === typed.length && row.steps.every((step, index) => step.startsWith(":") || step === typed[index]);

const PLACED = [
  [
    (keys, words) => words.length > 1 && words.at(-2).startsWith("--"),
    (keys, words) => ({ key: words.at(-2), name: words.at(-2).slice(2), filter: words.at(-1) }),
  ],
  [
    (keys, words, input) => input.properties[keys.at(-1)].type === "array" && words.length >= keys.length,
    (keys, words) => ({ key: keys.at(-1), name: keys.at(-1), filter: words.at(-1), ticked: words.slice(keys.length - 1, -1) }),
  ],
  [
    (keys, words) => words.length >= keys.length,
    (keys, words) => ({ key: keys.at(-1), name: keys.at(-1), filter: words.slice(keys.length - 1).join(" ") }),
  ],
  [() => true, (keys, words) => ({ key: keys[words.length - 1], name: keys[words.length - 1], filter: words.at(-1) })],
];

const asked = (held, draft) => {
  const [head, ...words] = draft.slice(1).split(" ");
  const typed = head.split("/");
  if (words.length === 0) {
    const row = held.find((candidate) => stepped(candidate, typed));
    if (row === undefined) return null;
    return { nature: row.steps.join("/"), parameter: row.steps.at(-1), filter: typed.at(-1), ...set(row, row.steps.at(-1), "") };
  }
  const row = held.find((candidate) => named(candidate, typed) && candidate.input !== undefined);
  if (row === undefined) return null;
  const flagged = row.query === undefined ? [] : Object.keys(row.query).filter((key) => key.startsWith("--"));
  const keys = Object.keys(row.input.properties).filter((key) => !flagged.includes(`--${key}`));
  const place = PLACED.find(([test]) => test(keys, words, row.input))[1](keys, words);
  const found = set(row, place.key, place.name);
  if (found === null) return null;
  return { nature: row.steps.join("/"), parameter: place.key, filter: place.filter, ...("ticked" in place && { ticked: place.ticked }), ...found };
};

const local = new Vector()
  .open("mode", (ctx) => ({
    complete: true,
    candidates: ctx.modes.map((mode) => ({ label: mode, value: mode })),
  }))
  .open("buffer", (ctx) => ({
    complete: true,
    candidates: ctx.thread.buffers.map((buffer) => ({ label: buffer.name, value: buffer.id })),
  }));

const far = new Vector().open("primer", (ctx) => ({
  complete: false,
  candidates: ctx.primers
    .filter((reference) => reference.includes(ctx.input.typed))
    .map((reference) => ({ label: reference, value: reference })),
}));

const farDie = { primers: ["/mode/teacher/dewey/grammar", "/mode/teacher/dewey/voice", "/runtime/fs"] };
const wire = JSON.parse(JSON.stringify(shape.strip(far)));
const wired = shape.repl.wire(wire, (path) => [
  { nature: path.at(-1) },
  (ctx) => steer.dispatch.execute(far, { ...farDie, input: { typed: ctx.typed } }, new Signal(path.join("/"))),
]);

const candidates = new Vector().graft(local, wired);

const die = {
  modes: ["/runtime/runtime/mode/teacher/chess", "/runtime/runtime/mode/teacher/dewey", "/runtime/runtime/mode/memo/memo"],
  thread: { buffers: [{ id: "b0", name: "Octopuses" }, { id: "b1", name: "Cuttlefish" }, { id: "b2", name: "Octopus garden" }] },
};

const ANSWERED = [
  [(ask) => ask === null, () => null],
  [(ask) => "members" in ask, (ask) => ({ complete: true, candidates: ask.members.map((member) => ({ label: String(member), value: member })) })],
  [() => true, (ask) => steer.dispatch.execute(candidates, { ...die, typed: ask.filter }, new Signal(ask.completer))],
];

const offered = async (held, draft) => {
  const ask = asked(held, draft);
  const answer = await ANSWERED.find(([test]) => test(ask))[1](ask);
  if (answer === null) return [ask, null];
  return [ask, answer.candidates.filter((candidate) => match(ask.filter, candidate.label) !== null).map((candidate) => candidate.value)];
};

const DRAFTS = [
  [rows(commands), "/tier fa"],
  [rows(commands), "/mode chess"],
  [rows(commands), "/mode chess teacher"],
  [rows(commands), "/mode x --slug dew"],
  [rows(commands), "/dock left "],
  [rows(commands), "/dock left do"],
  [rows(commands), "/primer/pin dewey"],
  [rows(commands), "/primer/pin /runtime/fs voi"],
  [rows(commands), "/tier"],
  [rows(commands), "/nothing x"],
  [rows(stickers), "@buffer/oct"],
  [rows(stickers), "@buffer/"],
  [rows(stickers), "@buffer"],
];

for (const [held, draft] of DRAFTS) {
  const [ask, values] = await offered(held, draft);
  console.log(draft.padEnd(30), JSON.stringify(ask === null ? null : { parameter: ask.parameter, filter: ask.filter, ...("ticked" in ask && { ticked: ask.ticked }), set: ask.completer ?? "enum" }), "→", JSON.stringify(values));
}
console.log("wire", JSON.stringify(wire));

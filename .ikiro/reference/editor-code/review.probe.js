import { Chunk } from "npm:@codemirror/merge@6.13.0";
import { Text } from "npm:@codemirror/state@6.7.6";

const DIFF = { scanLimit: 500 };

const text = (string) => Text.of(string.split("\n"));

const digest = async (string) => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(string));
  return [...new Uint8Array(bytes)].slice(0, 6).map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const hunks = async (path, base, disk) => {
  const chunks = Chunk.build(text(base), text(disk), DIFF);
  return Promise.all(
    chunks.map(async (chunk) => {
      const fromA = chunk.fromA;
      const toA = Math.min(chunk.toA, base.length);
      const fromB = chunk.fromB;
      const toB = Math.min(chunk.toB, disk.length);
      const id = await digest(`${path}\0${base.slice(fromA, toA)}\0${disk.slice(fromB, toB)}`);
      return { id, fromA, toA, fromB, toB };
    }),
  );
};

const apply = (base, disk, chosen) =>
  [...chosen]
    .sort((left, right) => right.fromA - left.fromA)
    .reduce((held, hunk) => held.slice(0, hunk.fromA) + disk.slice(hunk.fromB, hunk.toB) + held.slice(hunk.toA), base);

const SCOPES = [
  [(at) => at.file, "file"],
  [(at) => at.from !== at.to, "hunks"],
  [() => true, "hunk"],
];

const scoped = (pending, at) => {
  const [, scope] = SCOPES.find(([holds]) => holds(at));
  if (scope === "file") return pending;
  if (scope === "hunks") return pending.filter((hunk) => hunk.fromB < at.to && at.from < hunk.toB);
  return pending.filter((hunk) => hunk.fromB <= at.from && at.from <= hunk.toB);
};

const VERDICTS = {
  take: (base, disk, pending, chosen) => ({ base: apply(base, disk, chosen), disk }),
  drop: (base, disk, pending, chosen) => ({
    base,
    disk: apply(base, disk, pending.filter((hunk) => !chosen.includes(hunk))),
  }),
};

const verdict = async (act, path, state, at) => {
  const pending = await hunks(path, state.base, state.disk);
  if (at.id && !pending.some((hunk) => hunk.id === at.id)) return { refused: "stale", pending };
  const chosen = at.id ? pending.filter((hunk) => hunk.id === at.id) : scoped(pending, at);
  return VERDICTS[act](state.base, state.disk, pending, chosen);
};

const overlaps = (edit, hunk) =>
  edit.fromA === edit.toA
    ? hunk.fromB < edit.fromA && edit.fromA < hunk.toB
    : edit.fromA < hunk.toB && hunk.fromB < edit.toA;

const fold = async (path, base, before, after) => {
  const pending = await hunks(path, base, before);
  const edits = Chunk.build(text(before), text(after), DIFF).map((chunk) => ({
    fromA: chunk.fromA,
    toA: Math.min(chunk.toA, before.length),
    fromB: chunk.fromB,
    toB: Math.min(chunk.toB, after.length),
  }));
  const shift = (offset) =>
    pending
      .filter((hunk) => hunk.toB <= offset)
      .reduce((sum, hunk) => sum + (hunk.toB - hunk.fromB) - (hunk.toA - hunk.fromA), 0);
  const free = edits.filter((edit) => !pending.some((hunk) => overlaps(edit, hunk)));
  const mapped = free.map((edit) => ({
    fromA: edit.fromA - shift(edit.fromA),
    toA: edit.toA - shift(edit.fromA),
    fromB: edit.fromB,
    toB: edit.toB,
  }));
  return { base: apply(base, after, mapped), folded: free.length, joined: edits.length - free.length };
};

const holds = async (path, state) => apply(state.base, state.disk, await hunks(path, state.base, state.disk)) === state.disk;

const PATH = "src/mod.js";
const BASE = ["import a", "", "export const f = () => 1;", "export const g = () => 2;", "export const k = 4;", ""].join("\n");
const AGENT = ["import a", "import b", "", "export const f = () => b(1);", "export const g = () => 2;", "export const k = 4;", "export const h = 3;", ""].join("\n");

const report = async (label, state) => {
  const pending = await hunks(PATH, state.base, state.disk);
  console.log(label.padEnd(34), "hunks", pending.length, "· invariant", await holds(PATH, state));
  return pending;
};

const agent = { base: BASE, disk: AGENT };
const written = await report("agent wrote", agent);

const human = AGENT.replace("export const k = 4;", "export const k = 5;");
const outside = { ...agent, ...(await fold(PATH, agent.base, agent.disk, human)), disk: human };
await report("human saved outside every hunk", outside);
console.log("  base took his line", outside.base.includes("k = 5"), "· still lacks the agent's", !outside.base.includes("import b"));

const inside = AGENT.replace("b(1)", "b(10)");
const joined = await fold(PATH, agent.base, agent.disk, inside);
await report("human saved inside an agent hunk", { base: joined.base, disk: inside });
console.log("  folded", joined.folded, "· joined", joined.joined, "· base unchanged", joined.base === agent.base);

const caret = AGENT.indexOf("b(1)");
const taken = await verdict("take", PATH, agent, { from: caret, to: caret });
await report("take hunk at caret", taken);

const dropped = await verdict("drop", PATH, agent, { id: written.at(-1).id });
await report("drop last hunk by id", dropped);
console.log("  disk lost h", !dropped.disk.includes("h = 3"), "· kept f's edit", dropped.disk.includes("b(1)"));

const stale = await verdict("take", PATH, { base: agent.base, disk: inside }, { id: written[0].id });
console.log("take the id his edit changed".padEnd(34), "refused", stale.refused, "· current hunks", stale.pending.length);
const untouched = await verdict("take", PATH, { base: agent.base, disk: inside }, { id: written[1].id });
await report("take the id his edit left alone", untouched);

const all = await verdict("take", PATH, agent, { file: true });
console.log("take file".padEnd(34), "base equals disk", all.base === all.disk);
const none = await verdict("drop", PATH, agent, { file: true });
console.log("drop file".padEnd(34), "disk equals base", none.disk === none.base);

const span = await verdict("drop", PATH, agent, { from: AGENT.indexOf("import b"), to: AGENT.indexOf("h = 3") });
await report("drop a selection over both hunks", span);
console.log("  disk equals base", span.disk === span.base);
const one = await verdict("drop", PATH, agent, { from: 0, to: AGENT.indexOf("export const g") });
await report("drop a selection over the first", one);

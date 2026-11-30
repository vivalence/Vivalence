import { v } from "@vivalence/typology";
import { DatabaseSync } from "node:sqlite";

const { Part, Parts } = v.primitives.hallucination;

const Message = v.union([
  Part.Text,
  Part.Image,
  Part.Audio,
  Part.Video,
  Part.Document,
  Part.Object,
  Part.ToolUse,
  Part.ToolResult,
  Part.Thinking,
  Part.Alien,
]);

const Turn = v.union([
  Part.Text,
  Part.File,
  Part.ToolUse,
  Part.ToolResult,
  Part.Thinking,
  Part.Alien,
]);

const db = new DatabaseSync(Deno.args[0], { readOnly: true });
const turns = db.prepare("select id, parts from Turn").all();
const parts = turns.flatMap((turn) => Parts.decode(JSON.parse(turn.parts)));
const refused = (set) => parts.filter((part) => set.faults(part).length > 0);
const kinds = (held) => JSON.stringify(Object.groupBy(held, (part) => part.type), (key, value) => Array.isArray(value) ? value.length : value);

console.log("turns", turns.length, "parts", parts.length);
console.log("refused by Part.Turn   ", kinds(refused(Turn)));
console.log("refused by Part.Message", kinds(refused(Message)));

import { v } from "@vivalence/typology";

const { Part, Role, Meta } = v.primitives.hallucination;

const Message = v.object({
  role: Role,
  parts: v.array(Part.Any),
  meta: v.union([Meta, v.null()]).optional(),
});

const Turn = v.object({
  role: Role,
  parts: v.array(v.union([Part.Any, Part.File])),
  meta: v.union([Meta, v.null()]).optional(),
});

const note = { role: "user", parts: [{ type: "file", file: "01a21d5b-973b-7239-bd7c-648ef0893b15" }], meta: null };
const said = { role: "assistant", parts: [{ type: "text", text: "Oi!" }], meta: null };

console.log("voice note as Turn   ", Turn.faults(note).length);
console.log("voice note as Message", Message.faults(note).length);
console.log("text as Turn         ", Turn.faults(said).length);
console.log("text as Message      ", Message.faults(said).length);

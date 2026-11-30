import { v } from "@vivalence/typology";
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(Deno.args[0], { readOnly: true });
const { Parts, Turn } = v.primitives.hallucination;

for (const id of Deno.args.slice(1)) {
  const stored = db.prepare("select * from Turn where id = ?").get(id);
  const entity = {
    ...stored,
    parts: Parts.decode(JSON.parse(stored.parts)),
    meta: JSON.parse(stored.meta),
    files: db.prepare("select file_id from turn_files where turn_id = ?").all(id).map((held) => held.file_id),
    buffers: db.prepare("select buffer_id from buffer_turns where turn_id = ?").all(id).map((held) => held.buffer_id),
    notes: db.prepare("select id from Note where turn_id = ?").all(id).map((held) => held.id),
  };
  const hallucination = { role: entity.role, parts: entity.parts, meta: entity.meta };
  console.log(`=== ${id}\n--- entity.turn`);
  console.log(JSON.stringify(entity, null, 2));
  console.log("--- hallucination.turn");
  console.log(JSON.stringify(hallucination, null, 2));
  console.log("--- faults against hallucination.Turn:", JSON.stringify(Turn.faults(hallucination)));
}

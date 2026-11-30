import { create } from "../../../systems/runtime/tests/scenarios/cortex.js";

const scenario = await create({ faculties: [] });
const RELATIONS = [["buffers"], ["buffers", "literals", "symbols", "notes"]];

try {
  const thread = await scenario.createThread();
  let parent = null;
  for (let index = 0; index < 100; index++) {
    const turn = await scenario.entities.turn.chain({
      role: index % 2 === 0 ? "user" : "assistant",
      parts: [{ type: "text", text: `turn ${index}` }],
      parent,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    parent = turn.id;
  }
  await scenario.em.flush();
  for (const populate of RELATIONS) {
    const took = [];
    for (let run = 0; run < 30; run++) {
      scenario.em.clear();
      const started = performance.now();
      const held = await scenario.entities.turn.history({ thread: thread.id }, { populate });
      took.push(performance.now() - started);
      if (held.length !== 100) throw new Error(`held ${held.length}`);
    }
    took.sort((a, b) => a - b);
    console.log(`MEASURE ${populate.join(",")}: median ${took[15].toFixed(2)} ms over 100 turns`);
  }
} finally {
  await scenario.orm.close();
}

import { belt, Cortex, shape, steer } from "@vivalence/typology";
import { mountMode } from "@vivalence/runtime/scenarios";
import * as root from "../../../commons/harnesses/runtime/runtime-harness.viva.js";

const scenario = await mountMode(root, { cortex: new Cortex() });
try {
  const mode = scenario.mode;

  const primer = async (path) => {
    const node = shape.primer.nodes(mode.primer).find((held) => `/${held.nature}` === path);
    return belt.envelope.enclosed(
      "primer",
      { path, valence: node.valence, load: node.load },
      await shape.primer.read(mode.primer, path, { mode, runtime: scenario.daemon.runtime, thread: scenario.fixtures.thread }),
    );
  };

  const tool = (path) => {
    const leaf = steer.trie.leaves(mode.tools).find(
      (held) => `/${held.steps.map((step) => String(step.nature).replace(/^\//, "")).join("/")}` === path,
    );
    return belt.envelope.enclosed("tool", { path, valence: leaf.steps.at(-1).valence }, JSON.parse(JSON.stringify(leaf.steps.at(-1).input)));
  };

  const thread = (held) =>
    belt.envelope.enclosed(
      "thread",
      { id: held.id, name: held.trait.LABELED?.name, phase: held.phase, buffers: held.counter },
      held.trait,
    );

  for (const path of ["/identity", "/entity/thread"]) {
    const text = await primer(path);
    console.log(`── primer ${path}: ${text.length} chars\n${text.slice(0, 700)}${text.length > 700 ? " …" : ""}\n`);
  }
  for (const path of ["/fs/read", "/buffer/label"]) {
    const text = tool(path);
    console.log(`── tool ${path}: ${text.length} chars\n${text.slice(0, 900)}${text.length > 900 ? " …" : ""}\n`);
  }
  for (const stored of JSON.parse(await Deno.readTextFile(Deno.args[0]))) {
    const text = thread({ ...stored, trait: JSON.parse(stored.trait) });
    console.log(`── thread: ${text.length} chars\n${text}\n`);
  }
} finally {
  await scenario.orm.close();
}

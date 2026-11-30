import { atom } from "nanostores";
import { Cortex, ReplSignal, steer, Vector } from "@vivalence/typology";
import { mountMode } from "@vivalence/runtime/scenarios";
import * as ghost from "@vivalence/ghost";
import * as oracle from "../../../commons/playground/chaosmonkey/oracle/oracle.viva.js";

const settled = () => new Promise((wake) => setTimeout(wake, 0));
const scenario = await mountMode(oracle, { cortex: new Cortex().register([]) });
const metadata = await scenario.authedConn.branch("/mode/chaosmonkey/oracle").call("/metadata/harness");
const mode = {
  reference: { absolute: "/daemon/test-daemon/mode/chaosmonkey/oracle" },
  implements: (trait) => trait === "HARNESS",
  metadata: { harness: JSON.parse(JSON.stringify(metadata)) },
  repl: new Vector(),
  keymap: new Vector(),
};
const client = {
  modes: {},
  app: { bridge: new ghost.app.Bridge() },
  runtime: { entities: { mode: { $entities: atom([mode]) }, buffer: { find: async () => [] } } },
};
const terminal = Object.assign(new ghost.terminal.Terminal(), {
  client,
  controller: { stdout: { log: () => undefined, fault: (error) => console.log("FAULT", error.message) } },
});
terminal.thread = { id: "t1", mode, trait: { HARNESSED: { slugging: "deep" }, TOOLED: {}, PRIMED: {} } };
const commands = new Vector().graft(ghost.commands.system.repl);
Object.defineProperty(terminal.repl, "commands", { get: () => commands });
terminal.repl.dispatch = (line) => steer.dispatch.execute(commands, { terminal, client }, new ReplSignal(line));

console.log("stickers strip keys:", JSON.stringify(Object.keys(metadata.stickers.branches)));
console.log("mounted:", ghost.belt.harness.mounted(terminal.thread));
client.app.bridge.$draft.set("@");
for (const key of ["leader", "leader"]) terminal.legend.dispatch(key);
await settled();
await settled();
console.log("catalog:", JSON.stringify(terminal.repl.catalog.map((row) => row.nature)));
const draft = "@primer/";
client.app.bridge.$draft.set(draft);
console.log("completions:", JSON.stringify(ghost.belt.catalog.completions(terminal.repl.catalog, draft).map((c) => c.row.nature)));
console.log("asked:", JSON.stringify(ghost.belt.catalog.asked(terminal.repl.catalog, draft)));
console.log("served PRIMED:", JSON.stringify(ghost.belt.harness.served(terminal.thread, [mode]).PRIMED.map((entry) => entry.name)));
await terminal.repl.ask(draft).catch((error) => console.log("ASK FAULT", error.message));
const held = terminal.repl.candidates;
console.log("candidates:", held === null ? null : JSON.stringify({ count: held.count, written: held.candidates.map(ghost.belt.catalog.written) }));
await scenario.orm.close();
Deno.exit(0);

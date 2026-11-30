import { ReplSignal, Vector, steer } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";

const settled = () => new Promise((wake) => setTimeout(wake, 0));

const seat = () => {
  const client = {
    modes: {},
    app: { bridge: new ghost.app.Bridge() },
    dispatched: [],
    faults: [],
  };
  const stdout = { log: () => undefined, fault: (error) => client.faults.push(error.message) };
  const terminal = Object.assign(new ghost.terminal.Terminal(), { client, controller: { stdout } });
  const commands = new Vector()
    .open({ nature: "/dock", valence: "the dock", chord: "leader/d/d" }, () => "docked")
    .graft(ghost.commands.system.repl, ghost.commands.system.leader);
  Object.defineProperty(terminal.repl, "commands", { get: () => commands });
  terminal.repl.dispatch = (signal) => {
    client.dispatched.push(signal);
    return steer.dispatch.execute(commands, { terminal, client }, new ReplSignal(signal));
  };
  return terminal;
};

const SPOKEN = ["leader d d", "Leader D D.", "ciao", "leader ciao", "leader d"];

for (const spoken of SPOKEN) {
  const terminal = seat();
  for (const word of spoken.split(/\s+/)) terminal.legend.dispatch(word);
  await settled();
  console.log(
    JSON.stringify({
      spoken,
      dispatched: terminal.client.dispatched,
      held: terminal.legend.presses.backlog.map((signal) => signal.nature),
      chord: terminal.legend.chord === null ? null : Object.keys(terminal.legend.chord.branches),
      faults: terminal.client.faults,
    }),
  );
}

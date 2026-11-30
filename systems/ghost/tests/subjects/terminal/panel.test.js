import { atom } from "nanostores";
import { ReplSignal, Vector, shape, specimen, steer } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";

const settled = () => new Promise((wake) => setTimeout(wake, 0));

const STICKERS = new Vector()
  .open({ nature: "buffer", valence: "current buffer" }, () => undefined)
  .open(
    { nature: "buffer/:buffer", valence: "buffers of this thread", candidates: { ":buffer": "buffer" } },
    () => undefined,
  );

const BUFFERS = [
  { id: "b0", index: 0, traits: ["LABELED"], trait: { LABELED: { name: "Octopuses" } } },
  { id: "b1", index: 1, traits: ["LABELED"], trait: { LABELED: { name: "Cuttlefish" } } },
];

const seat = () => {
  const asked = [];
  const mode = {
    reference: { absolute: "/runtime/mode/teacher" },
    metadata: {
      harness: {
        stickers: JSON.parse(JSON.stringify(shape.strip(STICKERS))),
        tools: { branches: {} },
        primer: { branches: {} },
      },
    },
    implements: (trait) => trait === "HARNESS",
    repl: new Vector(),
    keymap: new Vector(),
  };
  const buffer = {
    find: (where, options) => {
      asked.push([where, options]);
      return Promise.resolve(BUFFERS);
    },
  };
  const client = {
    modes: {},
    app: { bridge: new ghost.app.Bridge() },
    runtime: { entities: { mode: { $entities: atom([]) }, buffer } },
  };
  const stdout = { log: () => undefined, fault: () => undefined };
  const terminal = Object.assign(new ghost.terminal.Terminal(), { client, controller: { stdout } });
  terminal.thread = { id: "t1", mode, trait: { HARNESSED: { slugging: false }, TOOLED: {}, PRIMED: {} } };
  const commands = new Vector()
    .open({ nature: "/dock", valence: "the dock" }, () => "docked")
    .graft(ghost.commands.system.repl);
  Object.defineProperty(terminal.repl, "commands", { get: () => commands });
  terminal.repl.dispatch = (line) =>
    steer.dispatch.execute(commands, { terminal, client }, new ReplSignal(line));
  return { terminal, bridge: client.app.bridge, asked };
};

const typed = async (terminal, draft) => {
  terminal.client.app.bridge.$draft.set(draft);
  await terminal.repl.ask(draft);
};

const pressed = async (terminal, ...keys) => {
  for (const key of keys) terminal.legend.dispatch(key);
  await settled();
  await settled();
};

const opened = async (terminal, draft) => {
  terminal.client.app.bridge.$draft.set(draft);
  await pressed(terminal, "leader", "leader");
  await terminal.repl.ask(terminal.client.app.bridge.draft);
};

const natures = (terminal) => terminal.repl.catalog.map((row) => row.nature);
const ids = (terminal) => terminal.repl.candidates.candidates.map((candidate) => candidate.id);

specimen.describe("the repl panel — one catalog for commands and stickers; a sticker's candidates are asked on the client; a pick writes the turn", () => {
  specimen.it("@ opening a turn's word opens the one catalog: the commands and the mode's stickers; the turn stays in the dock", async () => {
    const { terminal, bridge } = seat();
    specimen.expect(ghost.belt.catalog.opening("look at @")).toBe(true);
    await opened(terminal, "look at @");
    specimen.expect(natures(terminal)).toEqual(["/dock", "@buffer", "@buffer/:buffer"]);
    specimen.expect([bridge.draft, bridge.focus]).toEqual(["look at @", "repl.input"]);
  });

  specimen.it("@buffer/ asks the thread's buffers by index on the client; down, tab write the pick into the turn and close the repl", async () => {
    const { terminal, bridge, asked } = seat();
    await opened(terminal, "look at @");
    await typed(terminal, "look at @buffer/");
    specimen.expect(asked).toEqual([[{ thread: "t1" }, { orderBy: { index: "ASC" } }]]);
    specimen.expect(ids(terminal)).toEqual(["b0", "b1"]);
    await pressed(terminal, "down");
    specimen.expect(bridge.selected).toBe(1);
    await pressed(terminal, "tab");
    specimen.expect([bridge.draft, bridge.focus, terminal.repl.catalog, terminal.repl.candidates])
      .toEqual(["look at @buffer/1 ", "dock.input", null, null]);
  });

  specimen.it("a sticker row fills up to its parameter and the repl stays; the typed term narrows the candidates", async () => {
    const { terminal, bridge } = seat();
    await opened(terminal, "@");
    await typed(terminal, "@bu");
    specimen.expect(terminal.repl.candidates).toBe(null);
    await pressed(terminal, "down", "tab");
    specimen.expect([bridge.draft, bridge.focus]).toEqual(["@buffer/", "repl.input"]);
    await typed(terminal, "@buffer/cutt");
    specimen.expect(ids(terminal)).toEqual(["b1"]);
  });

  specimen.it("esc closes the repl and keeps a turn; a command line it drops", async () => {
    const { terminal, bridge } = seat();
    await opened(terminal, "look at @bu");
    await pressed(terminal, "esc");
    specimen.expect([bridge.draft, terminal.repl.catalog]).toEqual(["look at @bu", null]);
    await opened(terminal, "/");
    await typed(terminal, "/do");
    await pressed(terminal, "esc");
    specimen.expect([bridge.draft, terminal.repl.catalog]).toEqual(["", null]);
  });

  specimen.it("an answer for a draft that changed meanwhile is dropped", async () => {
    const { terminal, bridge } = seat();
    await opened(terminal, "@");
    bridge.$draft.set("@buffer/cutt");
    await terminal.repl.ask("@buffer/cu");
    specimen.expect(terminal.repl.candidates).toBe(null);
  });
});

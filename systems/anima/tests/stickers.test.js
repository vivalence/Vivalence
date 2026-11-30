import * as esbuild from "esbuild";
import { atom } from "nanostores";
import { ReplSignal, shape as strip, specimen, steer, Vector } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";
import { compile, fire, screen, settle } from "@vivalence/drapes/scenarios";
import { oracle, shape } from "../../../subsystems/drapes/tests/parts/oracle.js";

const DOCK = new URL("../src/skins/chrome/panels/dock/", import.meta.url).pathname;
const PARTS = new URL("../../../subsystems/drapes/parts.js", import.meta.url).pathname;
const GESTALTEN = new URL("../../ghost/gestalten/", import.meta.url).pathname;
const NODE_MODULES = new URL("../../../node_modules/", import.meta.url).pathname;

const ENTRY = `
import { createComponent } from "solid-js";
import * as ambient from "../../ambient/index.js";
import { Textarea } from "./textarea.jsx";
import { Repl } from "../repl/repl.jsx";
export { render } from "solid-js/web";
export const Mounted = (props) =>
  createComponent(ambient.app.Provider, {
    value: props.app,
    get children() {
      return createComponent(ambient.terminal.Provider, {
        value: props.terminal,
        get children() {
          return [createComponent(Textarea, {}), createComponent(Repl, {})];
        },
      });
    },
  });
`;

const GHOST = `
export { ambient } from "${GESTALTEN}ambient.js";
export * as belt from "${GESTALTEN}belt/index.js";
`;

const seams = {
  name: "dock-seams",
  setup(build) {
    build.onResolve({ filter: /^@vivalence\/drapes\/solid$/ }, () => ({ path: PARTS }));
    build.onResolve({ filter: /^@vivalence\/ghost$/ }, () => ({
      path: "ghost",
      namespace: "ghost",
    }));
    build.onLoad({ filter: /.*/, namespace: "ghost" }, () => ({
      contents: GHOST,
      loader: "js",
      resolveDir: GESTALTEN,
    }));
  },
};

const bundle = async () => {
  const result = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: DOCK, loader: "js" },
    bundle: true,
    format: "esm",
    platform: "browser",
    write: false,
    external: ["@vivalence/typology", "@vivalence/dapper", "@vivalence/paladin", "nanostores"],
    nodePaths: [NODE_MODULES],
    plugins: [seams, compile],
    logLevel: "silent",
  });
  await esbuild.stop();
  const directory = await Deno.makeTempDir({ prefix: "anima-dock-" });
  await Deno.writeTextFile(`${directory}/dock.js`, result.outputFiles[0].text);
  return await import(`file://${directory}/dock.js`);
};

const dock = await bundle();

const STICKERS = new Vector()
  .open({ nature: "buffer", valence: "current buffer" }, () => undefined)
  .open(
    { nature: "buffer/:buffer", valence: "buffers", candidates: { ":buffer": "buffer" } },
    () => undefined,
  );

const BUFFERS = [
  { id: "b0", index: 0, traits: ["LABELED"], trait: { LABELED: { name: "Octopuses" } } },
  { id: "b1", index: 1, traits: ["LABELED"], trait: { LABELED: { name: "Cuttlefish" } } },
];

const moded = (id, type, slug) => ({
  id,
  type,
  slug,
  traits: [],
  metadata: {},
  reference: { absolute: `/runtime/house/mode/${type}/${slug}` },
});

const MODES = [moded("m1", "coach", "practice"), moded("m2", "teacher", "francesca")];

const MODE = {
  repl: new Vector(),
  keymap: new Vector(),
  implements: (trait) => trait === "HARNESS",
  daemon: { $status: atom({ code: "HEALTHY" }) },
  reference: { absolute: "/runtime/mode/teacher" },
  metadata: {
    harness: {
      stickers: JSON.parse(JSON.stringify(strip.strip(STICKERS))),
      tools: { branches: {} },
      primer: { branches: {} },
    },
  },
};

const seated = () => {
  const dispatched = [];
  const faults = [];
  const client = {
    modes: {},
    mask: { trait: {} },
    app: { bridge: new ghost.app.Bridge() },
    runtime: {
      lighthouse: { user: { trait: {} } },
      entities: {
        activity: { $entities: atom([]) },
        terminal: { $entities: atom([]) },
        thread: {
          $entities: atom([]),
          updateOne: (where, data) =>
            Promise.resolve({ id: where.id, mode: MODES.find((mode) => mode.id === data.mode) }),
        },
        mode: { $entities: atom(MODES), find: () => Promise.resolve(MODES) },
        buffer: { find: () => Promise.resolve(BUFFERS) },
      },
    },
  };
  client.app.client = client;
  const stdout = { log: () => undefined, fault: (error) => faults.push(error.message) };
  const seats = [];
  const terminal = Object.assign(new ghost.terminal.Terminal(), {
    client,
    controller: { stdout },
    setThread: (thread) => Promise.resolve(seats.push(thread)),
  });
  terminal.thread = {
    id: "thread-1",
    mode: MODE,
    trait: { HARNESSED: { slugging: false }, TOOLED: {}, PRIMED: {} },
  };
  const commands = new Vector()
    .open({ nature: "/dock", valence: "the dock" }, () => "docked")
    .graft(ghost.commands.system.repl, ghost.commands.content.mode);
  Object.defineProperty(terminal.repl, "commands", { get: () => commands });
  terminal.repl.dispatch = (line) => {
    dispatched.push(line);
    if (!line.startsWith("/")) return Promise.resolve();
    const signal = new ReplSignal(line);
    return steer.dispatch.execute(commands, { terminal, client, signal }, signal);
  };
  const rig = screen(() => dock.Mounted({ app: client.app, terminal }), { render: dock.render });
  return { bridge: client.app.bridge, terminal, dispatched, faults, seats, rig };
};

const typed = async (field, text) => {
  field.value = text;
  fire(field, "input");
  for (const _ of [0, 1, 2, 3]) await settle();
};

const texts = (rig, selector) => [...rig.target.querySelectorAll(selector)].map((held) => held.textContent);
const dockInput = (rig) => rig.target.querySelector("#textarea");
const replInput = (rig) => rig.target.querySelector("#repl");

specimen.describe("anima dock.input and the repl panel — @ opens the one catalog; a sticker's candidates are picked in the panel; the chips sit above the line", () => {
  specimen.it("@ opening a word in the dock opens the repl on the stickers; the turn stays in the dock, the repl holds the @ word", async () => {
    const { rig, bridge, faults } = seated();
    await typed(dockInput(rig), "look at @");
    specimen.expect([replInput(rig).value, dockInput(rig).value, bridge.focus])
      .toEqual(["@", "look at @", "repl.input"]);
    specimen.expect(texts(rig, ".prow .nat")).toEqual(["@buffer", "@buffer/:buffer"]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("@buffer/ in the repl lists the buffers; a click writes the pick into the turn, the dock comes back with its chip", async () => {
    const { rig, bridge, faults } = seated();
    await typed(dockInput(rig), "look at @");
    await typed(replInput(rig), "@buffer/");
    specimen.expect([replInput(rig).value, dockInput(rig).value])
      .toEqual(["@buffer/", "look at @buffer/"]);
    specimen.expect(texts(rig, ".chooser .crow")).toEqual(["0Octopuses", "1Cuttlefish"]);
    fire(rig.target.querySelectorAll(".chooser .crow")[1], "click");
    for (const _ of [0, 1, 2, 3]) await settle();
    specimen.expect([bridge.draft, replInput(rig), dockInput(rig).value, bridge.focus])
      .toEqual(["look at @buffer/1 ", null, "look at @buffer/1 ", "dock.input"]);
    specimen.expect(texts(rig, ".atts .att")).toEqual(["@buffer/1✕"]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("enter on a term a candidate already writes sends the turn", async () => {
    const { rig, bridge, dispatched, faults } = seated();
    await typed(dockInput(rig), "@");
    await typed(replInput(rig), "@buffer/1");
    specimen.expect(texts(rig, ".chooser .crow")).toEqual(["1Cuttlefish"]);
    fire(replInput(rig), "keydown", { key: "Enter" });
    for (const _ of [0, 1, 2, 3]) await settle();
    specimen.expect([dispatched.at(-1), bridge.draft]).toEqual(["@buffer/1", ""]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("enter on a sticker row completes it inside the turn and closes the repl; the turn is not sent", async () => {
    const { rig, bridge, dispatched, faults } = seated();
    await typed(dockInput(rig), "this is a message to @");
    await typed(replInput(rig), "@buffer");
    fire(replInput(rig), "keydown", { key: "Enter" });
    for (const _ of [0, 1, 2, 3]) await settle();
    specimen.expect([bridge.draft, dockInput(rig).value, replInput(rig), bridge.focus])
      .toEqual([
        "this is a message to @buffer ",
        "this is a message to @buffer ",
        null,
        "dock.input",
      ]);
    specimen.expect(dispatched.filter((line) => !line.startsWith("/"))).toEqual([]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("/mode and a space list the modes; the repl's own line filters them; enter fills the pick, enter again moves the thread", async () => {
    const { rig, bridge, dispatched, faults, seats } = seated();
    await typed(dockInput(rig), "/");
    await typed(replInput(rig), "/mode ");
    specimen.expect(texts(rig, ".chooser .crow")).toEqual(["coach/practice", "teacher/francesca"]);
    specimen.expect(rig.target.querySelector(".chooser .cf")).toBe(null);
    await typed(replInput(rig), "/mode fra");
    specimen.expect(texts(rig, ".chooser .crow")).toEqual(["teacher/francesca"]);
    fire(replInput(rig), "keydown", { key: "Enter" });
    for (const _ of [0, 1, 2, 3]) await settle();
    specimen.expect([bridge.draft, replInput(rig).value])
      .toEqual(["/mode teacher/francesca ", "/mode teacher/francesca "]);
    fire(replInput(rig), "keydown", { key: "Enter" });
    for (const _ of [0, 1, 2, 3]) await settle();
    specimen.expect([dispatched.at(-1), seats.map((thread) => thread.mode.slug), bridge.draft])
      .toEqual(["/mode teacher/francesca ", ["francesca"], ""]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("space accepts the highlighted row: /mo becomes /mode and lists the modes, /mode fra the pick", async () => {
    const { rig, bridge, dispatched, faults } = seated();
    await typed(dockInput(rig), "/");
    await typed(replInput(rig), "/mo");
    await typed(replInput(rig), "/mo ");
    specimen.expect([bridge.draft, texts(rig, ".chooser .crow")])
      .toEqual(["/mode ", ["coach/practice", "teacher/francesca"]]);
    await typed(replInput(rig), "/mode fra");
    await typed(replInput(rig), "/mode fra ");
    specimen.expect([bridge.draft, bridge.focus])
      .toEqual(["/mode teacher/francesca ", "repl.input"]);
    specimen.expect(dispatched.filter((line) => line.startsWith("/mode"))).toEqual([]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });

  specimen.it("space types itself when nothing fills: after a whole command, after its words, in a turn's sticker it closes", async () => {
    const commanded = seated();
    await typed(dockInput(commanded.rig), "/");
    await typed(replInput(commanded.rig), "/dock");
    await typed(replInput(commanded.rig), "/dock ");
    await typed(replInput(commanded.rig), "/dock lef");
    await typed(replInput(commanded.rig), "/dock lef ");
    specimen.expect(commanded.bridge.draft).toBe("/dock lef ");
    specimen.expect(commanded.faults).toEqual([]);
    commanded.rig.close();
    const stuck = seated();
    await typed(dockInput(stuck.rig), "look at @");
    await typed(replInput(stuck.rig), "@bu");
    await typed(replInput(stuck.rig), "@bu ");
    specimen.expect([stuck.bridge.draft, replInput(stuck.rig), stuck.bridge.focus])
      .toEqual(["look at @buffer ", null, "dock.input"]);
    specimen.expect(stuck.faults).toEqual([]);
    stuck.rig.close();
  });

  specimen.it("deleting the @ in the repl closes it; the turn keeps what is left", async () => {
    const { rig, bridge, faults } = seated();
    await typed(dockInput(rig), "look at @");
    await typed(replInput(rig), "");
    specimen.expect([bridge.draft, dockInput(rig).value, replInput(rig), bridge.focus])
      .toEqual(["look at ", "look at ", null, "dock.input"]);
    specimen.expect(faults).toEqual([]);
    rig.close();
  });
});

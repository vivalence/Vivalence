import * as esbuild from "esbuild";
import { atom } from "nanostores";
import { Vector, soma, specimen } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";
import { compile, fire, screen, settle } from "@vivalence/drapes/scenarios";
import { oracle, shape } from "../../../subsystems/drapes/tests/parts/oracle.js";

const DOCK = new URL("../../../systems/anima/src/skins/chrome/panels/dock/", import.meta.url).pathname;
const PARTS = new URL("../../../subsystems/drapes/parts.js", import.meta.url).pathname;
const GESTALTEN = new URL("../../../systems/ghost/gestalten/", import.meta.url).pathname;
const NODE_MODULES = new URL("../../../node_modules/", import.meta.url).pathname;

const ENTRY = `
import { createComponent } from "solid-js";
import * as ambient from "../../ambient/index.js";
import { Textarea } from "./textarea.jsx";
export { render } from "solid-js/web";
export const Mounted = (props) =>
  createComponent(ambient.app.Provider, {
    value: props.app,
    get children() {
      return createComponent(ambient.terminal.Provider, {
        value: props.terminal,
        get children() {
          return createComponent(Textarea, {});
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

const absent = (rig, selector) => rig.target.querySelector(selector) === null;

const popover = (rig) => shape(rig.target.querySelector(".pcw")).split("\n").slice(1).join("\n");

const HEARD = [
  { event: "/turn/open", turn: { role: "user", id: "turn-1" } },
  { event: "/part/open", index: 0, part: { type: "text", text: "" } },
  { event: "/part/delta", index: 0, part: { text: "Vado al mercato." } },
  { event: "/part/close", index: 0 },
  { event: "/turn/close", turn: { meta: {} } },
  { event: "/turn/open", turn: { role: "user", id: "turn-2" } },
  { event: "/part/open", index: 0, part: { type: "text", text: "" } },
  { event: "/part/delta", index: 0, part: { text: "poi " } },
  { event: "/part/draft", index: 0, part: { text: "torno a" } },
];

const heard = (count) => HEARD.slice(0, count).reduce(soma.transcript, { turns: [], open: null });

const moded = (repl) => ({ repl, implements: (trait) => trait === "HARNESS", daemon: { $status: atom({ code: "HEALTHY" }) } });

const EARLESS = moded(new Vector());

const EARED = moded(new Vector().graft(ghost.commands.content.dictate));

const seated = (mode) => {
  const sent = [];
  const app = {
    bridge: {
      $draft: atom(""),
      $focus: atom("dock.input"),
      $selected: atom(0),
      $dictation: atom(null),
      $dictationFault: atom(null),
      $call: atom(null),
      $uploads: atom([]),
    },
    client: { runtime: { $status: atom({ code: "HEALTHY" }), entities: { activity: { $entities: atom([]) }, terminal: { $entities: atom([]) }, thread: { $entities: atom([]) } } } },
  };
  const terminal = {
    client: { app, modes: {} },
    $thread: atom({ id: "thread-1", mode }),
    get thread() {
      return this.$thread.get();
    },
    get mode() {
      return this.thread === null ? null : this.thread.mode;
    },
    legend: { dispatch: () => {} },
    dock: { lens: ["turns", "harness", "repl"] },
    controller: { stdout: { fault: (error) => sent.push(error) } },
  };
  terminal.repl = new ghost.terminal.Repl(terminal);
  terminal.repl.dispatch = (signal) => {
    sent.push(signal);
    return Promise.resolve();
  };
  const rig = screen(() => dock.Mounted({ app, terminal }), { render: dock.render });
  return { app, terminal, sent, rig };
};

const svg = (rem, drawn) => `<svg style="width:${rem}rem;height:${rem}rem">${drawn}</svg>`;
const CHEV2 = svg(0.875, "<path></path>");
const MIC = svg(1, "<rect></rect><path></path>");
const UP = svg(1, "<path></path>");
const STOP = svg(0.875, "<rect></rect>");

specimen.describe("probe: /mode moves the seated thread in place", () => {
  specimen.it("the same thread entity, its mode swapped, the terminal's store set again", async () => {
    const harnessless = { repl: new Vector(), implements: () => false, daemon: { $status: atom({ code: "HEALTHY" }) } };
    const { rig, terminal, app } = seated(harnessless);
    const mic = () => [rig.target.querySelector(".mic").className, rig.target.querySelector(".mic").title];
    await settle();
    console.log("before", mic());
    const thread = terminal.thread;
    thread.mode = EARED;
    terminal.$thread.set(thread);
    app.client.runtime.entities.thread.$entities.set([thread]);
    await settle();
    console.log("after ", mic(), "thread.mode.implements(HARNESS)", terminal.thread.mode.implements("HARNESS"));
    rig.close();
  });
});

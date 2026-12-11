import { compile, fire, screen, settle, words } from "@vivalence/drapes/scenarios";
import * as esbuild from "esbuild";
import { atom } from "nanostores";
import { tokens } from "@vivalence/dapper";
import { Controller, Cortex, Span, Vector } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";

const KINDS = [
  "text",
  "image",
  "audio",
  "video",
  "document",
  "object",
  "tool_use",
  "tool_result",
  "thinking",
].map((type) => ({ type }));
const ANY = { in: KINDS, out: KINDS };

export { fire, settle, words };

const SKIN = new URL("../src/skins/", import.meta.url).pathname;
const PARTS = new URL("../../../subsystems/drapes/parts.js", import.meta.url).pathname;
const NODE_MODULES = new URL("../../../node_modules/", import.meta.url).pathname;
const ENTRY = `export * from "./panes/index.js"; export * from "./renderers.js"; export * from "./surface.js"; export { render } from "solid-js/web"; export { forgetting, screen } from "./screen.js";`;

const drapes = {
  name: "drapes-parts",
  setup(build) {
    build.onResolve({ filter: /^@vivalence\/drapes\/solid$/ }, () => ({ path: PARTS }));
  },
};

const bundle = async () => {
  const result = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: SKIN, loader: "js" },
    bundle: true,
    format: "esm",
    platform: "browser",
    write: false,
    external: ["@vivalence/typology", "@vivalence/ghost", "@vivalence/dapper", "nanostores"],
    nodePaths: [NODE_MODULES],
    plugins: [drapes, compile],
    logLevel: "silent",
  });
  await esbuild.stop();
  const directory = await Deno.makeTempDir({ prefix: "anima-skin-" });
  await Deno.writeTextFile(`${directory}/skin.js`, result.outputFiles[0].text);
  return await import(`file://${directory}/skin.js`);
};

export const skin = await bundle();

export const paint = (part) => screen(part, { render: skin.render });

const turned = (role, at, parts) => ({ role, createdAt: at, parts });

export const world = () => {
  const sent = [];
  const controller = new Controller({ stdout: new Span("anima") });
  const client = new ghost.client.Client({
    controller,
    mask: { manifest: { slug: "anima", type: "client" }, trait: {} },
    skin: skin.screen({ kind: "dom", places: ["cell", "frame"], narrow: false, width: 1280, height: 800, palette: () => tokens.kebab("northsea", "2") }),
  });
  client.skin.$sidebar.set(true);
  const lighthouse = Object.assign(new ghost.entities.lighthouse.Lighthouse(), { stdout: controller.stdout.branch("lighthouse"), manifest: { type: "lighthouse", slug: "lighthouse", traits: ["AUTOLOGIN"] } });
  const chat = { type: "chat", slug: "chat", traits: ["HARNESS"], repl: new Vector(), keymap: new Vector(), daemon: null, reference: { absolute: "/runtime/stub/mode/chat/chat" }, implements: (trait) => trait === "HARNESS", metadata: { harness: { references: { branches: {} }, primer: { branches: { identity: { effect: {} }, hello: { meta: { load: "lazy" }, branches: { greet: { effect: {} } } } } }, tools: { branches: { fs: { branches: { tree: { effect: {} } } }, shell: { branches: { run: { effect: {} } } } } }, home: "/runtime/stub/mode/chat/chat", index: { TOOLED: [{ reference: "/runtime/stub/mode/chat/chat/fs/tree", load: "eager" }, { reference: "/runtime/stub/mode/chat/chat/shell/run", load: "eager" }], PRIMED: [{ reference: "/runtime/stub/mode/chat/chat/identity", load: "eager" }, { reference: "/runtime/stub/mode/chat/chat/hello/greet", load: "lazy" }] } } } };
  const thread = Object.assign(new ghost.entities.thread.Thread(), {
    id: "thread-1",
    mode: chat,
    traits: ["LABELED", "HARNESSED"],
    trait: { LABELED: { name: "first words" }, HARNESSED: { tier: "fast", effort: "low", rounds: 6, slugging: "deep" }, TOOLED: {}, PRIMED: {} },
    $buffers: atom([]),
    $turns: atom([
      turned("user", "2026-10-21T10:00:00.000Z", [{ type: "text", text: "ciao, come stai?" }]),
      turned("assistant", "2026-10-21T10:00:05.000Z", [
        { type: "text", text: "bene, grazie" },
        { type: "tool_use", id: "call-1", name: "lookup", input: { word: "bene" } },
        { type: "tool_result", id: "call-1", condition: "NOMINAL", product: "well" },
      ]),
    ]),
  });
  thread.$conversed = thread.$turns;
  const seated = (index, held) => {
    const terminal = {
      id: `terminal-${index + 1}`,
      index,
      client,
      controller: controller.branch(`terminal/terminal-${index + 1}`),
      repl: {
        $catalog: atom(null),
        get catalog() {
          return this.$catalog.get();
        },
        commands: new Vector(),
        dispatch: (line) => {
          sent.push(line);
          return Promise.resolve(line);
        },
      },
      dock: { ...ghost.belt.dock.DEFAULT_DOCK },
      $thread: atom(held),
      $buffer: atom(null),
      get thread() {
        return this.$thread.get();
      },
      get buffer() {
        return this.$buffer.get();
      },
      get mode() {
        return this.thread === null ? null : this.thread.mode;
      },
    };
    terminal.legend = new ghost.terminal.Legend(terminal);
    return terminal;
  };
  const terminal = seated(0, thread);
  const spare = seated(1, null);
  const entities = {
    terminal: { $entities: atom([terminal, spare]) },
    thread: { $entities: atom([thread]) },
    mode: { $entities: atom([chat]) },
    activity: { $entities: atom([]) },
    daemon: { $entities: atom([]) },
  };
  const seat = () => {
    client.runtime = {
      lighthouse,
      entities,
      cortex: new Cortex().register([{ type: "dialogue", provider: "stub", id: "seer", tune: [0.4, 1.0, 0.8], channels: { stream: { ...ANY, via: () => {} }, render: { ...ANY, via: () => {} } } }]),
      reference: { absolute: "/runtime/stub" },
      $status: atom({ code: "HEALTHY" }),
      get status() {
        return this.$status.get();
      },
    };
    controller.stdout.log({ lighthouse: "http://localhost:2501", traits: ["AUTOLOGIN"] });
  };
  const authorize = () => {
    lighthouse.$user.set({ id: "user-1", slug: "beef", trait: {} });
    lighthouse.$authority.set({ access: "access", refresh: "refresh" });
    lighthouse.$status.set({ code: "AUTHENTICATED" });
  };
  const activate = () => client.$terminal.set(terminal);
  return { client, controller, lighthouse, thread, terminal, spare, entities, sent, seat, authorize, activate };
};

import { join } from "jsr:@std/path@1.1.4";
import * as esbuild from "esbuild";
import { mime } from "@vivalence/typology";
import { denoPlugin } from "jsr:@deno/esbuild-plugin@1.2.1";
import { repository, rig } from "./rig.js";

const original = await Deno.readTextFile(join(repository, "subsystems/paladin/gestalten/belt/bundle.js"));
const patched = original.replace("plugins: [member, dom],", "plugins: [member, dom, ...globalThis.resolvers],");
if (patched === original) throw new Error("bundle.js: the dom.solid plugin list moved");
const copy = join(await Deno.makeTempDir({ prefix: "editor-code-bundle-" }), "bundle.js");
await Deno.writeTextFile(copy, patched);
const { bundle } = await import(copy);

const URLS = /^(npm|jsr):/;
const OWN = ["npm", "jsr", "http", "https", "data"];
const scoped = (plugin) => ({
  name: "deno urls",
  setup: (build) =>
    plugin.setup({
      ...build,
      onResolve: (options, callback) =>
        build.onResolve(OWN.includes(options.namespace) ? options : { ...options, filter: URLS }, callback),
      onLoad: (options, callback) => (OWN.includes(options.namespace) ? build.onLoad(options, callback) : undefined),
    }),
});

const MOUNT = [
  `export default (target, props) => {`,
  `  const extensions = [unifiedMergeView({ original: props.base })];`,
  `  new EditorView({ parent: target, state: EditorState.create({ doc: props.disk, extensions }) });`,
  `};`,
];
const SURFACES = {
  "Url.jsx": [
    `import { unifiedMergeView } from "npm:@codemirror/merge@6.13.0";`,
    `import { EditorState } from "npm:@codemirror/state@6.7.6";`,
    `import { EditorView } from "npm:@codemirror/view@6.43.15";`,
    ...MOUNT,
  ],
  "Mixed.jsx": [
    `import { unifiedMergeView } from "npm:@codemirror/merge@6.13.0";`,
    `import { EditorState } from "@codemirror/state";`,
    `import { EditorView } from "@codemirror/view";`,
    ...MOUNT,
  ],
  "Jsr.jsx": [
    `import { join } from "jsr:@std/path@1.1.4";`,
    `export default (target) => { target.textContent = join("a", "b"); };`,
  ],
  "Styled.jsx": [
    `import * as typology from "@vivalence/typology";`,
    `import face from "./face.css";`,
    `export default (target) => { target.textContent = typeof face + Object.keys(typology).length; };`,
  ],
};

const TYPOLOGY = [
  ["typology/mod.client.js", "typology client"],
  ["typology/mod.ts", "typology server"],
];
const report = (built) =>
  [
    `bytes ${built.bytes}`,
    `state copies ${built.states}`,
    ...(built.inputs.some((path) => path.endsWith("face.css"))
      ? [`css as text ${built.text.includes(".probe { color: red; }")}`]
      : []),
    ...TYPOLOGY.filter(([ending]) => built.inputs.some((path) => path.endsWith(ending))).map(([, side]) => side),
  ].join(" · ");

const surfaces = await rig(bundle);
await Deno.writeTextFile(join(surfaces.directory, "face.css"), ".probe { color: red; }\n");
for (const [name, lines] of Object.entries(SURFACES)) await surfaces.write(name, lines.join("\n"));

const empty = await Deno.makeTempDir({ prefix: "editor-code-fresh-" });
await Deno.writeTextFile(join(empty, "deno.json"), JSON.stringify({ nodeModulesDir: "auto" }));
const VARIANTS = [
  ["whole", () => [denoPlugin()], Object.keys(SURFACES)],
  ["scoped", () => [scoped(denoPlugin())], Object.keys(SURFACES)],
  ["fresh", () => [scoped(denoPlugin({ configPath: join(empty, "deno.json") }))], ["Url.jsx"]],
];
for (const [variant, resolvers, names] of VARIANTS)
  for (const name of names) {
    globalThis.resolvers = resolvers();
    console.log(variant.padEnd(7), name.padEnd(11), await surfaces.attempt(name, mime.dom.solid, report));
  }
const installed = await Deno.stat(join(empty, "node_modules")).then(() => true, () => false);
console.log("fresh".padEnd(7), "node_modules in the empty project", installed);

await surfaces.close();
await Deno.remove(empty, { recursive: true });
await Deno.remove(copy);
await esbuild.stop();

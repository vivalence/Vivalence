import { join } from "jsr:@std/path@1.1.4";
import * as esbuild from "esbuild";
import { mime } from "@vivalence/typology";
import { bundle } from "../../../subsystems/paladin/gestalten/belt/bundle.js";
import { rig } from "../client-resolver/rig.js";

const project = await Deno.makeTempDir({ prefix: "editor-code-map-" });
const config = { importMap: "./import_map.json", nodeModulesDir: "auto" };
const map = { imports: { "@codemirror/merge": "npm:@codemirror/merge@6.13.0" } };
await Deno.writeTextFile(join(project, "deno.json"), JSON.stringify(config));
await Deno.writeTextFile(join(project, "import_map.json"), JSON.stringify(map));
const install = await new Deno.Command(Deno.execPath(), { args: ["install"], cwd: project, stdout: "null", stderr: "piped" }).output();
const landed = await Deno.stat(join(project, "node_modules/@codemirror/merge/package.json")).then(() => true, () => false);
console.log("deno install".padEnd(12), "exit", install.code, "· node_modules/@codemirror/merge", landed);
if (install.code !== 0) console.log(new TextDecoder().decode(install.stderr).trim().split("\n").at(-1));
await Deno.remove(project, { recursive: true });

const surfaces = await rig(bundle);
await surfaces.write("Mapped.jsx", [
  `import { unifiedMergeView } from "@codemirror/merge";`,
  `import { EditorState } from "@codemirror/state";`,
  `import { EditorView } from "@codemirror/view";`,
  `export default (target, props) => {`,
  `  const extensions = [unifiedMergeView({ original: props.base })];`,
  `  new EditorView({ parent: target, state: EditorState.create({ doc: props.disk, extensions }) });`,
  `};`,
].join("\n"));
const mapped = await surfaces.build("Mapped.jsx", mime.dom.solid);
console.log("Mapped.jsx".padEnd(12), "bytes", mapped.bytes, "· state copies", mapped.states);
await surfaces.close();
await esbuild.stop();

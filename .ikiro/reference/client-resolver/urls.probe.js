import { join } from "jsr:@std/path@1.1.4";
import * as esbuild from "esbuild";
import { mime } from "@vivalence/typology";
import { repository, rig } from "./rig.js";

const BUNDLER = "subsystems/paladin/gestalten/belt/bundle.js";
const copy = Deno.args[0];

const SURFACES = {
  "Code.jsx": [
    `import { unifiedMergeView } from "npm:@codemirror/merge@6.13.0";`,
    `import { EditorState } from "npm:@codemirror/state@6.7.6";`,
    `import { EditorView } from "npm:@codemirror/view@6.43.15";`,
    ``,
    `export default (target, props) => {`,
    `  const extensions = [unifiedMergeView({ original: props.base })];`,
    `  new EditorView({ parent: target, state: EditorState.create({ doc: props.disk, extensions }) });`,
    `};`,
  ],
  "Tree.svelte": [
    `<script>`,
    `  import { join } from "jsr:@std/path@1.1.4";`,
    `  let { root, files } = $props();`,
    `</script>`,
    ``,
    `{#each files as file}`,
    `  <p>{join(root, file)}</p>`,
    `{/each}`,
  ],
  "Styled.jsx": [
    `import * as typology from "@vivalence/typology";`,
    `import face from "./face.css";`,
    `export default (target) => { target.textContent = typeof face + Object.keys(typology).length; };`,
  ],
};
const TYPES = { "Code.jsx": mime.dom.solid, "Tree.svelte": mime.dom.svelte, "Styled.jsx": mime.dom.solid };

const prepare = async (module) => {
  const surfaces = await rig(module.bundle);
  await Deno.writeTextFile(join(surfaces.directory, "face.css"), ".probe { color: red; }\n");
  for (const [name, lines] of Object.entries(SURFACES)) await surfaces.write(name, lines.join("\n"));
  return surfaces;
};
const plain = await prepare(await import(join(repository, BUNDLER)));
const resolved = await prepare(await import(join(copy, BUNDLER)));

const sheet = (name, built) =>
  name === "Styled.jsx"
    ? [
        `css as text ${built.text.includes(".probe { color: red; }")}`,
        `typology ${built.inputs.some((path) => path.endsWith("typology/mod.client.js")) ? "client" : "server"}`,
      ]
    : [];
for (const name of Object.keys(SURFACES)) {
  const shown = await resolved.attempt(name, TYPES[name], (built) =>
    [`bytes ${built.bytes}`, `state copies ${built.states}`, ...sheet(name, built)].join(" · "));
  console.log(name.padEnd(12), TYPES[name].replace("application/vnd.viva.", "").padEnd(22), shown);
}

const WARM = 2;
const ROUNDS = 12;
const time = async (surfaces) => {
  const started = performance.now();
  await surfaces.build("Styled.jsx", mime.dom.solid);
  return performance.now() - started;
};
const runs = { plain: [], resolved: [] };
for (const round of [...Array(ROUNDS).keys()]) {
  runs.plain.push(await time(plain));
  runs.resolved.push(await time(resolved));
}
const median = (values) => {
  const measured = values.slice(WARM).sort((left, right) => left - right);
  return Math.round(measured[Math.floor(measured.length / 2)]);
};
console.log(
  "Styled.jsx".padEnd(12),
  `median ms of ${ROUNDS - WARM}`.padEnd(22),
  "plain",
  median(runs.plain),
  "· resolved",
  median(runs.resolved),
);

await plain.close();
await resolved.close();
await esbuild.stop();

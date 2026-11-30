import { join } from "jsr:@std/path@1.1.4";
import * as esbuild from "esbuild";
import { mime } from "@vivalence/typology";
import { bundle } from "../../../subsystems/paladin/gestalten/belt/bundle.js";

const repository = new URL("../../../", import.meta.url).pathname;
const directory = await Deno.makeTempDir({ prefix: "editor-code-surface-" });
const paladin = {
  is: { prod: false },
  scope: { repository: { branch: (path) => ({ absolute: join(repository, path) }) } },
  read: { text: (path) => Deno.readTextFile(path) },
  write: { text: (path, text) => Deno.writeTextFile(path, text) },
};
bundle(paladin);
const bundler = paladin.bundle.directory(directory, directory);

const server = await import("npm:@codemirror/merge@6.13.0");
console.log("server".padEnd(12), "deno".padEnd(28), "Chunk.build is a", typeof server.Chunk.build);

const SOLID = (specifier, name) =>
  `import { ${name} } from "${specifier}";\nexport default (target) => { target.textContent = typeof ${name}; };\n`;
const SVELTE = (specifier, name) =>
  `<script>\n  import { ${name} } from "${specifier}";\n</script>\n<p>{typeof ${name}}</p>\n`;

const SURFACES = [
  ["Npm.jsx", mime.dom.solid, SOLID("npm:@codemirror/merge@6.13.0", "Chunk")],
  ["Jsr.jsx", mime.dom.solid, SOLID("jsr:@std/path@1.1.4", "join")],
  ["Npm.svelte", mime.dom.svelte, SVELTE("npm:@codemirror/merge@6.13.0", "Chunk")],
  ["Jsr.svelte", mime.dom.svelte, SVELTE("jsr:@std/path@1.1.4", "join")],
];

for (const [name, type, source] of SURFACES) {
  await Deno.writeTextFile(join(directory, name), source);
  const outcome = await bundler
    .bundle({ mime: type, mount: name, name: `${name}.mjs` })
    .then(async () => `bundled, ${(await Deno.stat(join(directory, `${name}.mjs`))).size} bytes`)
    .catch((fault) => `refused: ${fault.message.split("\n").slice(0, 2).join(" · ")}`);
  console.log(name.padEnd(12), type.padEnd(28), outcome);
}

await esbuild.stop();
await Deno.remove(directory, { recursive: true });

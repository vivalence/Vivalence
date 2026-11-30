import paladin from "@vivalence/paladin";
import { mime } from "@vivalence/typology";

const directory = await Deno.makeTempDir({ prefix: "m3-" });
const bundler = paladin.bundle.directory(directory, directory);
const one = (specifier, name) => [mime.dom.solid, [
  `import * as held from "${specifier}";`,
  `export default (target) => { target.textContent = typeof held.${name}; };`,
]];
const SURFACES = {
  "Merge.jsx": one("npm:@codemirror/merge@6.13.0", "unifiedMergeView"),
  "Pad.jsx": one("npm:left-pad@1.3.0", "default"),
  "Again.jsx": one("npm:@codemirror/merge@6.13.0", "unifiedMergeView"),
  "Camel.jsx": one("npm:camelcase@8.0.0", "default"),
};
const held = (name) => Deno.stat(`/viva/repository/node_modules/.deno/${name}`).then(() => "held", () => "absent");
console.log("user", Deno.uid(), "· node_modules", await held(""), "· state", await held("@codemirror+state@6.7.6"), "· merge", await held("@codemirror+merge@6.13.0"));
for (const [name, [type, lines]] of Object.entries(SURFACES)) {
  await Deno.writeTextFile(`${directory}/${name}`, lines.join("\n"));
  const started = performance.now();
  const outcome = await bundler
    .bundle({ mime: type, mount: name, name: `${name}.mjs` })
    .then(async () => `bundled · bytes ${(await Deno.stat(`${directory}/${name}.mjs`)).size}`)
    .catch((fault) => `refused: ${fault.message.split("\n").filter((held) => held.trim()).slice(0, 2).join(" · ").slice(0, 260)}`);
  console.log(name.padEnd(12), `${Math.round(performance.now() - started)} ms`.padEnd(9), outcome);
}
console.log("after · merge", await held("@codemirror+merge@6.13.0"));
Deno.exit(0);

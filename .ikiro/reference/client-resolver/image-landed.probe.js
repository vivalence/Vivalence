import paladin from "@vivalence/paladin";
import { mime } from "@vivalence/typology";

const directory = await Deno.makeTempDir({ prefix: "m3-" });
await Deno.writeTextFile(`${directory}/Camel.jsx`, 'import camelCase from "npm:camelcase@8.0.0";\nexport default (target) => { target.textContent = camelCase("a-b"); };\n');
const ENTRIES = [
  ["reader", "/viva/repository/commons/reader/reader/buffer/Reader.jsx"],
  ["camelcase", `${directory}/Camel.jsx`],
];
console.log("prod", paladin.is.prod);
for (const [name, entry] of ENTRIES) {
  const started = performance.now();
  const outcome = await paladin.bundle.directory(directory)
    .bundle({ mime: mime.dom.solid, entry })
    .then((bundle) => `bundled · bytes ${bundle.entries[0].bytes}`)
    .catch((fault) => `refused: ${fault.message.split("\n").filter((held) => held.trim()).slice(0, 2).join(" · ").slice(0, 300)}`);
  console.log(name.padEnd(10), `${Math.round(performance.now() - started)} ms`.padEnd(9), outcome);
}
Deno.exit(0);

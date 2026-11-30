import paladin from "@vivalence/paladin";
import { mime } from "@vivalence/typology";
const directory = await Deno.makeTempDir({ prefix: "m3-" });
const bundler = paladin.bundle.directory(directory, directory);
await Deno.writeTextFile(`${directory}/Merge.jsx`, `import * as held from "npm:@codemirror/merge@6.13.0";\nexport default (target) => { target.textContent = typeof held; };`);
const started = performance.now();
await bundler.bundle({ mime: mime.dom.solid, mount: "Merge.jsx", name: "Merge.jsx.mjs" });
console.log("Merge.jsx", Math.round(performance.now() - started), "ms");
Deno.exit(0);

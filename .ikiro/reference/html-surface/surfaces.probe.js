import { mime } from "@vivalence/typology";
import { dirname, join } from "@std/path";
import esbuild from "esbuild";
import paladin from "@vivalence/paladin";
import { MEMBERS } from "../../../subsystems/paladin/gestalten/belt/bundle.js";

const ROOT = new URL("../../../", import.meta.url).pathname;
const DECLARED = /mount: "([^"]+)", mime: mime\.dom\.(svelte|solid)/g;
const declared = [];
for (const held of await paladin.find.walk(/\.viva\.js$/)(`${ROOT}commons`)) {
  if (held.absolute.includes("/bak/")) continue;
  const text = await Deno.readTextFile(held.absolute);
  for (const [, mount, kind] of text.matchAll(DECLARED)) declared.push([mime.dom[kind], join(dirname(held.absolute), mount)]);
}
const measured = async (prefix) => {
  const directory = await Deno.makeTempDir({ dir: Deno.args[0], prefix });
  try {
    const bundler = paladin.bundle.directory(directory);
    const sizes = [];
    for (const [type, entry] of declared) {
      const built = await bundler.bundle({ mime: type, entry }).then(
        async (bundle) => (await bundler.serve(bundle.entries[0].mount)).text,
        (error) => error,
      );
      sizes.push(built instanceof Error ? built.message.slice(0, 90) : [built.length, /from\s*"@vivalence\/typology"/.test(built)]);
    }
    return sizes;
  } finally {
    await Deno.remove(directory, { recursive: true });
  }
};
const before = await measured("before-");
MEMBERS.push("@vivalence/typology");
const after = await measured("after-");
let sums = [0, 0];
for (const [index, [type, entry]] of declared.entries()) {
  console.log(entry.replace(ROOT, ""), type.split(".")[3].split("+")[0], JSON.stringify(before[index]), "→", JSON.stringify(after[index]));
  if (Array.isArray(before[index]) && Array.isArray(after[index])) sums = [sums[0] + before[index][0], sums[1] + after[index][0]];
}
console.log("surfaces:", declared.length, "sum before:", sums[0], "sum after:", sums[1], "prod:", paladin.is.prod);
await esbuild.stop();

import { mime } from "@vivalence/typology";
import esbuild from "esbuild";
import paladin from "@vivalence/paladin";
import { MEMBERS } from "../../../subsystems/paladin/gestalten/belt/bundle.js";

const directory = await Deno.makeTempDir({ dir: Deno.args[0], prefix: "member-" });
try {
  await Deno.writeTextFile(`${directory}/page.js`, [
    'import { Signal } from "@vivalence/typology";',
    'export default (target) => { target.textContent = new Signal("/hello").nature; return { destroy() {} }; };',
  ].join("\n"));
  const sized = async () => {
    const bundler = paladin.bundle.directory(directory);
    const bundle = await bundler.bundle({ mime: mime.dom.solid, entry: `${directory}/page.js` });
    const text = (await bundler.serve(bundle.entries[0].mount)).text;
    return [text.length, text.split("\n").filter((line) => /^import /.test(line))];
  };
  console.log("bundled whole:", await sized());
  const before = await paladin.bundle.members();
  MEMBERS.push("@vivalence/typology");
  console.log("as a member:  ", await sized());
  const after = await paladin.bundle.members();
  const total = (built) => Object.values(built.files).reduce((sum, text) => sum + text.length, 0);
  console.log("members before:", Object.keys(before.files).length, "files", total(before), "bytes");
  console.log("members after: ", Object.keys(after.files).length, "files", total(after), "bytes");
  console.log("import map entry:", after.imports["@vivalence/typology"], after.files[after.imports["@vivalence/typology"]].length, "bytes");
} finally {
  await esbuild.stop();
  await Deno.remove(directory, { recursive: true });
}

import { mime } from "@vivalence/typology";
import esbuild from "esbuild";
import paladin from "@vivalence/paladin";

const directory = await Deno.makeTempDir({ dir: Deno.args[0], prefix: "html-" });
await Deno.writeTextFile(`${directory}/page.css`, ".page{color:var(--fg)}");
await Deno.writeTextFile(`${directory}/page.js`, [
  'import { Signal } from "@vivalence/typology";',
  'import { tokens } from "@vivalence/dapper";',
  'import sheet from "./page.css";',
  'const html = `<style>${sheet}</style><h1 class="page"></h1><button>go</button>`;',
  "export default (target, { terminal, buffer, skin }) => {",
  "  target.innerHTML = html;",
  '  const title = target.querySelector("h1");',
  "  const stop = buffer.$data.subscribe((data) => (title.textContent = data.title));",
  '  target.querySelector("button").onclick = () => terminal.repl.dispatch(new Signal("/hello").nature);',
  "  target.dataset.palette = typeof skin.palette + typeof tokens;",
  '  return { destroy: () => { stop(); target.innerHTML = ""; } };',
  "};",
].join("\n"));
const bundler = paladin.bundle.directory(directory);
const bundle = await bundler.bundle({ mime: mime.dom.solid, entry: `${directory}/page.js` });
const text = (await bundler.serve(bundle.entries[0].mount)).text;
console.log(bundle.entries[0].mount, text.length, "bytes");
console.log(text.split("\n").filter((line) => /^import /.test(line)).join("\n"));
console.log("sheet inlined:", text.includes(".page{color:var(--fg)}"));
console.log("Signal bundled:", /Signal = class/.test(text));
const dispatched = [];
const target = { dataset: {}, innerHTML: "", nodes: { h1: {}, button: {} }, querySelector(name) { return this.nodes[name]; } };
await Deno.writeTextFile(`${directory}/served.mjs`, text.replace(/^import \{ tokens as (\w+) \} from "@vivalence\/dapper";$/m, "const $1 = {};"));
const loaded = await import(`file://${directory}/served.mjs`);
const handle = loaded.default(target, {
  terminal: { repl: { dispatch: (signal) => dispatched.push(signal) } },
  buffer: { $data: { subscribe: (listener) => (listener({ title: "from buffer.$data" }), () => dispatched.push("unsubscribed")) } },
  skin: { palette: {} },
});
target.nodes.button.onclick();
console.log("title:", target.nodes.h1.textContent, "· dispatched:", dispatched, "· palette:", target.dataset.palette);
handle.destroy();
console.log("after destroy:", JSON.stringify(target.innerHTML), dispatched);
await esbuild.stop();
await Deno.remove(directory, { recursive: true });

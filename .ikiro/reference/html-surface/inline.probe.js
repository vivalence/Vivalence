import { mime } from "@vivalence/typology";
import { parseHTML } from "linkedom";
import esbuild from "esbuild";
import paladin from "@vivalence/paladin";
import { MEMBERS } from "../../../subsystems/paladin/gestalten/belt/bundle.js";

MEMBERS.push("@vivalence/typology");

const PAGE = [
  "<style>",
  "  .page { color: var(--text-strong); }",
  "</style>",
  '<h1 class="page"></h1>',
  "<button>go</button>",
  '<script type="module">',
  '  import { Signal } from "@vivalence/typology";',
  "",
  "  export default (target, { terminal, buffer, skin }) => {",
  '    const title = target.querySelector("h1");',
  "    const stop = buffer.$data.subscribe((data) => (title.textContent = data.title));",
  '    target.querySelector("button").onclick = () => terminal.repl.dispatch(new Signal("/hello").nature);',
  "    return { destroy: stop };",
  "  };",
  "</script>",
].join("\n");

const directory = await Deno.makeTempDir({ prefix: "inline-" });
try {
  const { document } = parseHTML(`<!doctype html><html><body>${PAGE}</body></html>`);
  const scripts = [...document.querySelectorAll('script[type="module"]')];
  for (const node of scripts) node.remove();
  for (const [index, node] of scripts.entries()) await Deno.writeTextFile(`${directory}/page.html.script${index}.js`, node.textContent);
  const entry = [
    ...scripts.map((node, index) => `import mount${index} from "./page.html.script${index}.js";`),
    `const html = ${JSON.stringify(document.body.innerHTML.trim())};`,
    "export default (element, props) => {",
    '  const shadow = element.attachShadow({ mode: "open" });',
    "  shadow.innerHTML = html;",
    `  const handles = [${scripts.map((node, index) => `mount${index}(shadow, props)`).join(", ")}];`,
    '  return { destroy: () => { for (const handle of handles) handle.destroy(); shadow.innerHTML = ""; } };',
    "};",
  ].join("\n");
  await Deno.writeTextFile(`${directory}/page.html.js`, entry);
  const bundler = paladin.bundle.directory(directory);
  const bundle = await bundler.bundle({ mime: mime.dom.solid, entry: `${directory}/page.html.js` });
  const text = (await bundler.serve(bundle.entries[0].mount)).text;
  const member = await paladin.bundle.members();
  for (const [file, held] of Object.entries(member.files)) await Deno.writeTextFile(`${directory}/${file}`, held);
  await Deno.writeTextFile(`${directory}/served.mjs`, text.replaceAll('"@vivalence/typology"', JSON.stringify(`./${member.imports["@vivalence/typology"]}`)));
  const loaded = await import(`file://${directory}/served.mjs`);
  const log = [];
  const nodes = { h1: {}, button: {} };
  const shadow = { innerHTML: "", querySelector: (tag) => nodes[tag] };
  const handle = loaded.default({ attachShadow: () => shadow }, {
    terminal: { repl: { dispatch: (signal) => log.push(signal) } },
    buffer: { $data: { subscribe: (listener) => (listener({ title: "from buffer.$data" }), () => log.push("unsubscribed")) } },
    skin: { palette: {} },
  });
  nodes.button.onclick();
  const painted = shadow.innerHTML;
  handle.destroy();
  console.log(entry);
  console.log("---", text.length, "bytes · title", JSON.stringify(nodes.h1.textContent), "· log", JSON.stringify(log));
  console.log("--- painted", JSON.stringify(painted));
} finally {
  await esbuild.stop();
  await Deno.remove(directory, { recursive: true });
}

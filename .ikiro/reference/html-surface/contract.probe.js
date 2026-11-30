import { mime } from "@vivalence/typology";
import { parseHTML } from "linkedom";
import esbuild from "esbuild";
import paladin from "@vivalence/paladin";
import { MEMBERS } from "../../../subsystems/paladin/gestalten/belt/bundle.js";

MEMBERS.push("@vivalence/typology");

const SHEET = ".page{color:var(--fg)}";
const A = {
  "page.html": [
    '<link rel="stylesheet" href="./page.css">',
    '<h1 class="page"></h1>',
    "<button>go</button>",
    '<script type="module" src="./page.js"></script>',
  ].join("\n"),
  "page.js": [
    'import { Signal } from "@vivalence/typology";',
    "",
    "export default (target, { terminal, buffer, skin }) => {",
    '  const title = target.querySelector("h1");',
    "  const stop = buffer.$data.subscribe((data) => (title.textContent = data.title));",
    '  target.querySelector("button").onclick = () => terminal.repl.dispatch(new Signal("/hello").nature);',
    "  return { destroy: stop };",
    "};",
  ].join("\n"),
};
const B = {
  "page.html": [
    '<link rel="stylesheet" href="./page.css">',
    '<h1 class="page"></h1>',
    "<button>go</button>",
    '<script type="module">',
    '  import { Signal } from "@vivalence/typology";',
    "",
    '  const title = target.querySelector("h1");',
    "  buffer.$data.subscribe((data) => (title.textContent = data.title));",
    '  target.querySelector("button").onclick = () => terminal.repl.dispatch(new Signal("/hello").nature);',
    "</script>",
  ].join("\n"),
};

const lifted = (html) => {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  const sheets = [...document.querySelectorAll('link[rel="stylesheet"]')];
  const scripts = [...document.querySelectorAll('script[type="module"]')];
  for (const node of [...sheets, ...scripts]) node.remove();
  return { sheets: sheets.map((node) => node.getAttribute("href")), scripts, markup: document.body.innerHTML.trim() };
};

const exported = (html) => {
  const page = lifted(html);
  return [
    ...page.sheets.map((href, index) => `import sheet${index} from ${JSON.stringify(href)};`),
    ...page.scripts.map((node, index) => `import mount${index} from ${JSON.stringify(node.getAttribute("src"))};`),
    `const html = ${JSON.stringify(`<style>${page.sheets.map((href, index) => `\${sheet${index}}`).join("")}</style>${page.markup}`).replaceAll("\\${", "${").replace(/^"|"$/g, "`")};`,
    "export default (target, props) => {",
    "  target.innerHTML = html;",
    `  const handles = [${page.scripts.map((node, index) => `mount${index}(target, props)`).join(", ")}];`,
    '  return { destroy: () => { for (const handle of handles) handle.destroy(); target.innerHTML = ""; } };',
    "};",
  ].join("\n");
};

const IMPORT = /^\s*import .*$/gm;
const toplevel = (html) => {
  const page = lifted(html);
  const text = page.scripts.map((node) => node.textContent).join("\n");
  return [
    ...page.sheets.map((href, index) => `import sheet${index} from ${JSON.stringify(href)};`),
    ...text.match(IMPORT).map((held) => held.trim()),
    `const html = ${JSON.stringify(`<style>${page.sheets.map((href, index) => `\${sheet${index}}`).join("")}</style>${page.markup}`).replaceAll("\\${", "${").replace(/^"|"$/g, "`")};`,
    "export default (target, { terminal, buffer, skin }) => {",
    "  target.innerHTML = html;",
    text.replace(IMPORT, ""),
    '  return { destroy: () => { target.innerHTML = ""; } };',
    "};",
  ].join("\n");
};

const ran = async (name, files, compile) => {
  const directory = await Deno.makeTempDir({ prefix: `contract-${name}-` });
  try {
    await Deno.writeTextFile(`${directory}/page.css`, SHEET);
    for (const [path, text] of Object.entries(files)) await Deno.writeTextFile(`${directory}/${path}`, text);
    const entry = compile(files["page.html"]);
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
    const target = { innerHTML: "", querySelector: (tag) => nodes[tag] };
    const handle = loaded.default(target, {
      terminal: { repl: { dispatch: (signal) => log.push(signal) } },
      buffer: { $data: { subscribe: (listener) => (listener({ title: "from buffer.$data" }), () => log.push("unsubscribed")) } },
      skin: { palette: {} },
    });
    nodes.button.onclick();
    const painted = target.innerHTML;
    handle.destroy();
    console.log(`--- ${name}: the entry the compiler writes`);
    console.log(entry);
    console.log(`--- ${name}: ${text.length} bytes · painted ${painted} · title "${nodes.h1.textContent}" · log ${JSON.stringify(log)}`);
  } finally {
    await Deno.remove(directory, { recursive: true });
  }
};

await ran("A", A, exported);
await ran("B", B, toplevel);
await esbuild.stop();

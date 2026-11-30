import * as esbuild from "esbuild";
import { Chunk } from "npm:@codemirror/merge@6.13.0";
import { Text } from "@codemirror/state";
import { mime } from "@vivalence/typology";
import { bundle } from "../../../subsystems/paladin/gestalten/belt/bundle.js";
import { paint } from "./paint.js";
import { rig } from "../client-resolver/rig.js";

const PATH = "src/mod.js";
const BASE = ["import a", "", "export const f = () => 1;", "export const g = () => 2;", "export const k = 4;", ""].join("\n");
const AGENT = ["import a", "import b", "", "export const f = () => b(1);", "export const g = () => 2;", "export const k = 4;", "export const h = 3;", ""].join("\n");

const text = (string) => Text.of(string.split("\n"));
const digest = async (string) => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(string));
  return [...new Uint8Array(bytes)].slice(0, 6).map((byte) => byte.toString(16).padStart(2, "0")).join("");
};
const hunks = await Promise.all(
  Chunk.build(text(BASE), text(AGENT), { scanLimit: 500 }).map(async (chunk) => {
    const removed = BASE.slice(chunk.fromA, Math.min(chunk.toA, BASE.length));
    const fromB = chunk.fromB;
    const toB = Math.min(chunk.toB, AGENT.length);
    return { id: await digest(`${PATH}\0${removed}\0${AGENT.slice(fromB, toB)}`), fromB, toB, removed };
  }),
);

const doc = text(AGENT);
paint(doc, hunks).between(0, doc.length, (from, to, decoration) => {
  const shown = decoration.spec.widget
    ? `removed  ${JSON.stringify(decoration.spec.widget.text)}`
    : `inserted ${JSON.stringify(doc.lineAt(from).text)} · hunk ${decoration.spec.attributes["data-hunk"]}`;
  console.log(`line ${doc.lineAt(from).number}`.padEnd(8), shown);
});

const surfaces = await rig(bundle);
await surfaces.write("Painted.jsx", [
  `import { EditorState, StateField } from "@codemirror/state";`,
  `import { EditorView } from "@codemirror/view";`,
  `import { paint } from ${JSON.stringify(new URL("./paint.js", import.meta.url).pathname)};`,
  `export default (target, props) => {`,
  `  const painted = StateField.define({`,
  `    create: (state) => paint(state.doc, props.hunks),`,
  `    update: (held, transaction) => held.map(transaction.changes),`,
  `    provide: (field) => EditorView.decorations.from(field),`,
  `  });`,
  `  new EditorView({ parent: target, state: EditorState.create({ doc: props.disk, extensions: [painted] }) });`,
  `};`,
].join("\n"));
const painted = await surfaces.build("Painted.jsx", mime.dom.solid);
console.log("Painted.jsx".padEnd(12), "bytes", painted.bytes, "· state copies", painted.states);
await surfaces.close();
await esbuild.stop();

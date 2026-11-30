import sys
p=sys.argv[1]
s=open(p).read()
a='''const named = (artifact) =>'''
b='''const IMPORTS = JSON.parse(await Deno.readTextFile(new URL("../../../import_map.json", import.meta.url))).imports;

const EDITOR = [
  `import { EditorState } from "${IMPORTS["@codemirror/state"]}";`,
  'import { EditorView } from "@codemirror/view";',
  'import { mime } from "@vivalence/typology";',
  "",
  "export default (element) => {",
  "  const view = new EditorView({ parent: element, state: EditorState.create({ doc: mime.dom.solid }) });",
  "  return { destroy: () => view.destroy() };",
  "};",
].join("\\n");

const PATH = [
  "<script>",
  `  import { join } from "${IMPORTS["@std/path"]}";`,
  "  let { root } = $props();",
  "</script>",
  "",
  '<p>{join(root, "bundle")}</p>',
].join("\\n");

const named = (artifact) =>'''
c='''  it("the members build once: every member a file, every chunk a member names a file", async () => {'''
d='''  it("a dom entry bundles what it imports by URL, beside a bare import of the same package", async () => {
    await Deno.writeTextFile(`${directory}/Editor.jsx`, EDITOR);
    await Deno.writeTextFile(`${directory}/Path.svelte`, PATH);
    const editor = await bundler.bundle({ mime: mime.dom.solid, entry: `${directory}/Editor.jsx` });
    const path = await bundler.bundle({ mime: mime.dom.svelte, entry: `${directory}/Path.svelte` });
    const artifact = (await bundler.serve(editor.entries[0].mount)).text;

    expect(named(artifact)).toEqual([]);
    expect([...artifact.matchAll(/class _?EditorState\\d* \\{/g)]).toHaveLength(1);
    expect(artifact).not.toContain("@mikro-orm");
    const members = named((await bundler.serve(path.entries[0].mount)).text);
    expect(members.filter((specifier) => !MEMBERS.includes(specifier))).toEqual([]);
  });

  it("a URL import of a package a member ships fails loud at the bundle", async () => {
    const signal = `${directory}/Signal.jsx`;
    await Deno.writeTextFile(signal, `import { createSignal } from "${IMPORTS["solid-js"]}";\\nexport default () => createSignal;\\n`);
    await expect(bundler.bundle({ mime: mime.dom.solid, entry: signal })).rejects.toThrow(`"${IMPORTS["solid-js"]}" is no member`);
    const revision = `${directory}/Revision.svelte`;
    await Deno.writeTextFile(revision, `<script>\\n  import { REVISION } from "${IMPORTS.three}";\\n</script>\\n\\n<p>{REVISION}</p>\\n`);
    await expect(bundler.bundle({ mime: mime.dom.svelte, entry: revision })).rejects.toThrow(`"${IMPORTS.three}" is no member`);
  });

  it("the members build once: every member a file, every chunk a member names a file", async () => {'''
assert s.count(a)==1 and s.count(c)==1
open(p,'w').write(s.replace(a,b).replace(c,d))

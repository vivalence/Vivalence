import { join } from "jsr:@std/path@1.1.4";

export const repository = new URL("../../../", import.meta.url).pathname;

const COPY = /class _?EditorState\d* \{/g;

export const rig = async (bundle) => {
  const directory = await Deno.makeTempDir({ prefix: "editor-code-surface-" });
  const paladin = {
    is: { prod: false },
    scope: { repository: { branch: (path) => ({ absolute: join(repository, path) }) } },
    read: { text: (path) => Deno.readTextFile(path) },
    write: { text: (path, text) => Deno.writeTextFile(path, text) },
  };
  bundle(paladin);
  const held = paladin.bundle.directory(directory, directory);
  const write = (name, source) => Deno.writeTextFile(join(directory, name), source);
  const build = async (name, type) => {
    const built = await held.bundle({ mime: type, mount: name, name: `${name}.mjs` });
    const text = await Deno.readTextFile(join(directory, `${name}.mjs`));
    const inputs = built.sources.map((source) => source.path);
    return { text, inputs, bytes: text.length, states: [...text.matchAll(COPY)].length };
  };
  const attempt = (name, type, report) =>
    build(name, type)
      .then(report)
      .catch((fault) => `refused: ${fault.message.split("\n").slice(1, 2).join("")}`);
  const close = () => Deno.remove(directory, { recursive: true });
  return { directory, write, build, attempt, close };
};

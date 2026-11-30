import * as esbuild from "esbuild";
import { fromFileUrl } from "@std/path";
import { RequestedModuleType, ResolutionMode, Workspace } from "@deno/loader";
import paladin from "@vivalence/paladin";
import { mime } from "@vivalence/typology";

const OUT = "/probe/out";
const FACE = [
  'import { createSignal } from "solid-js";',
  'import camelCase from "npm:camelcase@8.0.0";',
  'import { join } from "jsr:@std/path@1.1.4";',
  'export default () => [typeof createSignal, camelCase("tty-face"), join("a", "b")];',
].join("\n");
const URLS = /^(npm|jsr):/;
const named = (text) => [...text.matchAll(/^import (?:.* from )?"([^"]+)";$/gm)].map((match) => match[1]);
const timed = async (label, run) => {
  const started = performance.now();
  const outcome = await run().catch((fault) => `refused: ${fault.message.split("\n").filter((held) => held.trim()).slice(0, 2).join(" · ").slice(0, 280)}`);
  console.log(label.padEnd(26), `${Math.round(performance.now() - started)} ms`.padEnd(9), outcome);
};
const urls = (platform) => ({
  name: "urls",
  setup(build) {
    const workspace = new Workspace({ configPath: "/viva/repository/deno.jsonc", platform });
    let loader = null;
    const resolve = async (args) => {
      loader ??= workspace.createLoader();
      const held = await loader;
      const resolved = await held.resolve(args.path, args.importer, ResolutionMode.Import);
      if (resolved.startsWith("node:")) return { path: resolved, external: true };
      if (resolved.startsWith("file:")) return { path: fromFileUrl(resolved) };
      return { path: resolved, namespace: "urls" };
    };
    build.onResolve({ filter: URLS }, resolve);
    build.onResolve({ filter: /.*/, namespace: "urls" }, resolve);
    build.onLoad({ filter: /.*/, namespace: "urls" }, async (args) => {
      const loaded = await (await loader).load(args.path, RequestedModuleType.Default);
      return { contents: loaded.code, loader: "js" };
    });
  },
});

if (Deno.args[0] === "build") {
  const directory = await Deno.makeTempDir({ prefix: "m4-" });
  const entry = `${directory}/Face.jsx`;
  await Deno.writeTextFile(entry, FACE);
  await timed("landed compiler", async () => {
    const bundle = await paladin.bundle.directory(directory).bundle({ mime: mime.tty.solid, entry });
    const text = await Deno.readTextFile(`${directory}/bundle${bundle.entries[0].mount}`);
    await Deno.writeTextFile(`${OUT}/kept.mjs`, text);
    return `bytes ${text.length} · names ${named(text).join(" · ")}`;
  });
  await timed("landed imported()", async () => (await paladin.bundle.imported(mime.tty.solid, entry)).join(" · "));
  for (const platform of ["node", "browser"]) {
    await timed(`urls in tty, ${platform}`, async () => {
      const built = await esbuild.build({
        entryPoints: [entry],
        bundle: true,
        format: "esm",
        platform: "neutral",
        packages: "external",
        write: false,
        metafile: true,
        plugins: [urls(platform)],
        logLevel: "silent",
      });
      const text = built.outputFiles[0].text;
      await Deno.writeTextFile(`${OUT}/carried.${platform}.mjs`, text);
      return `bytes ${text.length} · names ${named(text).join(" · ")}`;
    });
  }
  await esbuild.stop();
}
if (Deno.args[0] === "load") {
  await timed(`load ${Deno.args[1]}`, async () => {
    const text = await Deno.readTextFile(`${OUT}/${Deno.args[1]}`);
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    const module = await import(url);
    return JSON.stringify(module.default());
  });
}
Deno.exit(0);

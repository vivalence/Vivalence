import { join } from "@std/path";
import { v, Vector } from "@vivalence/typology";
import paladin from "../../../mod.js";

export const install = new Vector().open(
  {
    nature: "/registry/install",
    valence: "install what the tapped packages' surfaces import by URL — every npm: and jsr: import lands in the checkout's node_modules. Example: viva registry/install",
    input: v.object({}),
  },
  async () => {
    const held = await paladin.ledger.registry.supply();
    const types = new Set([...held.pensieve.values()].flatMap((owned) => [...owned.keys()]));
    const surfaced = [...types].flatMap((type) => held.list({ type })).filter((module) => module.surfaces);
    const imported = new Set();
    for (const module of surfaced)
      for (const surface of module.surfaces)
        for (const url of await paladin.bundle.imported(surface.mime, join(module.source.dirname, surface.mount)))
          imported.add(url);
    const entry = paladin.scope.ledger.branch("urls.js").absolute;
    await paladin.write.text(entry, [...imported].sort().map((url) => `import ${JSON.stringify(url)};\n`).join(""));
    const config = paladin.scope.repository.branch("deno.jsonc").absolute;
    const cached = await new Deno.Command(Deno.execPath(), { args: ["cache", "--config", config, entry] }).output();
    if (!cached.success) throw new Error(`registry/install: ${new TextDecoder().decode(cached.stderr)}`);
    return { surfaces: surfaced.flatMap((module) => module.surfaces).length, imported: [...imported].sort(), entry };
  },
);

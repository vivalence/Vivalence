import { decodeBase64 } from "@std/encoding/base64";
import { join } from "@std/path";
import * as boot from "./build/checks/world/boot.js";

const PACKAGE = join(boot.REPOSITORY, "commons/editors/vivid");
const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const OLD = { slug: "darkroom", name: "Darkroom" };
const NEW = { slug: "vivid", name: "Vivid" };
const OWNED = `type = 'editor' and slug = '${OLD.slug}' and daemon_slug is null`;
export const CARRY = [
  `update Surface set slug = '${NEW.slug}', entry = 'bundle/${NEW.slug}.dom.solid.mjs', ` +
  `mount = 'buffer/${NEW.name}.jsx' ` +
  `where slug = '${OLD.slug}' and mode in (select id from Mode where ${OWNED})`,
  `update Mode set slug = '${NEW.slug}', name = '${NEW.name}' where ${OWNED}`,
];
const MANIFEST = { owner: "@stage", type: "package", slug: "stage", version: "0.0.1" };
const RECIPE = {
  manifest: { type: "instance", slug: "stage", version: "0.0.1" },
  runtime: {
    manifest: { slug: "runtime" },
    statics: { serve: "${VIVA_RUNTIME_SERVE}", remote: "${PUBLIC_VIVA_RUNTIME_REMOTE}" },
    modes: ["@commons/harness/runtime", `@stage/editor/${OLD.slug}`],
  },
};

const ran = async (command, args) => {
  const { code, stdout, stderr } = await new Deno.Command(command, {
    args,
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(`${command} · ${new TextDecoder().decode(stderr)}`);
  return new TextDecoder().decode(stdout).trim();
};

const read = (database, statement) => ran("sqlite3", ["-readonly", database, statement]);

const staged = async (mount, named) => {
  const folder = join(mount, "editors", named.slug);
  await ran("cp", ["-R", PACKAGE, folder]);
  await Deno.remove(join(folder, "tests"), { recursive: true });
  if (named === NEW) return;
  await Deno.rename(join(folder, `${NEW.slug}.viva.js`), join(folder, `${named.slug}.viva.js`));
  await Deno.rename(join(folder, `buffer/${NEW.name}.jsx`), join(folder, `buffer/${named.name}.jsx`));
  for (const file of [`${named.slug}.viva.js`, `buffer/${named.name}.jsx`]) {
    const text = await Deno.readTextFile(join(folder, file));
    const renamed = text.replaceAll(NEW.slug, named.slug).replaceAll(NEW.name, named.name);
    await Deno.writeTextFile(join(folder, file), renamed);
  }
};

const ready = async (held, shelf) => {
  const runtime = await boot.booted(held, shelf);
  if (runtime.ready !== null) return runtime;
  const tail = runtime.log.slice(-40).join("\n");
  throw new Error(`the runtime ended with ${runtime.code} before its readiness line\n${tail}`);
};

const walked = async (label, carry) => {
  const said = (sentence) => console.log(`${label} · ${sentence}`);
  let held = null;
  let runtime = null;
  try {
    held = await boot.world();
    const marker = join(held.root, "marker");
    await Deno.writeTextFile(marker, "");
    await boot.ledger(held);
    const mount = join(held.root, "stage");
    await Deno.mkdir(join(mount, "editors"), { recursive: true });
    await Deno.mkdir(join(mount, "instances/stage"), { recursive: true });
    const manifest = `export const manifest = ${JSON.stringify(MANIFEST)};\n`;
    await Deno.writeTextFile(join(mount, "package.viva.js"), manifest);
    const recipe = join(mount, "instances/stage/instance.viva.json");
    await Deno.writeTextFile(recipe, JSON.stringify(RECIPE, null, 2));
    await staged(mount, OLD);
    const tap = await boot.ghost(held, ["registry/tap", mount]);
    const instance = await boot.shelved(held, `${tap.owner}/instance/stage`);

    runtime = await ready(held, instance.shelf);
    const signup = await boot.signed(held.origin);
    const token = signup.authority.access;
    const [mode] = await boot.asked(
      held.origin,
      "/runtime/runtime/entities/mode/find",
      { where: { slug: OLD.slug } },
      token,
    );
    const thread = await boot.asked(
      held.origin,
      "/userspace/entities/thread/create",
      { data: { user: signup.user.id, mode: mode.id, trait: {} } },
      token,
    );
    const [buffer] = await boot.asked(
      held.origin,
      "/userspace/entities/buffer/find",
      { where: { thread: thread.id } },
      token,
    );
    const bytes = decodeBase64(PNG);
    const path = `/runtime/runtime/mode/editor/${OLD.slug}/picture/upload/${buffer.id}`;
    const uploaded = await fetch(`${held.origin}${path}`, {
      method: "POST",
      headers: { "content-type": "image/png", authorization: `Bearer ${token}` },
      body: bytes,
    });
    const file = await uploaded.json();
    const bundled = await boot.surfaced(held, { mount }, OLD.slug, token);
    said(
      `as ${OLD.slug}: buffer "${buffer.trait.LABELED.name}" · a picture of ${file.bytes} bytes ` +
        `filed at ${file.path} · surface bundled ${bundled.status}`,
    );
    await runtime.stop();
    runtime = null;

    const names = [];
    for await (const entry of Deno.readDir(join(instance.shelf, "mountpoint"))) {
      names.push(entry.name);
    }
    const database = join(
      instance.shelf,
      "mountpoint",
      names.find((name) => name.endsWith(".viva.db")),
    );
    for (const statement of carry) await ran("sqlite3", [database, statement]);
    said(`carried with ${carry.length} statements`);
    await Deno.remove(join(mount, "editors", OLD.slug), { recursive: true });
    await staged(mount, NEW);
    const shelved = [];
    for await (const entry of Deno.readDir(instance.shelf)) shelved.push(entry.name);
    const held_recipe = join(
      instance.shelf,
      shelved.find((name) => name.startsWith("instance.viva.json")),
    );
    const text = await Deno.readTextFile(held_recipe);
    const entry = `@stage/editor/${OLD.slug}`;
    if (!text.includes(entry)) throw new Error(`${held_recipe} does not name ${entry}`);
    await Deno.writeTextFile(held_recipe, text.replace(entry, `@stage/editor/${NEW.slug}`));

    runtime = await ready(held, instance.shelf);
    const pruned = runtime.log.filter((sentence) => sentence.includes("pruned"));
    const served = await fetch(`${held.origin}/attached/file/${file.id}?token=${token}`);
    const body = new Uint8Array(await served.arrayBuffer());
    const fresh = await boot.surfaced(held, { mount }, NEW.slug, token);
    const settled = await boot.post(
      held.origin,
      `/runtime/runtime/mode/editor/${NEW.slug}/picture/settle`,
      { buffer: buffer.id, data: { prompt: "after the rename" } },
      token,
    );
    await runtime.stop();
    runtime = null;
    const facts = {
      pruned,
      served: served.status,
      bytes: served.status === 200 ? body.length : 0,
      uploaded: bytes.length,
      bundle: fresh.status,
      settled: settled.status === 200 ? settled.body.files.length : settled.status,
      same: (await read(database, "select id from Mode where type = 'editor'")) === mode.id,
      modes: await read(database, "select slug from Mode where type = 'editor'"),
      surfaces: await read(database, "select group_concat(slug, ' ') from Surface"),
      files: await read(database, "select group_concat(path, ' ') from File"),
      buffer: await read(database, `select mode is not null from Buffer where id = '${buffer.id}'`),
      thread: await read(database, `select mode is not null from Thread where id = '${thread.id}'`),
      links: await read(database, "select count(*) from buffer_files"),
    };
    said(`as ${NEW.slug}: the runtime said · ${pruned.length ? pruned.join(" ¦ ") : "(no pruning)"}`);
    said(
      `the picture · /attached/file ${facts.served} · ${facts.bytes} of ${facts.uploaded} bytes · ` +
        `File entities: ${facts.files === "" ? "(none)" : facts.files}`,
    );
    said(
      `Mode ${facts.modes} · the same entity ${facts.same} · Surface ${facts.surfaces} · ` +
        `new bundle ${facts.bundle}`,
    );
    said(
      `the old buffer keeps its mode ${facts.buffer} · its thread ${facts.thread} · ` +
        `its file links ${facts.links} · /picture/settle on it answers files ${facts.settled}`,
    );
    const left = (await boot.listeners(held.ports)).length;
    const writes = (await boot.written(marker)).length;
    said(`stopped clean · listeners ${left} · written under the repository ${writes}`);
    if (left + writes > 0) throw new Error("the world did not end clean");
    return facts;
  } finally {
    if (runtime !== null) await runtime.stop();
    if (held !== null) await Deno.remove(held.root, { recursive: true });
  }
};

if (import.meta.main) {
  const before = await boot.locked();
  const lost = await walked("control, no carry", []);
  const kept = await walked("carried", CARRY);
  const control = lost.pruned.length === 1 && lost.served === 404 && lost.buffer === "0" &&
    lost.links === "0";
  const carried = kept.pruned.length === 0 && kept.served === 200 &&
    kept.bytes === kept.uploaded && kept.same && kept.modes === NEW.slug &&
    kept.surfaces === NEW.slug && kept.buffer === "1" && kept.thread === "1" &&
    kept.links === "1" && kept.bundle === 200 && kept.settled === 1;
  const lock = before === (await boot.locked());
  console.log(
    `verdict · the control loses the picture: ${control} · the carry keeps it: ${carried} · ` +
      `deno.lock untouched: ${lock}`,
  );
  for (const statement of CARRY) console.log(`the carry · ${statement};`);
  Deno.exit(control && carried && lock ? 0 : 1);
}

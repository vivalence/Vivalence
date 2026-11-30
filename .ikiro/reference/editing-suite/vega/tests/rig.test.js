import { assert, assertEquals, assertInstanceOf, assertRejects } from "@std/assert";
import { join } from "@std/path";
import { FACULTY, mount, NOWHERE, PACKAGE } from "./rig.js";
import { Refusal } from "../domain/vega/refusal.js";
import * as domain from "../domain/vega/vega.viva.js";

const TOPOGRAPHIES = ["harbour", "reel"];

const freight = async (folder, prefix = "") => {
  const found = [];
  for await (const entry of Deno.readDir(folder)) {
    if (entry.isDirectory) found.push(...(await freight(join(folder, entry.name), `${prefix}${entry.name}/`)));
    else found.push(`${prefix}${entry.name}`);
  }
  return found;
};

Deno.test({ name: "rig", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const world = await mount();
  try {
    const literals = [];
    for (const topography of TOPOGRAPHIES) {
      for (const name of ["assets", "uses", "decisions", "cuts"]) {
        literals.push(...(await import(join(PACKAGE, `tests/topographies/${topography}/dataset/literals/${name}.js`))).default);
      }
    }
    const harbour = (await import(join(PACKAGE, "tests/topographies/harbour/dataset/literals/uses.js"))).default;

    await t.step("every literal of both datasets stands, each with its symbols", async () => {
      const stood = await world.entities.literal.find({ slug: { $in: literals.map((literal) => literal.slug) } }, { populate: ["symbols"] });
      assertEquals(stood.map((literal) => literal.slug).sort(), literals.map((literal) => literal.slug).sort());
      for (const literal of stood) {
        const wanted = literals.find((one) => one.slug === literal.slug).symbols.map((symbol) => symbol.slug).sort();
        assertEquals(literal.symbols.getItems().map((symbol) => symbol.slug).sort(), wanted);
      }
    });

    await t.step("the freight of both is recorded as Files whose bytes are the freight's", async () => {
      const files = await world.entities.file.find({});
      const wanted = [];
      for (const topography of TOPOGRAPHIES) wanted.push(...(await freight(join(PACKAGE, `tests/topographies/${topography}/freight`))));
      assertEquals(files.map((file) => file.path).sort(), wanted.sort());
      for (const file of files) assertEquals((await Deno.readFile(file.mount)).length, file.bytes);
    });

    await t.step("asset/editor's /tree answers both worlds, wrapped as every route answers", async () => {
      const tree = await world.invoke("asset/editor", "/tree", {});
      assertEquals(tree.refused, null);
      const roots = tree.answer.filter((entry) => entry.depth === 0).map((entry) => entry.asset);
      for (const use of literals.filter((literal) => literal.traits.includes("PLACED"))) {
        assert(tree.answer.some((entry) => entry.use === use.slug), `${use.slug} is in the tree`);
      }
      assert(roots.includes(harbour[0].trait.PLACED.layer) && roots.includes("reel"), roots.join(", "));
    });

    await t.step("a /save at the daemon's root moves a literal", async () => {
      const [use] = harbour;
      const before = await world.entities.literal.findOne({ slug: use.slug });
      const at = before.trait.PLACED.at + 12;
      await world.call("/save", { target: use.slug, trait: { PLACED: { at } } });
      world.em.clear();
      assertEquals((await world.entities.literal.findOne({ slug: use.slug })).trait.PLACED.at, at);
    });

    await t.step("a refusal at the daemon's root comes back as the domain throws it", async () => {
      const asset = literals.find((literal) => !literal.traits.includes("PLACED"));
      const error = await assertRejects(() => world.call("/save", { target: asset.slug, trait: { PLACED: { at: 0 } } }));
      assertInstanceOf(error, Refusal);
    });

    await t.step("every mode of the package is bound as the runtime binds it, each with its thread", async () => {
      const bound = [];
      for await (const type of Deno.readDir(join(PACKAGE, "modes"))) for await (const slug of Deno.readDir(join(PACKAGE, "modes", type.name))) bound.push(`${type.name}/${slug.name}`);
      assertEquals(Object.keys(world.modes).sort(), bound.sort());
      for (const mode of Object.values(world.modes)) assertEquals([mode.daemon, mode.entity.daemon], ["vega", "vega"]);
      for (const mode of world.installed) assertEquals(mode.daemon, "vega");
      assertEquals(await world.invoke("asset/render", "/status", {}), { refused: null, answer: { paused: false, jobs: [] } });
    });

    await t.step("a tool armed on a mode's thread writes that mode's buffer", async () => {
      const asset = literals.find((literal) => !literal.traits.includes("PLACED"));
      await world.armed("asset/editor", "/open", { slug: asset.slug });
      world.em.clear();
      assertEquals((await world.entities.buffer.findOne({ id: world.modes["asset/editor"].buffer.id })).data.subject, asset.slug);
    });

    await t.step("the recipe's consumption: this machine's ffmpeg, a ComfyUI that says nothing answers, a scripted cortex", async () => {
      assert(await world.daemon.providers.ffmpeg.holds("libx264"));
      const error = await assertRejects(() => world.daemon.providers.comfyui.send({}));
      assert(error.message.startsWith(`[comfyui] no ComfyUI answers at ${NOWHERE}`), error.message);
      assertEquals(await world.invoke("asset/editor", "/faculties", {}), {
        refused: null,
        answer: { faculties: [{ type: FACULTY.type, id: FACULTY.id, tune: FACULTY.tune }], sentence: null },
      });
    });

    await t.step("a made picture is the script's, never a faculty's, and a suite may script another", async () => {
      const picture = await world.modes["asset/render"].harness.picture.render({ id: FACULTY.id, prompt: "mara", images: [], settings: { aspect: "2:3" } });
      assertEquals([picture.images.length, picture.images[0].mime, picture.provider], [1, "image/png", "scripted"]);
      const probed = await world.daemon.providers.ffmpeg.probe(await Deno.makeTempFile({ suffix: ".png" }).then(async (path) => {
        await Deno.writeFile(path, Uint8Array.from(atob(picture.images[0].data), (character) => character.charCodeAt(0)));
        return path;
      }));
      assertEquals([probed.width, probed.height], [512, 768]);
      const before = world.scripted.picture;
      world.scripted.picture = async (request) => ({ images: [], id: request.id });
      assertEquals(await world.modes["asset/render"].harness.picture.render({ id: "x", prompt: "y", images: [], settings: {} }), { images: [], id: "x" });
      world.scripted.picture = before;
    });
  } finally {
    await world.stop();
  }
});

Deno.test({ name: "seeded", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const takes = await Deno.makeTempDir({ prefix: "vega-seeded-" });
  try {
    const first = await mount({ seed: ["reel-pier", "reel-shot-once"], takes });
    let stamps;
    try {
      await t.step("a seed renders through the worker until its plan is kept", async () => {
        for (const asset of ["reel-pier", "reel-shot-once"]) {
          const plan = await first.entities.literal.plan({ asset });
          assertEquals(plan.map((entry) => entry.mark), plan.map(() => "kept"));
        }
        assertEquals(first.seeded["reel-shot-once"].queued.map((one) => one.asset), ["reel-shot-once"]);
        stamps = (await first.entities.note.takes()).map((take) => take.stamp).sort();
        assertEquals(first.daemon.domain.executors.EXECUTORS, { ...domain.executors.EXECUTORS });
      });
    } finally {
      await first.stop();
    }

    await t.step("a rendered take is kept in the folder by its stamp, a sourced one is not copied", async () => {
      const held = [];
      for await (const entry of Deno.readDir(takes)) if (entry.name.endsWith(".json")) held.push(JSON.parse(await Deno.readTextFile(join(takes, entry.name))).asset);
      assertEquals(held, ["reel-shot-once"]);
    });

    await t.step("a second world finds the takes again by their stamps, and its world is the first's", async () => {
      const second = await mount({ seed: ["reel-pier", "reel-shot-once"], takes });
      try {
        assertEquals((await second.entities.note.takes()).map((take) => take.stamp).sort(), stamps);
        const files = await second.entities.file.find({ path: { $like: "takes/%" } }, { filters: false });
        assertEquals(files.length, 1);
      } finally {
        await second.stop();
      }
    });

    await t.step("source is not mutated", async () => {
      assertEquals((await freight(join(PACKAGE, "tests/topographies/reel/freight"))).length, 6);
    });
  } finally {
    await Deno.remove(takes, { recursive: true });
  }
});

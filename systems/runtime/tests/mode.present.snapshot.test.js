import { join } from "@std/path";
import { belt, Cortex, mime, Path, specimen, v, Vector } from "@vivalence/typology";
import { gestalten, traits } from "@vivalence/runtime";
import { mountMode } from "@vivalence/runtime/scenarios";

const SNAPSHOTS = new URL("./snapshots", import.meta.url).pathname;
const HOT = Deno.env.get("SNAPSHOT_HOT") === "1";
const { SURFACED, REPLING, TWITCHY, FILESET, FILESINK, DATASINK, ATTACHED, SURFACING, BOOTED, LOOPING, CONVERSATION, EMBEDDING } = traits.mode;

const TRAITS = [
  "HARNESS",
  "TOOLING",
  "EMBEDDING",
  "PRIMER",
  "REPLING",
  "EXPOSED",
  "EMITTER",
  "SURFACED",
  "FILESET",
  "DATASET",
  "DATASINK",
  "FILESINK",
  "TWITCHY",
  "CONVERSATION",
  "INTENTED",
  "BOOTED",
  "LOOPING",
  "SURFACING",
  "ATTACHED",
];

const TIDE = 'Read the tide table of a port. Example: { port: "brest" }';

const FILES = { "tides/brest.md": "# Brest\n", "tides/dover.md": "# Dover\n", "charts/brest.json": "{}" };

const lighthouse = {
  manifest: {
    type: "keeper",
    slug: "lighthouse",
    name: "Lighthouse",
    version: "0.1.0",
    description: "Keeps the light and reads the tide.",
    traits: TRAITS,
  },
  buffer: v.buffer({ data: {} }),
  tools: new Vector().open({ nature: "/tide/read", valence: TIDE }, () => ({ message: "low" })),
  primer: new Vector().open({ nature: "voice", valence: "the voice the keeper writes in" }, "You keep the light."),
  emitter: new Vector().open({ nature: "/chart", valence: "a tide chart" }, () => ({})),
  aperture: new Vector().open("/tides", () => []),
};

let scenario;
let root;
let booted = 0;

specimen.beforeAll(async () => {
  root = await Deno.makeTempDir({ prefix: "viva-present-" });
  for (const [path, text] of Object.entries(FILES)) {
    await Deno.mkdir(join(root, "source/shipped", path, ".."), { recursive: true });
    await Deno.writeTextFile(join(root, "source/shipped", path), text);
  }
  await Deno.mkdir(join(root, "mountpoint"), { recursive: true });
  scenario = await mountMode(lighthouse, { cortex: new Cortex() });
  const mode = scenario.mode;
  mode.module.surfaces = [{ slug: "lamp", mount: "buffer/Lamp.svelte", mime: mime.dom.svelte }];
  mode.module.repl = new Vector().open({ nature: "/tide", valence: "show the tide. Example: /tide" }, () => "low");
  mode.module.twitch = new Vector().open("/after/buffer/create", () => {});
  mode.module.attachment = new Vector().open("/status", () => "lit");
  mode.module.source = { dirname: join(root, "source") };
  mode.module.fileset = { path: "shipped" };
  mode.module.datasink = {};
  mode.module.boot = () => {
    booted++;
  };
  mode.repl = new Vector();
  mode.mountpoint = new Path(join(root, "mountpoint"));
  mode.entity.installed = "";
  const finalizers = await gestalten.belt.stagger(mode, scenario.daemon, {
    SURFACED,
    REPLING,
    TWITCHY,
    FILESET,
    FILESINK,
    DATASINK,
    ATTACHED,
    SURFACING,
    BOOTED,
    LOOPING,
    CONVERSATION,
    EMBEDDING,
  });
  for (const finalize of finalizers) await finalize();
  scenario.daemon.entities.literal.create({ slug: "brest", ontology: "port", mode: mode.id, daemon: scenario.daemon.slug });
  scenario.daemon.entities.literal.create({ slug: "dover", ontology: "port", mode: mode.id, daemon: scenario.daemon.slug });
  scenario.daemon.entities.literal.create({ slug: "spring", ontology: "tide", mode: mode.id, daemon: scenario.daemon.slug });
  scenario.daemon.entities.symbol.create({ slug: "port", mode: mode.id, daemon: scenario.daemon.slug });
  await scenario.em.flush();
});

specimen.afterAll(async () => {
  await scenario.orm.close();
  await Deno.remove(root, { recursive: true });
});

specimen.describe("gestalten.present — what a mode's traits hold, as a model reads it inside the mode envelope", () => {
  specimen.it("every trait of the catalog has a detail", () => {
    specimen.expect(gestalten.PRESENT.map(([trait]) => trait)).toEqual(TRAITS);
  });

  specimen.it("a mode wearing every trait: the detail of each pins; a path under the rig reads <root>", async () => {
    const mode = scenario.mode;
    const body = await gestalten.present({ entities: scenario.daemon.entities }, mode);
    const pojo = JSON.parse(JSON.stringify(body).replaceAll(await Deno.realPath(root), "<root>").replaceAll(root, "<root>"));
    if (HOT) specimen.snapshot(pojo, { base: SNAPSHOTS, locate: "mode-present.snapshot.json", parse: (value) => value });
    specimen.expect(pojo).toEqual(JSON.parse(Deno.readTextFileSync(join(SNAPSHOTS, "mode-present.snapshot.json"))));
    specimen.expect(Object.keys(pojo)).toEqual(TRAITS);
    specimen.expect(pojo.TOOLING[0]).toEqual({ path: "/tide/read", valence: TIDE });
    specimen.expect(pojo.TOOLING.map((tool) => tool.path)).toContain("/surface/create");
    specimen.expect(pojo.FILESET.files).toBe(Object.keys(FILES).length);
    specimen.expect(pojo.DATASET).toEqual({ literals: 3, symbols: 1, ontologies: { port: 2, tide: 1 } });
    specimen.expect(booted).toBe(1);
  });

  specimen.it("the envelope: identity and description in the tag, the details as JSON inside", async () => {
    const mode = scenario.mode;
    const body = await gestalten.present({ entities: scenario.daemon.entities }, mode);
    const text = belt.envelope.enclosed(
      "mode",
      {
        id: mode.entity.id,
        type: mode.manifest.type,
        slug: mode.manifest.slug,
        name: mode.manifest.name,
        version: mode.manifest.version,
        description: mode.manifest.description,
      },
      body,
    );
    const [open, inside, close] = text.split("\n");
    specimen.expect(open).toBe(
      `<mode id="${mode.entity.id}" type="${lighthouse.manifest.type}" slug="${lighthouse.manifest.slug}" name="${lighthouse.manifest.name}" version="${lighthouse.manifest.version}" description="${lighthouse.manifest.description}">`,
    );
    specimen.expect(JSON.parse(inside)).toEqual(JSON.parse(JSON.stringify(body)));
    specimen.expect(close).toBe("</mode>");
  });

  specimen.it("a trait with no detail throws by name", async () => {
    const stranger = { manifest: { type: "keeper", slug: "stranger", traits: ["UNHEARD"] } };
    await specimen.expect(gestalten.present({}, stranger)).rejects.toThrow("UNHEARD");
  });
});

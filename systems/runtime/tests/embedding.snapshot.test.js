import { join } from "@std/path";
import { Path, shard, specimen, steer, Vector } from "@vivalence/typology";
import { Runtime, traits } from "@vivalence/runtime";
import * as gestalten from "../gestalten/index.js";
import { create } from "./scenarios/cortex.js";
import { textTurn } from "./scenarios/fixtures.js";

const SNAPSHOTS = new URL("./snapshots", import.meta.url).pathname;
const HOT = Deno.env.get("SNAPSHOT_HOT") === "1";
const FILE = "embedding.snapshot.json";
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

const FILES = [
  { path: "chart.png", mime: "image/png", kind: "image", text: "PNG-a-tide-chart" },
  { path: "note.ogg", mime: "audio/ogg", kind: "audio", text: "OggS-a-voice-note" },
  { path: "swell.mp4", mime: "video/mp4", kind: "video", text: "ftyp-a-swell" },
  { path: "almanac.pdf", mime: "application/pdf", kind: "document", text: "%PDF-an-almanac" },
  { path: "tides.md", mime: "text/markdown", kind: "text", text: "# Tides\n" },
];

const VOICE = { valence: "the voice Dewey writes in", text: "Speak plainly." };
const DRILL = { valence: "Deals a drill.", input: { type: "object", properties: { verb: { type: "string" } } } };

const seen = [];
const witness = {
  type: "dialogue",
  id: "witness",
  tune: [0.5, 0.5, 0.5],
  context: 1000,
  channels: {
    render: {
      in: [{ type: "text" }, ...FILES.map((file) => ({ type: file.kind }))],
      out: [{ type: "text" }],
      via: async (request) => {
        seen.push(request);
        return textTurn("heard");
      },
    },
  },
};

const leaves = (vector) =>
  steer.trie
    .leaves(vector)
    .map((leaf) => leaf.steps.map((step) => step.nature).join("/"))
    .sort();

let scenario;
let directory;

specimen.describe("gestalten.embedding — every part of the default, as a model reads it", () => {
  specimen.beforeAll(async () => {
    directory = await Deno.makeTempDir({ prefix: "viva-embedding-" });
    scenario = await create({ faculties: [witness] });
    const runtime = new Runtime({ mask: { manifest: { slug: "runtime" }, reference: new Path("/runtime/runtime") }, daemons: { [scenario.daemon.slug]: scenario.daemon } });
    scenario.dewey.aperture.branch("/harness").use(shard.context.bind("runtime", runtime));
    scenario.dewey.module.primer = new Vector().open({ nature: "voice", valence: VOICE.valence }, VOICE.text);
    traits.mode.PRIMER(scenario.dewey);
    scenario.dewey.tools = new Vector().open({ nature: "/drill", valence: DRILL.valence, input: DRILL.input }, () => ({ message: "dealt" }));
  });

  specimen.afterAll(async () => {
    await scenario.orm.close();
    await Deno.remove(directory, { recursive: true });
  });

  specimen.it("one part of each type, a file of each kind: what leaves pins", async () => {
    const thread = await scenario.createThread();
    const turn = await scenario.entities.turn.chain({
      role: "user",
      parts: [{ type: "text", text: "what is this word?" }],
      parent: null,
      thread: thread.id,
      mode: scenario.dewey.id,
    });
    await scenario.entities.buffer.create({
      mode: scenario.dewey.id,
      mime: "text/javascript",
      data: { text: "const a = 1;" },
      thread: thread.id,
      turns: [turn.id],
    });
    const literal = await scenario.entities.literal.create({
      slug: "casa",
      ontology: "word",
      symbol: { word: { lemma: "casa" } },
      mode: scenario.dewey.id,
      daemon: scenario.daemon.slug,
    });
    const symbol = await scenario.entities.symbol.create({ slug: "noun", mode: scenario.dewey.id, daemon: scenario.daemon.slug });
    turn.notes.add(
      await scenario.entities.note.create({ slug: "seen", mode: scenario.dewey.id, daemon: scenario.daemon.slug }),
    );
    turn.literals.add(literal);
    turn.symbols.add(symbol);
    const files = [];
    for (const { path, mime, text } of FILES) {
      await Deno.writeTextFile(join(directory, path), text);
      files.push(
        await scenario.entities.file.upload({
          mode: scenario.fixtures.dewey,
          path,
          mount: join(directory, path),
          mime,
          hash: path,
          bytes: new TextEncoder().encode(text).length,
          thread: thread.id,
        }),
      );
    }
    await scenario.em.flush();
    scenario.em.clear();
    const home = `${scenario.daemon.reference.absolute}/mode/${scenario.dewey.manifest.type}/${scenario.dewey.manifest.slug}`;

    await scenario.dewey.harness.dialogue.render({
      thread: thread.id,
      id: "witness",
      parts: [
        ...files.map((file) => ({ type: "file", file: file.id })),
        { type: "mode", mode: scenario.fixtures.dewey.id },
        { type: "thread", thread: thread.id },
        { type: "primer", reference: `${home}/voice` },
        { type: "tool", reference: `${home}/drill` },
      ],
    });

    const [plain, buffer, held, kind, note] = seen[0].turns[0].parts;
    const handed = seen[0].turns[1].parts.slice(0, FILES.length);
    const [mode, conversation, primer, tool] = seen[0].turns[1].parts.slice(FILES.length);
    const embedded = {
      "*": plain,
      buffer,
      literal: held,
      symbol: kind,
      note,
      file: Object.fromEntries(FILES.map((file, index) => [file.mime, handed[index]])),
      mode,
      thread: conversation,
      primer,
      tool,
    };
    const pojo = JSON.parse(JSON.stringify(embedded).replaceAll(UUID, "<id>"));
    if (HOT) specimen.snapshot(pojo, { base: SNAPSHOTS, locate: FILE, parse: (value) => value });
    specimen.expect(pojo).toEqual(JSON.parse(Deno.readTextFileSync(join(SNAPSHOTS, FILE))));
    specimen.expect(Object.keys(pojo).sort()).toEqual(leaves(gestalten.embedding));
    specimen.expect(seen[0].turns[0].parts).toHaveLength(5);
    specimen.expect(seen[0].turns[1].parts).toHaveLength(FILES.length + 4);
    specimen.expect(Object.values(pojo.file).map((part) => part.type)).toEqual(FILES.map((file) => file.kind));
  });
});

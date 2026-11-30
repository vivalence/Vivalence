import { assert, assertEquals, assertRejects, assertThrows } from "@std/assert";
import * as shapes from "../schematics.js";
import * as graph from "../graph.js";
import base from "../../../topologies/node/dataset/symbols/ported.js";
import comfy from "../../../topologies/node/dataset/symbols/comfy.js";
import ours from "../../../topologies/node/dataset/symbols/ours.js";

const symbols = [...base, ...comfy, ...ours];
const ported = Object.fromEntries(symbols.map((symbol) => [symbol.slug, symbol.trait.PORTED]));
const kinds = { mara: "picture", dawn: "movie" };
const takes = { mara: "takes/mara-1.png", dawn: "takes/dawn-1.mp4" };

const link = (node, port) => ({ node, port });

const fixture = () => ({
  nodes: {
    mara: { type: "node.asset", at: [0, 0], values: { asset: "mara" }, inputs: {} },
    dawn: { type: "node.asset", at: [127, 0], values: { asset: "dawn" }, inputs: {} },
    words: { type: "node.text", at: [254, 0], values: { text: "mara walks the wall" }, inputs: {} },
    wan: {
      type: "node.comfy.wan-latent",
      at: [127, 130],
      values: { steps: 30, cfg: 6, seconds: 9, seed: 7 },
      inputs: { ref: link("mara", "take"), start: link("dawn", "take"), text: link("words", "text") },
    },
    decode: {
      type: "node.comfy.decode",
      at: [127, 260],
      values: {},
      inputs: { latent: link("wan", "latent") },
    },
    smooth: {
      type: "node.comfy.rife",
      at: [127, 390],
      values: { factor: 2 },
      inputs: { movie: link("decode", "movie") },
    },
    upscale: {
      type: "node.comfy.upscale",
      at: [127, 520],
      values: { scale: 2 },
      inputs: { movie: link("smooth", "movie") },
    },
  },
  output: link("upscale", "movie"),
});

const mixed = () => {
  const held = fixture();
  held.nodes.reverse = {
    type: "node.ours.reverse",
    at: [0, 0],
    values: {},
    inputs: { movie: link("upscale", "movie") },
  };
  held.nodes.trim = {
    type: "node.ours.trim",
    at: [0, 0],
    values: { start: 1, length: 2 },
    inputs: { movie: link("dawn", "take") },
  };
  held.output = link("reverse", "movie");
  return held;
};

const reversed = (held) => ({
  ...held,
  nodes: Object.fromEntries(Object.entries(held.nodes).reverse()),
});

const changed = (before, after) => Object.keys(before).filter((id) => before[id] !== after[id]);

const feeds = { mara: "aaaa", dawn: "bbbb" };

Deno.test("graph", async (t) => {
  const frozen = structuredClone({ fixture: fixture(), mixed: mixed() });

  await t.step("every symbol is a PORTED, each class is carried once", () => {
    assertEquals(symbols.flatMap((symbol) => [...shapes.PORTED.errors(symbol.trait.PORTED)]), []);
    assertEquals(symbols.flatMap((symbol) => [...shapes.SLUG.errors(symbol.slug)]), []);
    assertEquals(new Set(symbols.map((symbol) => symbol.slug)).size, symbols.length);
    assert(graph.classes(ported).has("VAEDecode"));
    assertEquals(graph.classes(ported).get("LoadVideo"), "node.asset");
  });

  await t.step("order puts the upstream first, never as written, and refuses a cycle with a sentence", () => {
    const held = reversed(fixture());
    assertEquals(Object.keys(held.nodes)[0], "upscale");
    const listed = graph.order(held);
    assertEquals(listed.length, 7);
    for (const wire of graph.wires(held)) {
      assert(listed.indexOf(wire.from.node) < listed.indexOf(wire.to.node), `${wire.from.node} before ${wire.to.node}`);
    }
    const closed = fixture();
    closed.nodes.wan.inputs.start = link("upscale", "movie");
    assertEquals(graph.cycle(closed), ["wan", "decode", "smooth", "upscale", "wan"]);
    assertThrows(
      () => graph.order(closed),
      Error,
      "the graph has a cycle: wan → decode → smooth → upscale → wan",
    );
    const lost = fixture();
    lost.nodes.decode.inputs.latent = link("nobody", "latent");
    assertThrows(() => graph.order(lost), Error, "node decode reads latent from node nobody");
  });

  await t.step("a bypassed node is routed around in order", () => {
    const held = fixture();
    held.nodes.smooth.bypass = true;
    assertEquals(graph.order(held), ["mara", "dawn", "words", "wan", "decode", "upscale"]);
    assertEquals(graph.sources(held, "upscale"), ["decode"]);
  });

  await t.step("legal is null or the sentence that refuses", () => {
    const held = fixture();
    const cases = [
      [link("dawn", "take"), link("smooth", "movie"), null],
      [link("dawn", "take"), link("upscale", "movie"), null],
      [link("mara", "take"), link("wan", "ref"), null],
      [link("dawn", "take"), link("wan", "ref"), "dawn.take gives movie and wan.ref takes picture"],
      [link("dawn", "take"), link("decode", "latent"), "dawn.take gives movie and decode.latent takes latent"],
      [link("words", "text"), link("wan", "start"), "words.text gives text and wan.start takes movie"],
      [link("decode", "movie"), link("wan", "start"), "decode is downstream of wan: the link would close a cycle"],
      [link("upscale", "movie"), link("smooth", "movie"), "upscale is downstream of smooth: the link would close a cycle"],
      [link("smooth", "movie"), link("smooth", "movie"), "smooth cannot feed itself"],
      [link("smooth", "movie"), link("decode", "movie"), "decode has no input movie"],
      [link("smooth", "latent"), link("upscale", "movie"), "smooth has no output latent"],
      [link("nobody", "take"), link("upscale", "movie"), "the graph holds no node nobody"],
    ];
    for (const [from, to, sentence] of cases) {
      assertEquals(graph.legal(held, ported, kinds, { from, to }), sentence, `${from.node} → ${to.node}.${to.port}`);
    }
    assertEquals(
      graph.legal(held, ported, { mara: "picture" }, { from: link("dawn", "take"), to: link("smooth", "movie") }),
      "no kind is known for the asset dawn",
    );
    assertEquals(graph.legal(held, ported, kinds, { from: link("decode", "movie"), to: link("upscale", "movie") }), null);
  });

  await t.step("a stamp is unmoved by a position and moved by a value, a bypass and an input", async () => {
    const before = await graph.stamps(fixture(), feeds);
    assertEquals(Object.keys(before), graph.walk(fixture()));
    assert(Object.values(before).every((stamp) => /^[0-9a-f]{16}$/.test(stamp)));

    const dragged = fixture();
    for (const node of Object.values(dragged.nodes)) node.at = [node.at[1] + 9, node.at[0] + 3];
    assertEquals(changed(before, await graph.stamps(dragged, feeds)), []);

    const turned = fixture();
    turned.nodes.wan.values.steps = 31;
    assertEquals(changed(before, await graph.stamps(turned, feeds)), ["wan", "decode", "smooth", "upscale"]);

    const bypassed = fixture();
    bypassed.nodes.smooth.bypass = true;
    const routed = await graph.stamps(bypassed, feeds);
    assertEquals(changed(before, routed), ["smooth", "upscale"]);

    const unbypassed = fixture();
    unbypassed.nodes.smooth.bypass = false;
    assertEquals(changed(before, await graph.stamps(unbypassed, feeds)), []);

    const swallowed = fixture();
    swallowed.nodes.smooth.bypass = true;
    swallowed.nodes.smooth.values.factor = 8;
    assertEquals(changed(routed, await graph.stamps(swallowed, feeds)), ["smooth"]);

    assertEquals(
      changed(before, await graph.stamps(fixture(), { ...feeds, mara: "cccc" })),
      ["mara", "wan", "decode", "smooth", "upscale"],
    );
    assertEquals(changed(before, await graph.stamps(fixture(), { dawn: "bbbb" })), ["mara", "wan", "decode", "smooth", "upscale"]);

    const rewritten = fixture();
    rewritten.nodes.words.values.text = "another";
    assertEquals(changed(before, await graph.stamps(rewritten, feeds)), ["words", "wan", "decode", "smooth", "upscale"]);
  });

  await t.step("a mark is kept, stale or never against what a run landed", async () => {
    const held = fixture();
    const landed = await graph.stamps(held, feeds);
    assertEquals(
      await graph.marks(held, feeds, landed),
      { mara: "kept", dawn: "kept", words: "kept", wan: "kept", decode: "kept", smooth: "kept", upscale: "kept" },
    );
    const turned = fixture();
    turned.nodes.smooth.values.factor = 4;
    assertEquals(
      await graph.marks(turned, feeds, landed),
      { mara: "kept", dawn: "kept", words: "kept", wan: "kept", decode: "kept", smooth: "stale", upscale: "stale" },
    );
    const { wan, decode, ...partial } = landed;
    assertEquals(
      await graph.marks(held, feeds, partial),
      { mara: "kept", dawn: "kept", words: "kept", wan: "never", decode: "never", smooth: "kept", upscale: "kept" },
    );
    const skipped = fixture();
    skipped.nodes.smooth.bypass = true;
    assertEquals(Object.keys(await graph.marks(skipped, feeds, landed)), ["mara", "dawn", "words", "wan", "decode", "upscale"]);
  });

  await t.step("staled is the node and everything downstream, as the board's dirty", () => {
    const held = fixture();
    assertEquals(graph.staled(held, "wan"), ["wan", "decode", "smooth", "upscale"]);
    assertEquals(graph.staled(held, "smooth"), ["smooth", "upscale"]);
    assertEquals(graph.staled(held, "upscale"), ["upscale"]);
    assertEquals(graph.staled(held, "dawn"), ["dawn", "wan", "decode", "smooth", "upscale"]);
    assertEquals(graph.staled(held, "words"), ["words", "wan", "decode", "smooth", "upscale"]);
    assertThrows(() => graph.staled(held, "nobody"), Error, "the graph holds no node nobody");
  });

  await t.step("arranged is the design's seven nodes, by depth, and the box that holds them", () => {
    const { at, box } = graph.arranged(fixture());
    assertEquals(at, {
      mara: [0, 0],
      dawn: [127, 0],
      words: [254, 0],
      wan: [127, 130],
      decode: [127, 260],
      smooth: [127, 390],
      upscale: [127, 520],
    });
    assertEquals(box, { width: 366, height: 564 });
    assertEquals(graph.arranged({ nodes: {} }), { at: {}, box: { width: 0, height: 0 } });
    const wide = fixture();
    wide.nodes.trim = { type: "node.ours.trim", at: [0, 0], values: {}, inputs: { movie: link("dawn", "take") } };
    wide.nodes.extra = { type: "node.ours.reverse", at: [0, 0], values: {}, inputs: { movie: link("dawn", "take") } };
    const placed = graph.arranged(wide).at;
    assertEquals([placed.wan, placed.trim, placed.extra].map(([, y]) => y), [130, 130, 130]);
    assertEquals(new Set([placed.wan, placed.trim, placed.extra].map(([x]) => x)).size, 3);
  });

  await t.step("lower is ComfyUI's prompt for the ComfyUI part, with the class from the symbol's data", () => {
    const [run, ...rest] = graph.lower(fixture(), takes, ported, kinds);
    assertEquals(rest, []);
    assertEquals(run.engine, "comfy");
    assertEquals(run.nodes, ["wan", "decode", "smooth", "upscale"]);
    assertEquals(run.prompt, {
      mara: { class_type: "LoadImage", inputs: { image: "takes/mara-1.png" }, _meta: { title: "mara" } },
      dawn: { class_type: "LoadVideo", inputs: { file: "takes/dawn-1.mp4" }, _meta: { title: "dawn" } },
      wan: {
        class_type: "WanImageToVideo",
        inputs: {
          steps: 30,
          cfg: 6,
          seconds: 9,
          seed: 7,
          ref: ["mara", 0],
          start: ["dawn", 0],
          text: "mara walks the wall",
        },
        _meta: { title: "wan", texts: { text: "words" } },
      },
      decode: { class_type: "VAEDecode", inputs: { latent: ["wan", 0] }, _meta: { title: "decode" } },
      smooth: { class_type: "RIFE VFI", inputs: { factor: 2, movie: ["decode", 0] }, _meta: { title: "smooth" } },
      upscale: { class_type: "ImageScaleBy", inputs: { scale: 2, movie: ["smooth", 0] }, _meta: { title: "upscale" } },
    });
    assertEquals(run.needs, []);
    assertEquals(run.outputs, [link("upscale", "movie")]);
    assertThrows(() => graph.lower(fixture(), { mara: "takes/mara-1.png" }, ported, kinds), Error, "the asset dawn has no take to load");
    assertThrows(() => graph.lower(fixture(), takes, ported, { mara: "picture" }), Error, "no kind is known for the asset dawn");
    assertThrows(() => graph.lower(fixture(), takes, ported, { mara: "picture", dawn: "speech" }), Error, "no loader reads a speech asset");
  });

  await t.step("lower splits a mixed graph into runs by engine, upstream first", () => {
    const runs = graph.lower(mixed(), takes, ported, kinds);
    const backwards = graph.lower(reversed(mixed()), takes, ported, kinds);
    assertEquals(backwards.length, 3);
    assert(backwards.findIndex((run) => run.nodes.includes("upscale")) < backwards.findIndex((run) => run.nodes.includes("reverse")));
    assertEquals(runs.map((run) => [run.engine, run.nodes]), [
      ["comfy", ["wan", "decode", "smooth", "upscale"]],
      ["ours", ["trim"]],
      ["ours", ["reverse"]],
    ]);
    assertEquals(runs[0].outputs, [link("upscale", "movie")]);
    assertEquals(runs[1].prompt, null);
    assertEquals(runs[1].needs, [{ from: link("dawn", "take"), to: { node: "trim", port: "movie" } }]);
    assertEquals(runs[1].outputs, []);
    assertEquals(runs[2].needs, [{ from: link("upscale", "movie"), to: { node: "reverse", port: "movie" } }]);
    assertEquals(runs[2].outputs, [link("reverse", "movie")]);

    const crossed = mixed();
    crossed.nodes.after = {
      type: "node.comfy.rife",
      at: [0, 0],
      values: { factor: 2 },
      inputs: { movie: link("reverse", "movie") },
    };
    crossed.output = link("after", "movie");
    const staged = graph.lower(crossed, takes, ported, kinds);
    assertEquals(staged.map((run) => [run.engine, run.nodes]), [
      ["comfy", ["wan", "decode", "smooth", "upscale"]],
      ["ours", ["trim"]],
      ["ours", ["reverse"]],
      ["comfy", ["after"]],
    ]);
    assertEquals(staged[3].prompt, {
      after: { class_type: "RIFE VFI", inputs: { factor: 2 }, _meta: { title: "after" } },
    });
    assertEquals(staged[3].needs, [{ from: link("reverse", "movie"), to: { node: "after", port: "movie" } }]);
  });

  await t.step("a bypassed node is routed around in lowering, by the kind it carries", () => {
    const held = fixture();
    held.nodes.smooth.bypass = true;
    const [run] = graph.lower(held, takes, ported, kinds);
    assertEquals(run.nodes, ["wan", "decode", "upscale"]);
    assertEquals(run.prompt.upscale.inputs.movie, ["decode", 0]);
    assertEquals(Object.hasOwn(run.prompt, "smooth"), false);
    held.nodes.decode.bypass = true;
    const [open] = graph.lower(held, takes, ported, kinds);
    assertEquals(open.prompt.upscale.inputs, { scale: 2 });
  });

  await t.step("lift reads a prompt back: lower then lift gives the graph back", () => {
    const held = fixture();
    const [run] = graph.lower(held, takes, ported, kinds);
    assertEquals(graph.lift(run.prompt, ported, takes, held.output), held);
    assertEquals(graph.lift(run.prompt, ported, takes), held);
    assertThrows(() => graph.lift({ 1: { class_type: "KSampler", inputs: {} } }, ported, takes), Error, "class KSampler");
    assertThrows(
      () => graph.lift({ 1: { class_type: "LoadImage", inputs: { image: "elsewhere.png" } } }, ported, takes),
      Error,
      "reads elsewhere.png, which no take names",
    );
    assertThrows(
      () => graph.lift({ 1: { class_type: "VAEDecode", inputs: { latent: ["9", 0] } } }, ported, takes),
      Error,
      "node 9, which it does not hold",
    );
    assertThrows(
      () => graph.lift({ 1: { class_type: "VAEDecode", inputs: { odd: 1 } } }, ported, takes),
      Error,
      "class VAEDecode has no input odd",
    );
    const foreign = graph.lift(
      {
        1: { class_type: "ImageScaleBy", inputs: { scale: 2, movie: ["2", 0] } },
        2: { class_type: "WanImageToVideo", inputs: { text: "hello", seed: 1 } },
      },
      ported,
      takes,
    );
    assertEquals(Object.keys(foreign.nodes).sort(), ["1", "2", "2.text"]);
    assertEquals(foreign.nodes["2"].inputs.text, link("2.text", "text"));
    assertEquals(foreign.output, link("1", "movie"));
  });

  await t.step("a LiteGraph workflow is adopted, its widgets by the order the symbol carries", () => {
    const workflow = {
      last_node_id: 4,
      last_link_id: 3,
      nodes: [
        {
          id: 4,
          type: "ImageScaleBy",
          pos: [300, 500],
          mode: 4,
          inputs: [{ name: "movie", type: "IMAGE", link: 3 }],
          outputs: [{ name: "movie", type: "IMAGE", links: null }],
          widgets_values: ["lanczos", 2],
        },
        {
          id: 1,
          type: "LoadImage",
          pos: [10, 20],
          mode: 0,
          outputs: [{ name: "take", type: "IMAGE", links: [1] }],
          widgets_values: ["mara.png", "image"],
        },
        {
          id: 2,
          type: "WanImageToVideo",
          pos: [200, 100],
          inputs: [{ name: "ref", type: "IMAGE", link: 1 }],
          outputs: [{ name: "latent", type: "LATENT", links: [2] }],
          widgets_values: [156680208700286, "randomize", 30, 6, 9],
        },
        {
          id: 3,
          type: "VAEDecode",
          pos: [200, 300],
          mode: 0,
          inputs: [{ name: "latent", type: "LATENT", link: 2 }],
          outputs: [{ name: "movie", type: "IMAGE", links: [3] }],
        },
      ],
      links: [
        [1, 1, 0, 2, 0, "IMAGE"],
        [2, 2, 0, 3, 0, "LATENT"],
        [3, 3, 0, 4, 0, "IMAGE"],
      ],
      version: 0.4,
    };
    const adopted = graph.adopted(workflow, ported);
    assertEquals(adopted, {
      nodes: {
        4: {
          type: "node.comfy.upscale",
          at: [300, 500],
          values: { scale: 2 },
          inputs: { movie: link("3", "movie") },
          bypass: true,
        },
        1: { type: "node.asset", at: [10, 20], values: { asset: "mara.png" }, inputs: {} },
        2: {
          type: "node.comfy.wan-latent",
          at: [200, 100],
          values: { seed: 156680208700286, steps: 30, cfg: 6, seconds: 9 },
          inputs: { ref: link("1", "take") },
        },
        3: { type: "node.comfy.decode", at: [200, 300], values: {}, inputs: { latent: link("2", "latent") } },
      },
      output: link("3", "movie"),
    });
    assertEquals(graph.order(adopted), ["1", "2", "3"]);

    const unknown = structuredClone(workflow);
    unknown.nodes.push({ id: 5, type: "KSampler", pos: [0, 0], widgets_values: [1, true, 20, 8, "euler", "normal", 1] });
    assertThrows(() => graph.adopted(unknown, ported), Error, "class KSampler, which no symbol carries");

    const muted = structuredClone(workflow);
    muted.nodes[1].mode = 2;
    assertThrows(() => graph.adopted(muted, ported), Error, "node 1 (LoadImage) is muted, mode 2");

    const keyed = structuredClone(workflow);
    keyed.nodes[2].widgets_values = { seed: 1 };
    assertThrows(() => graph.adopted(keyed, ported), Error, "by name, not by position");

    const strange = structuredClone(workflow);
    strange.nodes[2].inputs = [{ name: "mystery", type: "IMAGE", link: 1 }];
    assertThrows(() => graph.adopted(strange, ported), Error, "class WanImageToVideo has no input mystery");
  });

  await t.step("source is not mutated", async () => {
    const held = fixture();
    const joined = mixed();
    await graph.stamps(held, feeds);
    await graph.marks(held, feeds, {});
    graph.order(held);
    graph.staled(held, "wan");
    graph.arranged(held);
    graph.legal(held, ported, kinds, { from: link("decode", "movie"), to: link("upscale", "movie") });
    graph.lower(joined, takes, ported, kinds);
    graph.lift(graph.lower(held, takes, ported, kinds)[0].prompt, ported, takes);
    assertEquals({ fixture: held, mixed: joined }, frozen);
    assertEquals({ takes, kinds, feeds }, { takes: { mara: "takes/mara-1.png", dawn: "takes/dawn-1.mp4" }, kinds: { mara: "picture", dawn: "movie" }, feeds: { mara: "aaaa", dawn: "bbbb" } });
  });
});

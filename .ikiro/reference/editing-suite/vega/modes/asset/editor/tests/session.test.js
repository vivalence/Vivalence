import { assert, assertEquals, assertThrows } from "@std/assert";
import * as fold from "../../../../domain/vega/fold.js";
import * as graph from "../../../../domain/vega/graph.js";
import { Refusal } from "../../../../domain/vega/refusal.js";
import { apply, back, COMMANDS, laid, named, parse } from "../buffer/kit/commands.js";
import { kind, RAILS } from "../buffer/kit/rails.js";
import * as media from "../buffer/kit/media.js";
import assets from "../../../../tests/topographies/harbour/dataset/literals/assets.js";
import uses from "../../../../tests/topographies/harbour/dataset/literals/uses.js";
import cuts from "../../../../tests/topographies/harbour/dataset/literals/cuts.js";
import decisions from "../../../../tests/topographies/harbour/dataset/literals/decisions.js";

const ONTOLOGIES = ["asset", "use", "decision", "cut"];

const harbour = () => {
  const literals = [...assets, ...uses, ...cuts, ...decisions].map((literal) => ({
    slug: literal.slug,
    ontology: literal.symbols
      .map((symbol) => symbol.slug)
      .find((slug) => ONTOLOGIES.includes(slug)),
    traits: [...literal.traits],
    trait: structuredClone(literal.trait),
    symbols: literal.symbols.map((symbol) => symbol.slug),
  }));
  return Object.fromEntries(literals.map((literal) => [literal.slug, literal]));
};

const title = {
  slug: "words",
  ontology: "asset",
  traits: ["LABELED", "PARAMETRIC"],
  trait: {
    LABELED: { name: "Words" },
    PARAMETRIC: { generator: "title", params: { text: "Shot once", style: "meme" } },
  },
  symbols: ["asset", "kind.text"],
};

const spoken = {
  slug: "harbour.words.0",
  ontology: "use",
  traits: ["LABELED", "PLACED"],
  trait: {
    LABELED: { name: "words.0" },
    PLACED: {
      layer: "harbour",
      name: "words.0",
      ref: "words",
      track: "T",
      at: 12,
      span: { start: 0, duration: 48 },
      active: true,
    },
  },
  symbols: ["use"],
};

const bench = (literals, selection, lens = {}) => {
  const world = fold.fold(literals, lens);
  const clips = laid(world, "harbour", {}, {});
  return {
    literals,
    lens,
    world,
    base: world,
    subject: "harbour",
    stage: "film",
    selection,
    selected: clips.find((clip) => clip.slug === selection) ?? null,
    clips,
    playhead: 48,
    frame: world.harbour.trait.FRAMED,
    takes: {},
    tool: null,
    node: null,
    port: null,
  };
};

const graphing = (literals) => {
  const world = fold.fold(literals, {});
  return {
    literals,
    lens: {},
    world,
    base: world,
    subject: "dusk",
    stage: "graph",
    selection: null,
    selected: null,
    clips: [],
    takes: {},
    graphed: world.dusk.trait.GRAPHED,
    ported: {
      "node.ours.trim": {
        values: { start: { type: "number", default: 0 } },
        inputs: { movie: "movie" },
        outputs: { movie: "movie" },
      },
    },
    node: null,
    port: null,
  };
};

const ran = (session, name, argument) => {
  const writes = COMMANDS[name].writes(session, argument);
  return { writes, back: back(session.base, writes) };
};

Deno.test("session", async (t) => {
  const source = JSON.stringify(harbour());

  await t.step("a clip's speed writes one /save of PLACED.speed", () => {
    const session = bench(harbour(), "harbour.dawn.0");
    const { writes } = ran(session, "speed", 2);
    assertEquals(writes, [
      { nature: "/save", input: { target: "harbour.dawn.0", trait: { PLACED: { speed: 2 } } } },
    ]);
    const world = apply(session.world, writes);
    const clip = laid(world, "harbour", {}, {}).find((one) => one.name === "dawn.0");
    assertEquals(clip.duration, 48);
  });

  await t.step("its derived inverse puts the /save back", () => {
    const session = bench(harbour(), "harbour.dawn.0");
    const { writes, back: undone } = ran(session, "speed", 2);
    assertEquals(undone, [
      { nature: "/save", input: { target: "harbour.dawn.0", trait: { PLACED: { speed: null } } } },
    ]);
    const there = apply(session.world, writes);
    const again = apply(there, undone);
    const before = fold.placed(session.world["harbour.dawn.0"]);
    assertEquals(fold.placed(again["harbour.dawn.0"]), before);
    assert(!Object.hasOwn(again["harbour.dawn.0"].trait.PLACED, "speed"));
    assertEquals(again["harbour.dawn.0"].trait, session.world["harbour.dawn.0"].trait);
  });

  await t.step("a /save's inverse writes null for every field the change added", () => {
    const session = bench(harbour(), null);
    const { writes, back: undone } = ran(session, "codec", "hevc");
    assertEquals(undone[0].input.trait, { FRAMED: { codec: null } });
    const again = apply(apply(session.world, writes), undone);
    assertEquals(again.harbour.trait.FRAMED, session.world.harbour.trait.FRAMED);
  });

  await t.step("a reorder is one move of several writes, put back by one entry", () => {
    const session = bench(harbour(), "harbour.dusk.0");
    const dawn = fold.placed(session.world["harbour.dawn.0"]);
    const dusk = fold.placed(session.world["harbour.dusk.0"]);
    const argument = [
      { slug: "harbour.dusk.0", at: dawn.at, from: null, track: dusk.track },
      { slug: "harbour.dawn.0", at: 0, from: { use: "dusk.0", edge: "end" }, track: dawn.track },
    ];
    const { writes, back: undone } = ran(session, "move", argument);
    assertEquals(writes.map((write) => write.input), argument);
    assertEquals(undone.map((write) => write.input.slug), ["harbour.dawn.0", "harbour.dusk.0"]);
    assertEquals(COMMANDS.move.echo(argument, session), "dusk.0 · dawn.0");
    const again = apply(apply(session.world, writes), undone);
    for (const slug of ["harbour.dawn.0", "harbour.dusk.0"]) {
      assertEquals(fold.placed(again[slug]), fold.placed(session.world[slug]));
    }
  });

  await t.step("a look on a selected grade changes that grade and nests none", () => {
    const first = bench(harbour(), "harbour.pier.0");
    const placed = apply(first.literals, ran(first, "look", { filter: "warm", amount: 60 }).writes);
    const used = {
      slug: "harbour.grade-0.0",
      ontology: "use",
      traits: ["LABELED", "PLACED", "JOINED"],
      trait: {
        LABELED: { name: "grade-0.0" },
        PLACED: {
          layer: "harbour",
          name: "grade-0.0",
          ref: "grade-0",
          track: "fx",
          at: 0,
          from: { use: "pier.0", edge: "start" },
          span: { start: 0, duration: 24 },
          active: true,
        },
        JOINED: { joins: ["pier.0"] },
      },
      symbols: ["use", "op.grade"],
    };
    const grade = {
      slug: "grade-0",
      ontology: "asset",
      traits: ["LABELED", "PARAMETRIC"],
      trait: {
        LABELED: { name: "Grade" },
        PARAMETRIC: { generator: "op.grade", params: { filter: "warm", amount: 0.6 } },
      },
      symbols: ["asset"],
    };
    const session = bench({ ...placed, [grade.slug]: grade, [used.slug]: used }, used.slug);
    assertEquals(COMMANDS.look.read(session), { filter: "warm", amount: 60 });
    const { writes } = ran(session, "look", { filter: "cold", amount: 60 });
    assertEquals(writes, [{
      nature: "/save",
      input: {
        target: used.slug,
        trait: { PLACED: { params: { filter: "cold", amount: 0.6 } } },
      },
    }]);
    const clip = bench(harbour(), "harbour.crossfade.0");
    assertThrows(() => ran(clip, "look", { filter: "cold", amount: 60 }), Refusal, "is an op");
  });

  await t.step("a frame's shapes keep its shorter side", () => {
    const session = bench(harbour(), null);
    const frame = { width: 1080, height: 1920, rate: 30 };
    const shaped = { ...session, frame };
    const shapes = ["1:1", "16:9", "4:5", "9:16", "swap"]
      .map((word) => COMMANDS.frame.parse([word], shaped))
      .map((argument) => `${argument.width}x${argument.height}`);
    assertEquals(shapes, ["1080x1080", "1920x1080", "1080x1350", "1080x1920", "1920x1080"]);
    assertEquals(COMMANDS.frame.echo(COMMANDS.frame.read(shaped)), "1080 × 1920 · 30");
  });

  await t.step("new makes a reel, a film only wide and asked for", () => {
    const session = bench(harbour(), null);
    const made = (words) =>
      COMMANDS.new.writes(session, COMMANDS.new.parse(words))[0].input.symbols[0];
    assertEquals(made(["1080", "1920"]), "kind.reel");
    assertEquals(made(["1080", "1080"]), "kind.reel");
    assertEquals(made(["1920", "1080"]), "kind.reel");
    assertEquals(made(["1080", "1920", "film"]), "kind.reel");
    assertEquals(made(["1920", "1080", "film"]), "kind.film");
    const film = COMMANDS.new.writes(session, { width: 1920, height: 1080, kind: "film" });
    assertEquals(film[0].input.slug, "film-0");
  });

  await t.step("a committed file is slugged from its intake path, apart from what stands", () => {
    const world = harbour();
    assertEquals(media.slugged(world, "intake/Pier Two.d10ff661.mp4"), "pier-two");
    assertEquals(media.slugged(world, "intake/pier.d10ff661.mp4"), "pier-2");
  });

  await t.step("a /move's derived inverse names the fields it moved", () => {
    const session = bench(harbour(), "harbour.dusk.0");
    const argument = { from: { use: "dawn.0", edge: "end" }, at: -12 };
    const { writes, back: undone } = ran(session, "move", argument);
    assertEquals(writes[0].input, { slug: "harbour.dusk.0", ...argument });
    assertEquals(undone[0].input, { slug: "harbour.dusk.0", from: null, at: 84 });
    const there = laid(apply(session.world, writes), "harbour", {}, {});
    assertEquals(there.find((clip) => clip.name === "dusk.0").at, 84);
    const again = apply(apply(session.world, writes), undone);
    assertEquals(fold.placed(again["harbour.dusk.0"]).from, undefined);
  });

  await t.step("a text's style saves the ref's params whole", () => {
    const literals = { ...harbour(), words: title, [spoken.slug]: spoken };
    const session = bench(literals, spoken.slug);
    assertEquals(session.selected.kind, "text");
    const { writes, back: undone } = ran(session, "style", "caption");
    const params = { text: "Shot once", style: "caption" };
    assertEquals(writes[0].input, { target: "words", trait: { PARAMETRIC: { params } } });
    assertEquals(undone[0].input.trait.PARAMETRIC.params.style, "meme");
  });

  await t.step("an op's first look places a grade joining the clip, its back retracts it", () => {
    const session = bench(harbour(), "harbour.pier.0");
    const { writes, back: undone } = ran(session, "look", { filter: "warm", amount: 60 });
    assertEquals(writes.map((write) => write.nature), ["/asset", "/use"]);
    assertEquals(writes[1].input.joins, ["pier.0"]);
    assertEquals(writes[1].input.params, { filter: "warm", amount: 0.6 });
    assertEquals(undone.map((write) => write.input.slugs), [["harbour.grade-0.0"], ["grade-0"]]);
  });

  await t.step("a mask places an op.mask joining the clip, a duck wants a voice", () => {
    const session = bench(harbour(), "harbour.pier.0");
    const { writes, back: undone } = ran(session, "mask", "rect");
    assertEquals(writes[0].input.parametric, { generator: "op.mask", params: {} });
    assertEquals(writes[1].input.params, { shape: "rect" });
    assertEquals(writes[1].input.joins, ["pier.0"]);
    assertEquals(writes[1].input.symbols, ["op.mask"]);
    assertEquals(undone.map((write) => write.input.slugs), [["harbour.mask-0.0"], ["mask-0"]]);
    assertEquals(COMMANDS.mask.writes(session)[1].input.params, { shape: "ellipse" });
    assertThrows(() => COMMANDS.mask.writes(session, "star"), Refusal, 'no mask "star"');
    assertThrows(() => COMMANDS.duck.writes(session), Refusal, "no voice sounds over pier.0");
  });

  await t.step("a crossfade's length moves its span and the follower's at together", () => {
    const literals = harbour();
    const placed = literals["harbour.dusk.0"].trait.PLACED;
    literals["harbour.dusk.0"].trait.PLACED = {
      ...placed,
      from: { use: "dawn.0", edge: "end" },
      at: -12,
    };
    const session = bench(literals, "harbour.crossfade.0");
    assertEquals(session.selected.kind, "xf");
    const { writes, back: undone } = ran(session, "length", 1);
    assertEquals(writes, [
      { nature: "/move", input: { slug: "harbour.crossfade.0", span: { start: 0, duration: 24 } } },
      { nature: "/move", input: { slug: "harbour.dusk.0", at: -24 } },
    ]);
    assertEquals(undone, [
      { nature: "/move", input: { slug: "harbour.dusk.0", at: -12 } },
      { nature: "/move", input: { slug: "harbour.crossfade.0", span: { start: 0, duration: 12 } } },
    ]);
  });

  await t.step("a hold under a lens with no owner decides, then sequences", () => {
    const session = bench(harbour(), "harbour.pier.0", { cut: "harbour-cut" });
    const { writes, back: undone } = ran(session, "hold");
    assertEquals(writes.map((write) => write.nature), ["/decision", "/cut"]);
    assertEquals(writes[0].input.trait, { PLACED: { active: false } });
    assertEquals(writes[1].input.sections.at(-1).decisions, ["dawn-warmer", writes[0].input.slug]);
    assertEquals(undone.map((write) => write.nature), ["/cut", "/retract"]);
    assertEquals(undone[0].input.sections.at(-1).decisions, ["dawn-warmer"]);
  });

  await t.step("a split's back retracts the second half and puts the first back", () => {
    const session = bench(harbour(), "harbour.dawn.0");
    const { writes, back: undone } = ran(session, "split");
    assertEquals(writes, [{ nature: "/split", input: { slug: "harbour.dawn.0", at: 48 } }]);
    assertEquals(undone.map((write) => write.nature), ["/use", "/retract", "/move"]);
    assertEquals(undone[1].input.slugs, ["harbour.dawn.1"]);
    assertEquals(undone[2].input.span, { start: 0, duration: 96 });
  });

  await t.step("a delete's back places the use and the op that joins it again", () => {
    const session = bench(harbour(), "harbour.dawn.0");
    const { back: undone } = ran(session, "delete");
    const placed = undone.map((write) => `${write.nature} ${write.input.name}`);
    assertEquals(placed, ["/use dawn.0", "/use crossfade.0"]);
    assertEquals(undone[1].input.joins, ["dawn.0", "dusk.0"]);
    assertEquals(undone[1].input.symbols, ["op.crossfade"]);
  });

  await t.step("a node's drag is one shift: one /save of the nodes, put back whole", () => {
    const session = graphing(harbour());
    const { writes, back: undone } = ran(session, "shift", { node: "3", at: [300, 200] });
    assertEquals(writes.length, 1);
    assertEquals(writes[0].input.trait.GRAPHED.nodes["3"].at, [300, 200]);
    assertEquals(undone[0].input.trait.GRAPHED.nodes["3"].at, [320, 60]);
    const moved = { ...session.graphed, nodes: writes[0].input.trait.GRAPHED.nodes };
    assertEquals(graph.stamps(moved, {}), graph.stamps(session.graphed, {}));
    assertEquals(COMMANDS.shift.parse(["3", "300", "200"]), { node: "3", at: [300, 200] });
    const nowhere = { node: "9", at: [0, 0] };
    assertThrows(() => COMMANDS.shift.writes(session, nowhere), Refusal, 'no node "9"');
  });

  await t.step("a new node lands below the lowest card, or below the armed one", () => {
    const session = graphing(harbour());
    const laid = (held) =>
      COMMANDS.node.writes(held, "node.ours.trim")[0].input.trait.GRAPHED.nodes;
    const placed = laid(session);
    assertEquals(placed["trim.1"], {
      type: "node.ours.trim",
      at: [0, 120 + graph.PITCH.down],
      values: { start: 0 },
      inputs: {},
    });
    const wan = { values: {}, inputs: {}, outputs: { movie: "movie" } };
    const armed = {
      ...session,
      ported: { ...session.ported, "node.comfy.wan": wan },
      port: { node: "3", port: "movie", side: "out" },
    };
    const below = laid(armed);
    assertEquals(below["trim.1"].at, [320, 60 + graph.PITCH.down]);
    assertEquals(below["trim.1"].inputs, { movie: { node: "3", port: "movie" } });
    const second = { ...session, graphed: { ...session.graphed, nodes: placed } };
    assert(Object.hasOwn(laid(second), "trim.2"));
  });

  await t.step("prompt, seed and faculty act on the subject of the takes stage", () => {
    const session = { ...graphing(harbour()), subject: "dawn", stage: "takes", graphed: null };
    const prompt = COMMANDS.prompt.writes(session, "mara at dusk");
    const trait = { HALLUCINATED: { prompt: "mara at dusk" } };
    assertEquals(prompt[0].input, { target: "dawn", trait });
    const seeded = COMMANDS.seed.writes(session, 4172)[0].input.trait;
    assertEquals(seeded, { HALLUCINATED: { seed: 4172 } });
    const faculty = COMMANDS.faculty.writes(session, "x/y")[0].input.trait;
    assertEquals(faculty, { HALLUCINATED: { faculty: "x/y" } });
  });

  await t.step("make carries aspect, seed and reference into the recipe", () => {
    const session = bench(harbour(), null);
    const argument = {
      prompt: "gull",
      faculty: "x/y",
      aspect: "9:16",
      seconds: 4,
      seed: 7,
      reference: "mara",
    };
    const [made, used] = COMMANDS.make.writes(session, argument);
    assertEquals(made.input.hallucinated, {
      faculty: "x/y",
      prompt: "gull",
      references: [{ asset: "mara", role: "subject" }],
      settings: { aspect: "9:16", seconds: 4 },
      seed: 7,
    });
    assertEquals(used.input.span, { start: 0, duration: 96 });
  });

  await t.step("the tools' commands are entries of the one table", () => {
    const names = ["fill", "stroke", "shadow", "align", "adjust", "blend", "codec", "record"];
    for (const name of names) {
      assert(Object.hasOwn(COMMANDS, name), name);
    }
    const session = { ...bench(harbour(), "harbour.dawn.0"), tool: "look" };
    assertThrows(() => COMMANDS.key.writes(session), Refusal, "pick a filter first");
    const keyed = COMMANDS.key.writes({ ...session, tool: "volume" })[0].input.trait.PLACED.keys;
    assertEquals(keyed.volume, [{ at: 48 - session.selected.at, value: 1 }]);
  });

  await t.step("a typed /speed 2 parses to the command and its argument", () => {
    const { name, words } = parse("/speed 2");
    assertEquals(name, "speed");
    assertEquals(COMMANDS[name].parse(words), 2);
    assertEquals(COMMANDS.speed.echo(2), "2.00×");
    const look = COMMANDS.look.parse(parse("/look warm 60%").words);
    assertEquals(look, { filter: "warm", amount: 60 });
    const moved = COMMANDS.move.parse(parse("/move dawn.0 end +0").words);
    assertEquals(moved, { from: { use: "dawn.0", edge: "end" }, at: 0 });
    assertThrows(() => COMMANDS.speed.parse(["fast"]), Refusal, '"fast" is no number');
  });

  await t.step("every rail's names are commands that exist, and every tag is a rail", () => {
    for (const [tag, names] of Object.entries(RAILS)) {
      for (const name of names) assert(Object.hasOwn(COMMANDS, name), `${tag} names ${name}`);
    }
    const world = fold.fold({ ...harbour(), words: title, [spoken.slug]: spoken }, {});
    const tags = laid(world, "harbour", {}, {}).map((clip) => [clip.name, clip.kind]);
    assertEquals(Object.fromEntries(tags), {
      "crossfade.0": "xf",
      "dawn.0": "made",
      "dusk.0": "graph",
      "pier.0": "clip",
      "words.0": "text",
    });
    assertEquals(kind(null, world), "none");
  });

  await t.step("a refusing command writes nothing", () => {
    const session = bench(harbour(), null);
    assertThrows(() => COMMANDS.speed.writes(session, 2), Refusal, "nothing is selected");
    const chosen = bench(harbour(), "harbour.dawn.0");
    assertThrows(() => COMMANDS.style.writes(chosen, "gothic"), Refusal, "no style");
    const sentence = "a frozen frame needs a use that holds one frame; nothing here places one yet";
    assertEquals(COMMANDS.freeze.refuses, sentence);
    assert(!COMMANDS.freeze.writes);
  });

  await t.step("the idle echo names the selection, the node or the home's first root", () => {
    const chosen = bench(harbour(), "harbour.dawn.0");
    assertEquals(named(chosen), chosen.selected.name);
    assertEquals(named(bench(harbour(), null)), null);
    assertEquals(named({ ...graphing(harbour()), node: "3" }), "3");
    const world = fold.fold(harbour(), {});
    const tree = [{ asset: "dawn", depth: 0 }, { asset: "dusk", depth: 0 }];
    const home = { stage: "home", world, tree, selection: null, selected: null };
    assertEquals(named(home), world.dawn.trait.LABELED.name);
    assertEquals(named({ ...home, selection: "dusk" }), world.dusk.trait.LABELED.name);
    assertEquals(named({ ...home, tree: [] }), null);
  });

  await t.step("a zoom is a command of the session's scale, refused with no number", () => {
    const scaled = [];
    const session = { scale: (zoom) => scaled.push(zoom) };
    COMMANDS.zoom.does(session, COMMANDS.zoom.parse(["200"]));
    assertEquals(scaled, [2]);
    assertEquals(COMMANDS.zoom.echo(2), "200%");
    assertThrows(() => COMMANDS.zoom.does(session, undefined), Refusal, "percent");
  });

  await t.step("source is not mutated", () => {
    const session = bench(harbour(), "harbour.dawn.0");
    const before = JSON.stringify(session.literals);
    apply(session.world, ran(session, "speed", 2).writes);
    ran(session, "split");
    ran(session, "mask", "rect");
    const graphed = graphing(harbour());
    const nodes = JSON.stringify(graphed.graphed);
    ran(graphed, "shift", { node: "3", at: [1, 1] });
    assertEquals(JSON.stringify(graphed.graphed), nodes);
    assertEquals(JSON.stringify(session.literals), before);
    assertEquals(JSON.stringify(harbour()), source);
  });
});

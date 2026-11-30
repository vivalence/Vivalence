import { assert, assertEquals, assertNotEquals } from "@std/assert";
import * as graph from "../../../../../../domain/vega/graph.js";
import * as board from "./board.js";
import base from "../../../../../../topologies/node/dataset/symbols/ported.js";
import comfy from "../../../../../../topologies/node/dataset/symbols/comfy.js";
import ours from "../../../../../../topologies/node/dataset/symbols/ours.js";

const symbols = [...base, ...comfy, ...ours];
const ported = Object.fromEntries(symbols.map((symbol) => [symbol.slug, symbol.trait.PORTED]));
const kinds = { plate: "movie" };

const dusk = (at) => ({
  nodes: {
    plate: { type: "node.asset", at: at.plate, values: { asset: "reel-plate" }, inputs: {} },
    trim: {
      type: "node.ours.trim",
      at: at.trim,
      values: { start: 0, length: 9 },
      inputs: { movie: { node: "plate", port: "take" } },
    },
    look: {
      type: "node.ours.look",
      at: at.look,
      values: { filter: "cold", amount: 0.4 },
      inputs: { movie: { node: "trim", port: "movie" } },
    },
  },
  output: { node: "look", port: "movie" },
});

const row = { plate: [0, 0], trim: [127, 0], look: [254, 0] };
const column = { plate: [0, 0], trim: [0, 130], look: [0, 260] };

const drawn = (graphed, layout) => {
  const cards = board.cards(graphed, ported, layout);
  return { cards, wired: board.wires(graphed, board.ports(cards, kinds)) };
};

Deno.test("board", async (t) => {
  await t.step("a row of cards joined bottom to top is tangled, a column is not", () => {
    for (const layout of ["phone", "desk"]) {
      const tangled = drawn(dusk(row), layout);
      assert(board.tangled(tangled.cards, tangled.wired), `${layout} row`);
      const straight = drawn(dusk(column), layout);
      assertEquals(board.tangled(straight.cards, straight.wired), false, `${layout} column`);
    }
  });

  await t.step("two cards on one place overlap", () => {
    const stacked = { ...dusk(column), nodes: { ...dusk(column).nodes } };
    stacked.nodes.trim = { ...stacked.nodes.trim, at: [0, 0] };
    const { cards } = drawn(stacked, "phone");
    assert(board.overlaps(cards));
  });

  await t.step("placed draws graph.arranged's places and leaves its source alone", () => {
    const written = dusk(row);
    const before = structuredClone(written);
    const shown = board.placed(written, graph.arranged(written).at);
    assertEquals(
      Object.fromEntries(Object.entries(shown.nodes).map(([id, node]) => [id, node.at])),
      { plate: [0, 0], trim: [0, 130], look: [0, 260] },
    );
    assertEquals(written, before);
    const { cards, wired } = drawn(shown, "desk");
    assertEquals(board.tangled(cards, wired), false);
  });

  await t.step("a value with no maximum still has a dial, whose reach holds while it moves", () => {
    const symbol = ported["node.ours.trim"];
    const kept = dusk(row).nodes.trim;
    const moved = { ...kept, values: { ...kept.values, length: 30 } };
    const resting = board.dials(symbol, kept, kept).find((dial) => dial.name === "length");
    const dragged = board.dials(symbol, moved, kept).find((dial) => dial.name === "length");
    assertEquals([resting.min, resting.max, resting.step], [0.04, 18, 0.01]);
    assertEquals([dragged.min, dragged.max, dragged.value], [0.04, 18, 30]);
    const look = dusk(row).nodes.look;
    const bounded = board.dials(ported["node.ours.look"], look, look);
    assertEquals(bounded.map((dial) => [dial.name, dial.min, dial.max]), [["amount", 0, 1]]);
  });

  await t.step("the seed is not a dial", () => {
    const values = { steps: 30, cfg: 6, seconds: 9, seed: 7 };
    const wan = { type: "node.comfy.wan-latent", values };
    const names = board.dials(ported[wan.type], wan, wan).map((dial) => dial.name);
    assertEquals(names, ["steps", "cfg", "seconds"]);
  });

  await t.step("a mark is the worker's, an asset node's is its asset's, running wins", () => {
    const graphed = dusk(column);
    const cards = board.cards(graphed, ported, "phone");
    const seen = {
      working: null,
      marks: { "reel-plate": "kept" },
      reported: board.reported([
        { id: "plate", stamp: "a", mark: "kept" },
        { id: "trim", stamp: "b", mark: "stale" },
        { id: "look", stamp: "c" },
      ]),
    };
    const marks = Object.fromEntries(cards.map((card) => [card.id, board.marked(card, seen)]));
    assertEquals(marks, { plate: "kept", trim: "stale", look: null });
    const working = Object.fromEntries(
      cards.map((card) => [card.id, board.marked(card, { ...seen, working: "look" })]),
    );
    assertEquals(working.look, "running");
    assertNotEquals(working.trim, "running");
  });

  await t.step("a bypassed node and a text node carry no mark", () => {
    const text = { id: "words", node: { type: "node.text", values: { text: "" }, inputs: {} } };
    const bypassed = { id: "trim", node: { type: "node.ours.trim", bypass: true } };
    const seen = { working: null, marks: {}, reported: { trim: "kept", words: "kept" } };
    assertEquals([board.marked(text, seen), board.marked(bypassed, seen)], [null, null]);
  });

  await t.step("reported keeps only the entities that carry a mark", () => {
    const answer = [{ id: "a", mark: "never" }, { id: "b" }, { id: "c", mark: "kept" }];
    assertEquals(board.reported(answer), { a: "never", c: "kept" });
  });
  await t.step("under a movie the nodes that take nothing else come first, order kept", () => {
    const alone = (entry) => board.others(entry, "movie");
    const entries = board.palette(ported).filter((entry) => entry.ins.includes("movie"));
    const listed = entries.toSorted((one, two) => alone(one) - alone(two));
    const counts = listed.map(alone);
    assertEquals(counts, counts.toSorted((one, two) => one - two));
    assertEquals(counts[0], 0);
    assert(counts.at(-1) > 0);
    const slugs = (list) => list.filter((entry) => alone(entry) === 0).map((entry) => entry.slug);
    assertEquals(slugs(listed), slugs(entries));
  });

  await t.step("a line names each kind once, a repeated kind is followed by an ellipsis", () => {
    assertEquals(board.phrase(["movie", "speech"]), "movie, speech");
    assertEquals(board.phrase(["movie", "movie"]), "movie …");
    assertEquals(board.phrase(["movie"]), "movie");
  });

  await t.step("the length a graph's inputs say is its last length or seconds", () => {
    assertEquals(board.seconds(dusk(row), ported), 9);
    const bare = dusk(row);
    delete bare.nodes.trim.values.length;
    assertEquals(board.seconds(bare, ported), 3);
    const plate = dusk(row).nodes.plate;
    const asset = { nodes: { plate }, output: { node: "plate", port: "take" } };
    assertEquals(board.seconds(asset, ported), 0);
  });
});

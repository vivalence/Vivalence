import * as graph from "../../../../../../domain/vega/graph.js";

export const BOX = {
  phone: { width: 112, head: 44, value: 0, pad: 0, across: 1 },
  desk: { width: 168, head: 40, value: 20, pad: 6, across: 200 / 127 },
};

export const FAMILIES = [
  [(slug) => slug.startsWith("node.ours."), "ours"],
  [(slug) => slug.startsWith("node.comfy."), "comfy"],
  [() => true, "asset"],
];

export const MARKED = [
  [(card, seen) => seen.working === card.id, () => "running"],
  [(card) => card.node.bypass === true, () => null],
  [(card) => card.node.type === "node.text", () => null],
  [
    (card) => card.node.type === "node.asset",
    (card, seen) =>
      Object.hasOwn(seen.marks, card.node.values.asset)
        ? seen.marks[card.node.values.asset]
        : "never",
  ],
  [(card, seen) => Object.hasOwn(seen.reported, card.id), (card, seen) => seen.reported[card.id]],
  [() => true, () => null],
];

export const reported = (answer) =>
  Object.fromEntries(
    answer.filter((entry) => typeof entry.mark === "string").map((entry) => [entry.id, entry.mark]),
  );

export const marked = (card, seen) => MARKED.find(([test]) => test(card, seen))[1](card, seen);

export const family = (slug) => FAMILIES.find(([test]) => test(slug))[1];

export const digits = (schema) =>
  schema.type === "integer" ? 0 : (String(schema.multipleOf ?? 0.01).split(".")[1] ?? "").length;

export const numbers = (symbol, node) =>
  Object.entries(symbol.values)
    .filter(([, schema]) => ["integer", "number"].includes(schema.type))
    .map(([name, schema]) => ({
      name,
      schema,
      value: Object.hasOwn(node.values, name) ? node.values[name] : schema.default,
    }));

export const cards = (graphed, ported, layout) => {
  const box = BOX[layout];
  const listed = graph.ids(graphed).map((id) => {
    const symbol = graph.symbolOf(graphed, ported, id);
    const values = numbers(symbol, graphed.nodes[id]);
    const printed = layout === "desk" ? values : [];
    return {
      id,
      node: graphed.nodes[id],
      symbol,
      values,
      at: graphed.nodes[id].at,
      width: box.width,
      height: box.head + printed.length * box.value + (printed.length ? box.pad : 0),
    };
  });
  const levels = [...new Set(listed.map((card) => card.at[1]))].sort((one, two) => one - two);
  const grown = levels.map((level) =>
    Math.max(...listed.filter((card) => card.at[1] === level).map((card) => card.height)) -
    BOX.phone.head
  );
  return listed.map((card) => ({
    ...card,
    x: card.at[0] * box.across,
    y: card.at[1] +
      grown.slice(0, levels.indexOf(card.at[1])).reduce((sum, height) => sum + height, 0),
  }));
};

export const ports = (cards, kinds) =>
  cards.flatMap((card) =>
    [["in", card.symbol.inputs], ["out", card.symbol.outputs]].flatMap(([side, declared]) =>
      Object.keys(declared).map((port, index, all) => ({
        node: card.id,
        port,
        side,
        kind: side === "out" && card.node.type === "node.asset" &&
            Object.hasOwn(kinds, card.node.values.asset)
          ? kinds[card.node.values.asset]
          : declared[port],
        x: card.x + (index + 1) * card.width / (all.length + 1),
        y: side === "in" ? card.y : card.y + card.height,
      }))
    )
  );

export const curve = (from, to) => {
  const bend = Math.max(Math.min(Math.abs(to.y - from.y) / 2, 44), 22);
  return `M${from.x} ${from.y}C${from.x} ${from.y + bend} ${to.x} ${to.y - bend} ${to.x} ${to.y}`;
};

export const wires = (graphed, ports) =>
  graph.wires(graphed).map((wire) => {
    const start = ports.find((one) =>
      one.side === "out" && one.node === wire.from.node && one.port === wire.from.port
    );
    const end = ports.find((one) =>
      one.side === "in" && one.node === wire.to.node && one.port === wire.to.port
    );
    return { ...wire, start, end, d: curve(start, end) };
  });

export const overlaps = (cards) =>
  cards.some((card, index) =>
    cards.slice(index + 1).some((other) =>
      card.x < other.x + other.width && other.x < card.x + card.width &&
      card.y < other.y + other.height && other.y < card.y + card.height
    )
  );

export const tangled = (cards, wired) =>
  overlaps(cards) || wired.some((wire) => wire.end.y <= wire.start.y);

export const placed = (graphed, at) => ({
  ...graphed,
  nodes: Object.fromEntries(
    Object.entries(graphed.nodes).map(([id, node]) => [id, { ...node, at: at[id] }]),
  ),
});

export const dials = (symbol, node, kept) => {
  const held = Object.fromEntries(numbers(symbol, kept).map((one) => [one.name, one.value]));
  return numbers(symbol, node)
    .filter((one) => one.name !== "seed" && one.value !== undefined)
    .map((one) => ({
      ...one,
      min: Object.hasOwn(one.schema, "minimum") ? one.schema.minimum : 0,
      max: Object.hasOwn(one.schema, "maximum")
        ? one.schema.maximum
        : Math.max(10, 2 * held[one.name]),
      step: one.schema.multipleOf ?? (one.schema.type === "integer" ? 1 : 0.01),
    }));
};

export const bounds = (cards) => ({
  width: Math.max(0, ...cards.map((card) => card.x + card.width)),
  height: Math.max(0, ...cards.map((card) => card.y + card.height)),
});

export const phrase = (listed) =>
  [...new Set(listed)]
    .map((kind) => (listed.filter((one) => one === kind).length > 1 ? `${kind} …` : kind))
    .join(", ");

export const others = (entry, given) => new Set(entry.ins.filter((kind) => kind !== given)).size;

export const palette = (ported) =>
  Object.entries(ported)
    .filter(([, symbol]) => Object.keys(symbol.outputs).length > 0)
    .map(([slug, symbol]) => ({
      slug,
      name: slug.split(".").pop().replaceAll("-", " "),
      family: family(slug),
      ins: Object.values(symbol.inputs),
      outs: Object.values(symbol.outputs),
    }));

export const LENGTHS = ["length", "seconds"];

export const seconds = (graphed, ported) => {
  const counted = graph
    .order(graphed)
    .flatMap((id) =>
      numbers(graph.symbolOf(graphed, ported, id), graphed.nodes[id]).filter((one) =>
        LENGTHS.includes(one.name)
      )
    );
  return counted.length === 0 ? 0 : counted.at(-1).value;
};

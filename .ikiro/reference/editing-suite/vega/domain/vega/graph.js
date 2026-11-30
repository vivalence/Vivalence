import { digest } from "./fold.js";
import { Refusal } from "./refusal.js";

export const CARD = { width: 112, height: 44 };

export const PITCH = { across: 127, down: 130 };

export const ENGINES = [
  [(symbol) => Object.hasOwn(symbol, "ours"), "ours"],
  [(symbol) => Object.hasOwn(symbol, "comfy") && Object.hasOwn(symbol.comfy, "loads"), "loader"],
  [(symbol) => Object.hasOwn(symbol, "comfy"), "comfy"],
  [() => true, "inline"],
];

export const engine = (symbol) => ENGINES.find(([test]) => test(symbol))[1];

export const ids = (graphed) => Object.keys(graphed.nodes);

export const symbolOf = (graphed, ported, id) => {
  if (!Object.hasOwn(graphed.nodes, id)) throw new Refusal(`the graph holds no node ${id}`);
  const type = graphed.nodes[id].type;
  if (!Object.hasOwn(ported, type)) {
    throw new Refusal(`node ${id} is a ${type}, which no symbol names`);
  }
  return ported[type];
};

export const wires = (graphed) =>
  ids(graphed).flatMap((id) =>
    Object.keys(graphed.nodes[id].inputs).map((port) => {
      const link = graphed.nodes[id].inputs[port];
      if (!Object.hasOwn(graphed.nodes, link.node)) {
        throw new Refusal(
          `node ${id} reads ${port} from node ${link.node}, which the graph does not hold`,
        );
      }
      return { from: link, to: { node: id, port } };
    }),
  );

export const cycle = (graphed) => {
  const into = Object.groupBy(wires(graphed), (wire) => wire.to.node);
  const state = new Map();
  const visit = (id, path) => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "open") return [...path.slice(path.indexOf(id)), id].reverse();
    state.set(id, "open");
    for (const wire of into[id] ?? []) {
      const found = visit(wire.from.node, [...path, id]);
      if (found) return found;
    }
    state.set(id, "done");
    return null;
  };
  for (const id of ids(graphed)) {
    const found = visit(id, []);
    if (found) return found;
  }
  return null;
};

export const acyclic = (graphed) => {
  const found = cycle(graphed);
  if (found) throw new Refusal(`the graph has a cycle: ${found.join(" → ")}`);
  return graphed;
};

export const sources = (graphed, id) =>
  Object.values(graphed.nodes[id].inputs).flatMap((link) => arrive(graphed, link.node));

export const arrive = (graphed, id) => (graphed.nodes[id].bypass ? sources(graphed, id) : [id]);

export const walk = (graphed) => {
  acyclic(graphed);
  const seen = new Set();
  const list = [];
  const visit = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const source of sources(graphed, id)) visit(source);
    list.push(id);
  };
  for (const id of ids(graphed)) visit(id);
  return list;
};

export const order = (graphed) => walk(graphed).filter((id) => !graphed.nodes[id].bypass);

export const stamps = async (graphed, feeds) => {
  const held = {};
  for (const id of walk(graphed)) {
    const node = graphed.nodes[id];
    held[id] = await digest({
      type: node.type,
      values: node.values,
      bypass: Boolean(node.bypass),
      asset: node.type === "node.asset" ? (feeds[node.values.asset] ?? null) : null,
      inputs: Object.fromEntries(
        Object.entries(node.inputs).map(([port, link]) => [
          port,
          arrive(graphed, link.node).map((source) => held[source]),
        ]),
      ),
    });
  }
  return held;
};

export const marks = async (graphed, feeds, landed) => {
  const held = await stamps(graphed, feeds);
  return Object.fromEntries(
    order(graphed).map((id) => [
      id,
      landed[id] === held[id] ? "kept" : Object.hasOwn(landed, id) ? "stale" : "never",
    ]),
  );
};

export const staled = (graphed, node) => {
  if (!Object.hasOwn(graphed.nodes, node)) throw new Refusal(`the graph holds no node ${node}`);
  const out = Object.groupBy(wires(graphed), (wire) => wire.from.node);
  const held = new Set([node]);
  const queue = [node];
  for (const id of queue) {
    for (const wire of out[id] ?? []) {
      if (held.has(wire.to.node)) continue;
      held.add(wire.to.node);
      queue.push(wire.to.node);
    }
  }
  return ids(graphed).filter((id) => held.has(id));
};

export const kindOf = (graphed, ported, kinds, side, link) => {
  const node = graphed.nodes[link.node];
  const ports = symbolOf(graphed, ported, link.node)[side === "out" ? "outputs" : "inputs"];
  if (!Object.hasOwn(ports, link.port)) {
    throw new Refusal(`${link.node} has no ${side === "out" ? "output" : "input"} ${link.port}`);
  }
  if (node.type === "node.asset") {
    if (!Object.hasOwn(kinds, node.values.asset)) {
      throw new Refusal(`no kind is known for the asset ${node.values.asset}`);
    }
    return kinds[node.values.asset];
  }
  return ports[link.port];
};

export const legal = (graphed, ported, kinds, link) => {
  const { from, to } = link;
  let given;
  let taken;
  try {
    given = kindOf(graphed, ported, kinds, "out", from);
    taken = kindOf(graphed, ported, kinds, "in", to);
  } catch (error) {
    return error.message;
  }
  if (given !== taken) {
    return `${from.node}.${from.port} gives ${given} and ${to.node}.${to.port} takes ${taken}`;
  }
  if (from.node === to.node) return `${from.node} cannot feed itself`;
  const node = graphed.nodes[to.node];
  const kept = Object.fromEntries(Object.entries(node.inputs).filter(([port]) => port !== to.port));
  const without = { ...graphed, nodes: { ...graphed.nodes, [to.node]: { ...node, inputs: kept } } };
  if (staled(without, to.node).includes(from.node)) {
    return `${from.node} is downstream of ${to.node}: the link would close a cycle`;
  }
  return null;
};

export const arranged = (graphed) => {
  acyclic(graphed);
  const into = Object.groupBy(wires(graphed), (wire) => wire.to.node);
  const depth = {};
  const measure = (id) =>
    (depth[id] ??= Math.max(-1, ...(into[id] ?? []).map((wire) => measure(wire.from.node))) + 1);
  const levels = Object.values(Object.groupBy(ids(graphed), measure));
  const widest = Math.max(0, ...levels.map((layer) => layer.length));
  const at = {};
  levels.forEach((layer, level) => {
    const average = (id) => {
      const feeders = (into[id] ?? []).map((wire) => at[wire.from.node][0]);
      return feeders.length ? feeders.reduce((sum, x) => sum + x, 0) / feeders.length : 0;
    };
    [...layer]
      .sort(
        (left, right) =>
          average(left) - average(right) || layer.indexOf(left) - layer.indexOf(right),
      )
      .forEach((id, index) => {
        at[id] = [(index + (widest - layer.length) / 2) * PITCH.across, level * PITCH.down];
      });
  });
  const places = Object.values(at);
  return {
    at,
    box: {
      width: Math.max(0, ...places.map(([x]) => x + CARD.width)),
      height: Math.max(0, ...places.map(([, y]) => y + CARD.height)),
    },
  };
};

export const routed = (graphed, ported, link) => {
  const node = graphed.nodes[link.node];
  if (!node.bypass) return link;
  const symbol = symbolOf(graphed, ported, link.node);
  const kind = symbol.outputs[link.port];
  const port = Object.keys(symbol.inputs).find(
    (name) => symbol.inputs[name] === kind && Object.hasOwn(node.inputs, name),
  );
  return port === undefined ? null : routed(graphed, ported, node.inputs[port]);
};

export const classes = (ported) => {
  const named = Object.entries(ported)
    .filter(([, symbol]) => Object.hasOwn(symbol, "comfy"))
    .flatMap(([slug, symbol]) =>
      (Object.hasOwn(symbol.comfy, "loads")
        ? Object.values(symbol.comfy.loads).map((loader) => loader.class)
        : [symbol.comfy.class]
      ).map((name) => [name, slug]),
    );
  const twice = named.find(
    ([name], position) => named.findIndex(([other]) => other === name) !== position,
  );
  if (twice) throw new Refusal(`class ${twice[0]} is carried by two symbols`);
  return new Map(named);
};

export const sink = (graphed, ported) => {
  const listed = order(graphed);
  const read = new Set(listed.flatMap((id) => sources(graphed, id)));
  const last = listed.findLast(
    (id) =>
      !read.has(id) &&
      engine(symbolOf(graphed, ported, id)) !== "inline" &&
      Object.keys(symbolOf(graphed, ported, id).outputs).length > 0,
  );
  if (last === undefined) throw new Refusal("the graph holds no node whose output nothing reads");
  return { node: last, port: Object.keys(symbolOf(graphed, ported, last).outputs)[0] };
};

export const arrivals = (graphed, ported, id) =>
  Object.entries(graphed.nodes[id].inputs).flatMap(([port, link]) => {
    const from = routed(graphed, ported, link);
    return from ? [{ from, to: { node: id, port } }] : [];
  });

export const loader = (graphed, ported, takes, kinds, id) => {
  const asset = graphed.nodes[id].values.asset;
  if (!Object.hasOwn(takes, asset)) throw new Refusal(`the asset ${asset} has no take to load`);
  if (!Object.hasOwn(kinds, asset)) throw new Refusal(`no kind is known for the asset ${asset}`);
  const loads = symbolOf(graphed, ported, id).comfy.loads;
  if (!Object.hasOwn(loads, kinds[asset])) {
    throw new Refusal(`no loader reads a ${kinds[asset]} asset`);
  }
  return {
    class_type: loads[kinds[asset]].class,
    inputs: { [loads[kinds[asset]].input]: takes[asset] },
    _meta: { title: id },
  };
};

export const prompted = (graphed, ported, takes, kinds, nodes) => {
  const prompt = {};
  for (const id of nodes) {
    const inputs = { ...graphed.nodes[id].values };
    const texts = {};
    for (const wire of arrivals(graphed, ported, id)) {
      const source = symbolOf(graphed, ported, wire.from.node);
      const position = Object.keys(source.outputs).indexOf(wire.from.port);
      if (engine(source) === "inline") {
        inputs[wire.to.port] = graphed.nodes[wire.from.node].values.text;
        texts[wire.to.port] = wire.from.node;
      } else if (engine(source) === "loader") {
        prompt[wire.from.node] = loader(graphed, ported, takes, kinds, wire.from.node);
        inputs[wire.to.port] = [wire.from.node, position];
      } else if (nodes.includes(wire.from.node)) {
        inputs[wire.to.port] = [wire.from.node, position];
      }
    }
    prompt[id] = {
      class_type: symbolOf(graphed, ported, id).comfy.class,
      inputs,
      _meta: { title: id, ...(Object.keys(texts).length ? { texts } : {}) },
    };
  }
  return prompt;
};

export const lower = (graphed, takes, ported, kinds) => {
  const engineOf = (id) => engine(symbolOf(graphed, ported, id));
  const running = order(graphed).filter((id) => ["ours", "comfy"].includes(engineOf(id)));
  const level = {};
  for (const id of running) {
    level[id] = Math.max(
      0,
      ...arrivals(graphed, ported, id)
        .filter((wire) => running.includes(wire.from.node))
        .map((wire) => level[wire.from.node] + (engineOf(wire.from.node) === engineOf(id) ? 0 : 1)),
    );
  }
  const groups = Object.entries(Object.groupBy(running, (id) => `${level[id]}:${engineOf(id)}`));
  groups.sort(
    ([left, [first]], [right, [second]]) =>
      parseInt(left) - parseInt(right) || running.indexOf(first) - running.indexOf(second),
  );
  const runs = groups.map(([key, nodes]) => ({
    engine: key.split(":")[1],
    nodes,
    prompt: key.endsWith(":comfy") ? prompted(graphed, ported, takes, kinds, nodes) : null,
    needs: nodes
      .flatMap((id) => arrivals(graphed, ported, id))
      .filter((wire) => !nodes.includes(wire.from.node))
      .filter(
        (wire) =>
          key.endsWith(":ours") ||
          !["inline", "loader"].includes(engineOf(wire.from.node)),
      ),
    outputs: [],
  }));
  const wanted = [
    ...runs.flatMap((run) => run.needs.map((wire) => wire.from)),
    ...[routed(graphed, ported, graphed.output)].filter(Boolean),
  ];
  return runs.map((run) => ({
    ...run,
    outputs: wanted
      .filter((link) => run.nodes.includes(link.node))
      .filter(
        (link, position, all) =>
          all.findIndex((one) => one.node === link.node && one.port === link.port) === position,
      ),
  }));
};

export const lifted = (prompt, ported, takes, id) => {
  const entry = prompt[id];
  const slug = classes(ported).get(entry.class_type);
  const symbol = ported[slug];
  const node = { type: slug, at: [0, 0], values: {}, inputs: {} };
  const minted = {};
  if (engine(symbol) === "loader") {
    const loader = Object.values(symbol.comfy.loads).find((one) => one.class === entry.class_type);
    const file = entry.inputs[loader.input];
    const asset = Object.keys(takes).find((name) => takes[name] === file);
    if (asset === undefined) throw new Refusal(`the loader ${id} reads ${file}, which no take names`);
    node.values.asset = asset;
    return { node, minted };
  }
  const named = entry._meta?.texts ?? {};
  for (const [name, value] of Object.entries(entry.inputs)) {
    if (Array.isArray(value)) {
      const [source, position] = value;
      if (!Object.hasOwn(prompt, source)) {
        throw new Refusal(`the prompt links to node ${source}, which it does not hold`);
      }
      const outputs = Object.keys(ported[classes(ported).get(prompt[source].class_type)].outputs);
      if (!Object.hasOwn(symbol.inputs, name)) {
        throw new Refusal(`class ${entry.class_type} has no input ${name}`);
      }
      if (position >= outputs.length) throw new Refusal(`node ${source} has no output ${position}`);
      node.inputs[name] = { node: source, port: outputs[position] };
    } else if (symbol.inputs[name] === "text") {
      const text = Object.hasOwn(named, name) ? named[name] : `${id}.${name}`;
      minted[text] = { type: "node.text", at: [0, 0], values: { text: value }, inputs: {} };
      node.inputs[name] = { node: text, port: "text" };
    } else if (Object.hasOwn(symbol.values, name)) {
      node.values[name] = value;
    } else {
      throw new Refusal(`class ${entry.class_type} has no input ${name}`);
    }
  }
  return { node, minted };
};

export const lift = (prompt, ported, takes, output) => {
  const index = classes(ported);
  for (const entry of Object.values(prompt)) {
    if (!index.has(entry.class_type)) {
      throw new Refusal(`the prompt names class ${entry.class_type}, which no symbol carries`);
    }
  }
  const nodes = {};
  for (const id of Object.keys(prompt)) {
    const { node, minted } = lifted(prompt, ported, takes, id);
    Object.assign(nodes, minted, { [id]: node });
  }
  const { at } = arranged({ nodes });
  return {
    nodes: Object.fromEntries(
      Object.entries(nodes).map(([id, node]) => [id, { ...node, at: at[id] }]),
    ),
    output: output === undefined ? sink({ nodes }, ported) : output,
  };
};

export const widgeted = (symbol, stored) => {
  const { widgets, controls } = symbol.comfy;
  const position = (index) =>
    index + widgets.slice(0, index).filter((one) => controls.includes(one)).length;
  return Object.fromEntries(
    widgets
      .map((name, index) => [name, stored[position(index)]])
      .filter(([name, value]) => name !== null && value !== undefined),
  );
};

export const adopted = (workflow, ported) => {
  const index = classes(ported);
  const written = Object.fromEntries(workflow.nodes.map((node) => [String(node.id), node]));
  const slugOf = (id) => {
    const name = written[id].type;
    if (!index.has(name)) {
      throw new Refusal(`the workflow names class ${name}, which no symbol carries`);
    }
    return index.get(name);
  };
  for (const id of Object.keys(written)) slugOf(id);
  const into = Object.groupBy(workflow.links, ([, , , target]) => String(target));
  const nodes = Object.fromEntries(
    Object.entries(written).map(([id, node]) => {
      const symbol = ported[slugOf(id)];
      const mode = node.mode ?? 0;
      const stored = node.widgets_values ?? [];
      if (![0, 4].includes(mode)) {
        throw new Refusal(`node ${id} (${node.type}) is muted, mode ${mode}: only 0 and 4 are read`);
      }
      if (!Array.isArray(stored)) {
        throw new Refusal(
          `node ${id} (${node.type}) keeps its widget values by name, not by position`,
        );
      }
      const inputs = Object.fromEntries(
        (into[id] ?? []).map(([, origin, slot, , position]) => {
          const name = node.inputs[position].name;
          const outputs = Object.keys(ported[slugOf(String(origin))].outputs);
          if (!Object.hasOwn(symbol.inputs, name)) {
            throw new Refusal(`class ${node.type} has no input ${name}`);
          }
          if (slot >= outputs.length) throw new Refusal(`node ${origin} has no output ${slot}`);
          return [name, { node: String(origin), port: outputs[slot] }];
        }),
      );
      return [
        id,
        {
          type: slugOf(id),
          at: [node.pos[0], node.pos[1]],
          values: widgeted(symbol, stored),
          inputs,
          ...(mode === 4 ? { bypass: true } : {}),
        },
      ];
    }),
  );
  return { nodes, output: sink({ nodes }, ported) };
};

export const generator = (literal) =>
  literal.traits.includes("PARAMETRIC") ? literal.trait.PARAMETRIC.generator : null;

export const KINDS = [
  [(clip, world) => clip.joins !== null && generator(world[clip.ref]) === "op.crossfade", "xf"],
  [(clip) => clip.joins !== null, "op"],
  [(clip, world) => generator(world[clip.ref]) === "title", "text"],
  [(clip) => clip.lane === "A", "audio"],
  [(clip, world) => world[clip.ref].symbols.includes("kind.sticker"), "sticker"],
  [(clip, world) => world[clip.ref].traits.includes("GRAPHED"), "graph"],
  [(clip, world) => world[clip.ref].traits.includes("HALLUCINATED"), "made"],
  [() => true, "clip"],
];

export const kind = (clip, world) => (clip ? KINDS.find(([test]) => test(clip, world))[1] : "none");

export const RAILS = {
  xf: ["kind", "length", "curve", "delete"],
  op: ["amount", "mask", "animate", "copy", "delete"],
  text: ["edit", "font", "style", "size", "animate", "speak", "copy", "delete"],
  audio: ["split", "volume", "fade", "speed", "beats", "clean", "duck", "copy", "delete"],
  sticker: ["replace", "size", "opacity", "animate", "track", "copy", "delete"],
  graph: [
    "graph", "prompt", "seed", "split", "speed", "hold",
    "volume", "crop", "look", "copy", "delete", "takes",
  ],
  made: [
    "prompt", "seed", "takes", "split", "speed", "hold",
    "volume", "crop", "look", "copy", "delete",
  ],
  clip: [
    "split", "speed", "hold", "volume", "crop", "look", "animate",
    "mask", "key", "reverse", "freeze", "replace", "copy", "delete",
  ],
  none: ["media", "make", "text", "sound", "sticker", "frame", "voice", "effect", "caption"],
  home: ["open", "versions", "render", "rename", "copy", "delete"],
  film: ["open", "split", "speed", "hold", "volume", "look", "marker", "copy", "delete"],
  canvas: ["node", "takes", "arrange", "fit", "import"],
  asset: ["seed", "open", "replace", "bypass", "copy", "delete"],
  words: ["edit", "bypass", "copy", "delete"],
  node: ["seed", "output", "bypass", "copy", "delete"],
  inspected: ["unlink", "node"],
  armed: ["node"],
};

export const GRAPHS = [
  [(session) => session.port !== null && session.port.side === "out", "armed"],
  [(session) => session.port !== null, "inspected"],
  [(session) => session.node === null, "canvas"],
  [(session) => session.graphed.nodes[session.node].type === "node.asset", "asset"],
  [(session) => session.graphed.nodes[session.node].type === "node.text", "words"],
  [() => true, "node"],
];

export const STAGES = {
  home: () => "home",
  film: (session) => (session.selected ? "film" : "none"),
  frame: (session) => kind(session.selected, session.world),
  takes: (session) => kind(session.selected, session.world),
  graph: (session) => GRAPHS.find(([test]) => test(session))[1],
};

export const rail = (session) => {
  const tag = STAGES[session.stage](session);
  const seeded = (name) => name !== "seed" || seeds(session);
  const values = tag === "asset" || tag === "node" || tag === "words" ? valued(session) : [];
  return { tag, names: [...values, ...RAILS[tag].filter(seeded)] };
};

export const valued = (session) =>
  Object.entries(session.graphed.nodes[session.node].values)
    .filter(([name, value]) => typeof value === "number" && name !== "seed")
    .map(([name]) => `value ${name}`);

export const seeds = (session) =>
  session.stage !== "graph" || Object.hasOwn(session.graphed.nodes[session.node].values, "seed");

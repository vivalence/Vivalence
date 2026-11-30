import * as fold from "../../../../../domain/vega/fold.js";
import * as graph from "../../../../../domain/vega/graph.js";
import { Refusal } from "../../../../../domain/vega/refusal.js";
import { KEYED } from "../../../../../domain/vega/schematics.js";
import { generator, kind } from "./rails.js";

export const STYLES = ["meme", "caption", "title", "karaoke", "typed"];

export const FILTERS = ["none", "warm", "cold", "mono", "fade", "film", "neon"];

export const MASKS = ["ellipse", "rect"];

export const XFADES = {
  kind: ["dissolve", "wipe", "slide", "dip"],
  curve: ["linear", "ease", "in", "out"],
};

export const SHAPES = { "9:16": [9, 16], "1:1": [1, 1], "4:5": [4, 5], "16:9": [16, 9] };

export const TOOLED = { text: "style", look: "look", frame: "frame" };

export const LANED = { media: "V1", sound: "A1", sticker: "fx" };

export const NUMBERS = {
  volume: "volume",
  opacity: "pose.opacity",
  size: "pose.scale",
  scale: "pose.scale",
  x: "pose.x",
  y: "pose.y",
  turn: "pose.turn",
  amount: "params.amount",
};

export const refuse = (sentence) => {
  throw new Refusal(sentence);
};

export const chosen = (session) =>
  session.selected ?? refuse("nothing is selected: tap a clip first");

export const STEERED = [
  [(session) => session.stage === "graph", (session) => session.subject],
  [
    (session) => session.stage === "takes" && session.selected === null,
    (session) => session.subject,
  ],
  [() => true, (session) => chosen(session).ref],
];

export const steered = (session) => STEERED.find(([test]) => test(session))[1](session);

export const highlighted = (session) => {
  const root = session.tree.find((entry) =>
    entry.depth === 0 && entry.use === undefined && Object.hasOwn(session.world, entry.asset)
  );
  const asset = session.selection ?? (root === undefined ? null : root.asset);
  if (asset === null || !Object.hasOwn(session.world, asset)) return null;
  const literal = session.world[asset];
  return literal.trait.LABELED ? literal.trait.LABELED.name : asset;
};

export const NAMED = [
  [(session) => session.stage === "graph", (session) => session.node],
  [(session) => session.stage === "home", highlighted],
  [(session) => session.selected !== null, (session) => session.selected.name],
  [() => true, () => null],
];

export const named = (session) => NAMED.find(([test]) => test(session))[1](session);

export const number = (word) => {
  const value = Number(String(word).replace(/[×%s+]/g, ""));
  return word !== undefined && Number.isFinite(value) ? value : refuse(`"${word}" is no number`);
};

export const even = (value) => 2 * Math.round(value / 2);

export const seconds = (session, frames) => (frames / session.frame.rate).toFixed(1);

export const frames = (session, count) => Math.round(count * session.frame.rate);

export const saved = (session, target, trait) => ({
  nature: "/save",
  input: { target, trait, ...session.lens },
});

export const moved = (world, slug) => {
  const held = fold.placed(world[slug]);
  return {
    nature: "/move",
    input: {
      slug,
      at: held.at,
      track: held.track,
      span: held.span,
      active: held.active,
      from: held.from ?? null,
      speed: held.speed,
      reversed: held.reversed,
      volume: held.volume,
      crop: held.crop,
      pose: held.pose,
      keys: held.keys,
    },
  };
};

export const restored = (world, slug) => ({
  nature: "/use",
  input: {
    ...structuredClone(world[slug].trait.PLACED),
    ...(world[slug].traits.includes("JOINED") && { joins: [...world[slug].trait.JOINED.joins] }),
    symbols: world[slug].symbols.filter((symbol) => symbol !== world[slug].ontology),
  },
});

export const fresh = (world, layer, ref) => {
  const names = new Set(fold.uses(world, layer).map((use) => use.trait.PLACED.name));
  const index = [...Array(names.size + 1).keys()].find((one) => !names.has(`${ref}.${one}`));
  return `${ref}.${index}`;
};

export const minted = (world, stem) => {
  const index = [...Array(Object.keys(world).length + 1).keys()]
    .find((one) => !world[`${stem}-${one}`]);
  return `${stem}-${index}`;
};

export const under = (session) =>
  session.clips.find((clip) =>
    clip.live && clip.lane === "V" && clip.joins === null &&
    clip.at <= session.playhead && session.playhead < clip.at + clip.duration
  ) ?? refuse("no clip lies under the playhead");

export const decided = (session, target, trait) => {
  const fields = Object.entries(trait)
    .flatMap(([name, held]) => Object.keys(held).map((field) => [name, field]));
  const owned = fields.some(([name, field]) =>
    fold.owner(session.literals, session.lens, target, name, field)
  );
  if (!session.lens.cut || owned) return [saved(session, target, trait)];
  const cut = session.literals[session.lens.cut].trait.SEQUENCED;
  const slug = minted(session.literals, `${session.lens.cut}.${target.replaceAll(".", "-")}`);
  const order = fold.order(session.literals[session.lens.cut]);
  const position = session.lens.upto ?? order.length;
  const sections = structuredClone(cut.sections);
  const starts = sections.map((one, index) =>
    sections.slice(0, index).flatMap((earlier) => earlier.decisions).length
  );
  const index = sections.findIndex((one, at) => starts[at] + one.decisions.length >= position);
  if (index === -1) refuse(`"${session.lens.cut}" has no section to hold a decision`);
  sections[index].decisions.splice(position - starts[index], 0, slug);
  return [
    { nature: "/decision", input: { slug, target, trait } },
    {
      nature: "/cut",
      input: { slug: session.lens.cut, subject: cut.subject, sections, off: [...cut.off] },
    },
  ];
};

export const widened = (session, writes) => {
  if (writes[0].nature !== "/decision" || session.lens.upto === undefined) return;
  session.view(session.lens.cut, session.lens.upto + 1);
};

export const toggled = (session, field) => {
  const clip = chosen(session);
  return [saved(session, clip.slug, { PLACED: { [field]: !clip.placed[field] } })];
};

export const params = (session, field, value) => {
  const clip = chosen(session);
  const held = session.world[clip.ref].trait.PARAMETRIC;
  return [saved(session, clip.ref, { PARAMETRIC: { params: { ...held.params, [field]: value } } })];
};

export const opped = (session, field, value) => {
  const clip = chosen(session);
  const held = { ...clip.placed.params, [field]: value };
  return [saved(session, clip.slug, { PLACED: { params: held } })];
};

export const posed = (session, pose) => {
  const clip = chosen(session);
  return [saved(session, clip.slug, { PLACED: { pose: { ...clip.placed.pose, ...pose } } })];
};

export const keyed = (session, name, keys) => {
  const clip = chosen(session);
  return [saved(session, clip.slug, { PLACED: { keys: { ...clip.placed.keys, [name]: keys } } })];
};

export const operated = (session, clip) => ({
  ...session.world[clip.ref].trait.PARAMETRIC.params,
  ...clip.placed.params,
});

export const valueOf = (placed, name, params = placed.params) =>
  name.split(".").reduce(
    (held, part) => held[part],
    { ...placed, params: { amount: 1, ...params } },
  );

export const gradeOf = (session, clip) =>
  session.clips.find((one) =>
    one.joins !== null && generator(session.world[one.ref]) === "op.grade" &&
    one.joins.includes(clip.name)
  );

export const graded = (session, clip) =>
  clip.joins !== null && generator(session.world[clip.ref]) === "op.grade";

export const gradeAt = (session, clip) => (graded(session, clip) ? clip : gradeOf(session, clip));

export const operator = (session, symbol, name) => {
  const asset = Object.values(session.world).find((literal) => generator(literal) === symbol);
  if (asset) return { ref: asset.slug, writes: [] };
  const ref = minted(session.world, name.toLowerCase());
  const parametric = { generator: symbol, params: {} };
  return { ref, writes: [{ nature: "/asset", input: { slug: ref, name, parametric } }] };
};

export const riding = (session, clip, ref) => ({
  layer: session.subject,
  name: fresh(session.world, session.subject, ref),
  ref,
  track: "fx",
  at: 0,
  from: { use: clip.name, edge: "start" },
  span: { start: 0, duration: clip.duration },
  active: true,
});

export const looked = (session, clip, argument) => {
  const held = { filter: argument.filter, amount: argument.amount / 100 };
  if (clip.joins !== null && !graded(session, clip)) {
    refuse(`a look joins a clip; ${clip.name} is an op`);
  }
  const grade = gradeAt(session, clip);
  if (grade) {
    const whole = { ...grade.placed.params, ...held };
    return [saved(session, grade.slug, { PLACED: { params: whole } })];
  }
  const op = operator(session, "op.grade", "Grade");
  const input = { ...riding(session, clip, op.ref), params: held };
  return [
    ...op.writes,
    { nature: "/use", input: { ...input, joins: [clip.name], symbols: ["op.grade"] } },
  ];
};

export const placing = (session, name, ref) => {
  const take = session.takes[ref];
  const recipe = session.world[ref].trait;
  const framed = (literal) =>
    fold.timed(session.world, ref).reduce((end, one) => Math.max(end, one.at + one.duration), 0) /
    literal.rate;
  const length = take && take.seconds
    ? take.seconds
    : recipe.HALLUCINATED ? recipe.HALLUCINATED.settings.seconds
    : recipe.PARAMETRIC ? recipe.PARAMETRIC.params.seconds
    : recipe.FRAMED ? framed(recipe.FRAMED)
    : undefined;
  if (!length) refuse(`"${ref}" has no take yet, so nothing says how long it lasts`);
  return {
    nature: "/use",
    input: {
      layer: session.subject,
      name: fresh(session.world, session.subject, ref),
      ref,
      track: LANED[name],
      at: session.playhead,
      span: { start: 0, duration: Math.max(1, frames(session, length)) },
      active: true,
    },
  };
};

export const nodes = (session, change) => {
  const held = structuredClone(session.graphed.nodes);
  change(held);
  return [saved(session, session.subject, { GRAPHED: { nodes: held } })];
};

export const counted = (graphed, type) => {
  const word = type.split(".").at(-1);
  let number = 1;
  while (Object.hasOwn(graphed.nodes, `${word}.${number}`)) number += 1;
  return `${word}.${number}`;
};

export const below = (graphed, armed) => {
  const cards = Object.values(graphed.nodes);
  if (!cards.length) return [0, 0];
  const above = armed
    ? graphed.nodes[armed.node]
    : cards.reduce((lowest, one) => (one.at[1] > lowest.at[1] ? one : lowest));
  return [above.at[0], above.at[1] + graph.PITCH.down];
};

export const linked = (word) => {
  const [node, port] = word.split(".");
  return { node, port };
};

export const PICTURED = ["kind.still", "kind.character", "kind.sticker"];

export const ports = (session) =>
  Object.fromEntries(
    Object.keys(session.world)
      .filter((slug) => session.world[slug].ontology === "asset")
      .map((slug) => [
        slug,
        session.takes[slug] && session.takes[slug].rate ? "movie"
          : session.world[slug].symbols.some((symbol) => PICTURED.includes(symbol)) ? "picture"
          : "movie",
      ]),
  );

export const target = (session) => {
  if (session.selection && session.world[session.selection].ontology === "use") {
    return chosen(session).ref;
  }
  return session.selection ?? session.subject ?? refuse("nothing is open or selected");
};

export const reroll = () => Math.floor(Math.random() * 2 ** 31);

export const BACKS = {
  "/save": (world, input) => ({
    nature: "/save",
    input: {
      ...input,
      trait: Object.fromEntries(Object.entries(input.trait).map(([name, held]) => [
        name,
        Object.fromEntries(Object.keys(held).map((field) => [
          field,
          Object.hasOwn(world[input.target].trait, name) &&
            Object.hasOwn(world[input.target].trait[name], field)
            ? structuredClone(world[input.target].trait[name][field])
            : null,
        ])),
      ])),
    },
  }),
  "/move": (world, input) => {
    const held = fold.placed(world[input.slug]);
    return {
      nature: "/move",
      input: Object.fromEntries(Object.keys(input).map((field) => [
        field,
        field === "slug" ? input.slug : field === "from" ? held.from ?? null : held[field],
      ])),
    };
  },
  "/use": (world, input) => {
    const slug = `${input.layer}.${input.name}`;
    return world[slug] ? restored(world, slug) : { nature: "/retract", input: { slugs: [slug] } };
  },
  "/asset": (world, input) => {
    if (!world[input.slug]) return { nature: "/retract", input: { slugs: [input.slug] } };
    const recipe = fold.recipe(world[input.slug]);
    return {
      nature: "/asset",
      input: {
        slug: input.slug,
        name: world[input.slug].trait.LABELED.name,
        [recipe.toLowerCase()]: structuredClone(world[input.slug].trait[recipe]),
      },
    };
  },
  "/decision": (world, input) => {
    if (!world[input.slug]) return { nature: "/retract", input: { slugs: [input.slug] } };
    const decided = structuredClone(world[input.slug].trait.DECIDED);
    return { nature: "/decision", input: { slug: input.slug, ...decided } };
  },
  "/cut": (world, input) => {
    if (!world[input.slug]) return { nature: "/retract", input: { slugs: [input.slug] } };
    const sequenced = structuredClone(world[input.slug].trait.SEQUENCED);
    return { nature: "/cut", input: { slug: input.slug, ...sequenced } };
  },
  "/retime": (world, input) => ({
    nature: "/retime",
    input: { layer: input.layer, rate: world[input.layer].trait.FRAMED.rate },
  }),
  "/mark": (world, input) => ({
    nature: "/unmark",
    input: { slug: `mark.${input.asset}.${input.at}` },
  }),
  "/split": (world, input) => {
    const held = fold.placed(world[input.slug]);
    const timed = new Map(fold.timed(world, held.layer).map((one) => [one.use, one]));
    const name = fresh(world, held.layer, held.ref);
    const siblings = fold.uses(world, held.layer).filter((one) => one.slug !== input.slug);
    const joined = siblings.filter((one) =>
      one.traits.includes("JOINED") && one.trait.JOINED.joins.includes(held.name) &&
      timed.get(one.slug).at >= input.at
    );
    const following = siblings.filter((one) =>
      one.trait.PLACED.from && one.trait.PLACED.from.use === held.name
    );
    return [
      ...joined.map((one) => restored(world, one.slug)),
      ...following.map((one) => moved(world, one.slug)),
      { nature: "/retract", input: { slugs: [`${held.layer}.${name}`] } },
      moved(world, input.slug),
    ];
  },
  "/retract": (world, input) => {
    const taken = input.slugs.map((slug) => world[slug]);
    const joined = Object.values(world).filter((one) =>
      one.traits.includes("JOINED") && !input.slugs.includes(one.slug) &&
      taken.some((use) =>
        use.ontology === "use" && use.trait.PLACED.layer === one.trait.PLACED.layer &&
        one.trait.JOINED.joins.includes(use.trait.PLACED.name)
      )
    );
    return [...taken, ...joined].map((one) =>
      one.ontology === "use" ? restored(world, one.slug) : BACKS.remade(world, one.slug)
    );
  },
  remade: (world, slug) => {
    const literal = world[slug];
    const recipe = fold.recipe(literal);
    return {
      nature: "/asset",
      input: {
        slug,
        name: literal.trait.LABELED.name,
        [recipe.toLowerCase()]: structuredClone(literal.trait[recipe]),
        symbols: literal.symbols.filter((symbol) => symbol !== literal.ontology),
      },
    };
  },
};

export const back = (world, writes) =>
  writes.toReversed().flatMap((write) => [BACKS[write.nature](world, write.input)].flat());

export const APPLIED = {
  "/save": (world, input) => ({
    ...world,
    [input.target]: {
      ...world[input.target],
      trait: {
        ...world[input.target].trait,
        ...Object.fromEntries(Object.entries(input.trait).map(([name, held]) => [
          name,
          Object.fromEntries(
            Object.entries({ ...world[input.target].trait[name], ...held })
              .filter(([, value]) => value !== null),
          ),
        ])),
      },
    },
  }),
  "/move": (world, { slug, ...held }) => {
    const placed = { ...world[slug].trait.PLACED, ...held };
    if (placed.from === null) delete placed.from;
    const trait = { ...world[slug].trait, PLACED: placed };
    return { ...world, [slug]: { ...world[slug], trait } };
  },
};

export const apply = (world, writes) =>
  writes
    .filter((write) => Object.hasOwn(APPLIED, write.nature))
    .reduce((held, write) => APPLIED[write.nature](held, write.input), world);

export const LANE = { picture: "V", text: "T", effect: "fx", sound: "A" };

export const laid = (world, subject, marks, takes) =>
  fold.timed(world, subject).map((one) => {
    const use = world[one.use];
    const held = fold.placed(use);
    const clip = {
      slug: one.use,
      name: one.name,
      ref: held.ref,
      track: held.track,
      lane: LANE[fold.lane(held.track)],
      at: one.at,
      duration: one.duration,
      live: one.live,
      placed: held,
      from: held.from ?? null,
      joins: use.traits.includes("JOINED") ? use.trait.JOINED.joins : null,
      mark: use.traits.includes("JOINED") ? null : marks[held.ref] ?? "never",
      take: takes[held.ref] ?? null,
    };
    return { ...clip, kind: kind(clip, world) };
  });

export const parse = (signal) => {
  const [name, ...words] = signal.trim().replace(/^\//, "").split(/\s+/);
  return { name, words };
};

export const keyedClip = (session, argument) => {
  const clip = chosen(session);
  const name = NUMBERS[argument ?? session.tool] ??
    refuse("open a dial first: a key holds the dial's number");
  const at = session.playhead - clip.at;
  if (at < 0 || at >= clip.duration) refuse(`the playhead is not inside ${clip.name}`);
  const keys = clip.placed.keys[name] ?? [];
  const lying = keys.some((one) => one.at === at);
  const value = fold.keyed(clip.placed.keys, name, at, valueOf(clip.placed, name));
  const next = lying ? keys.filter((one) => one.at !== at) : [...keys, { at, value }];
  return keyed(session, name, next);
};

export const keyedGrade = (session) => {
  const grade = gradeAt(session, chosen(session)) ??
    refuse("pick a filter first: a grade holds the key");
  const at = session.playhead - grade.at;
  if (at < 0 || at >= grade.duration) refuse(`the playhead is not inside ${grade.name}`);
  const keys = grade.placed.keys["params.amount"] ?? [];
  const amount = valueOf(grade.placed, "params.amount", operated(session, grade));
  const value = fold.keyed(grade.placed.keys, "params.amount", at, amount);
  const next = keys.some((one) => one.at === at)
    ? keys.filter((one) => one.at !== at)
    : [...keys, { at, value }];
  const held = { ...grade.placed.keys, "params.amount": next };
  return [saved(session, grade.slug, { PLACED: { keys: held } })];
};

export const COMMANDS = {
  select: {
    icon: "open",
    echo: (argument) => argument,
    parse: (words) => words[0],
    does: (session, argument) => {
      const slug = session.world[argument] ? argument : `${session.subject}.${argument}`;
      if (!session.world[slug] || session.world[slug].ontology !== "use") {
        refuse(`"${argument}" is no use of "${session.subject}"`);
      }
      session.select(slug);
    },
  },
  open: {
    icon: "open",
    echo: (argument) => argument,
    parse: (words) => words[0],
    does: (session, argument) => {
      const slug = argument ?? target(session);
      if (!session.world[slug] || session.world[slug].ontology !== "asset") {
        refuse(`"${slug}" is no asset`);
      }
      session.open(slug);
    },
  },
  split: {
    icon: "split",
    echo: (argument, session) => chosen(session).name,
    writes: (session) => [
      { nature: "/split", input: { slug: chosen(session).slug, at: session.playhead } },
    ],
    key: "s",
  },
  speed: {
    icon: "speed",
    dial: { min: 0.25, max: 4, step: 0.05, unit: "×", digits: 2 },
    read: (session) => chosen(session).placed.speed,
    echo: (argument) => `${argument.toFixed(2)}×`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => [
      saved(session, chosen(session).slug, { PLACED: { speed: argument } }),
    ],
  },
  hold: {
    icon: "hold",
    echo: (argument, session) => chosen(session).name,
    writes: (session) =>
      decided(session, chosen(session).slug, {
        PLACED: { active: !chosen(session).placed.active },
      }),
    does: (session, argument, writes) => widened(session, writes),
    key: "h",
  },
  volume: {
    icon: "volume",
    dial: { min: 0, max: 200, step: 1, unit: "%", digits: 0 },
    read: (session) => chosen(session).placed.volume * 100,
    echo: (argument) => `${Math.round(argument)}%`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => [
      saved(session, chosen(session).slug, { PLACED: { volume: argument / 100 } }),
    ],
    key: "v",
  },
  crop: {
    icon: "crop",
    echo: (argument) => [argument.x, argument.y, argument.width, argument.height].join(" "),
    parse: (words) => ({
      x: number(words[0]),
      y: number(words[1]),
      width: number(words[2]),
      height: number(words[3]),
    }),
    writes: (session, argument) => [
      saved(session, chosen(session).slug, { PLACED: { crop: argument } }),
    ],
    key: "c",
  },
  look: {
    icon: "look",
    opens: "tool:look",
    read: (session) => {
      const grade = gradeAt(session, chosen(session));
      if (grade === undefined) return { filter: "none", amount: 100 };
      const params = operated(session, grade);
      const amount = valueOf(grade.placed, "params.amount", params);
      return { filter: params.filter, amount: amount * 100 };
    },
    echo: (argument) => `${argument.filter} ${Math.round(argument.amount)}%`,
    parse: (words) => ({
      filter: words[0],
      amount: words[1] === undefined ? 100 : number(words[1]),
    }),
    writes: (session, argument) => {
      if (!FILTERS.includes(argument.filter)) {
        refuse(`no look "${argument.filter}": one of ${FILTERS.join(", ")}`);
      }
      return looked(session, chosen(session), argument);
    },
    key: "l",
  },
  amount: {
    icon: "amount",
    dial: { min: 0, max: 100, step: 1, unit: "%", digits: 0 },
    read: (session) =>
      valueOf(chosen(session).placed, "params.amount", operated(session, chosen(session))) * 100,
    echo: (argument) => `${Math.round(argument)}%`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => opped(session, "amount", argument / 100),
  },
  animate: {
    icon: "animate",
    echo: (argument) => `${argument.name} ${argument.edge} ${argument.seconds}s`,
    parse: (words) => ({ name: words[0], edge: words[1], seconds: number(words[2]) }),
    writes: (session, argument) => {
      const clip = chosen(session);
      const name = KEYED.includes(argument.name) ? argument.name : NUMBERS[argument.name];
      if (!name) {
        const named = Object.keys(NUMBERS).join(", ");
        refuse(`nothing named "${argument.name}" animates: one of ${named}`);
      }
      if (!["in", "out"].includes(argument.edge)) refuse("an animation runs in or out");
      const value = valueOf(clip.placed, name);
      const length = Math.min(clip.duration - 1, frames(session, argument.seconds));
      const last = clip.duration - 1;
      const keys = argument.edge === "in"
        ? [{ at: 0, value: 0 }, { at: length, value }]
        : [{ at: last - length, value }, { at: last, value: 0 }];
      return keyed(session, name, keys);
    },
  },
  key: {
    icon: "key",
    echo: (argument, session) => argument ?? session.tool,
    parse: (words) => words[0],
    writes: (session, argument) =>
      session.tool === "look" ? keyedGrade(session) : keyedClip(session, argument),
  },
  mask: {
    icon: "mask",
    echo: (argument = MASKS[0]) => argument,
    parse: (words) => words[0],
    writes: (session, argument = MASKS[0]) => {
      const clip = chosen(session);
      if (clip.joins !== null) refuse("a mask joins a clip, not an op");
      if (!MASKS.includes(argument)) refuse(`no mask "${argument}": one of ${MASKS.join(", ")}`);
      const op = operator(session, "op.mask", "Mask");
      const input = { ...riding(session, clip, op.ref), params: { shape: argument } };
      return [
        ...op.writes,
        { nature: "/use", input: { ...input, joins: [clip.name], symbols: ["op.mask"] } },
      ];
    },
  },
  reverse: {
    icon: "reverse",
    echo: (argument, session) => chosen(session).name,
    writes: (session) => toggled(session, "reversed"),
    key: "r",
  },
  freeze: {
    icon: "freeze",
    refuses: "a frozen frame needs a use that holds one frame; nothing here places one yet",
  },
  replace: {
    icon: "replace",
    opens: "sheet:add",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      const clip = chosen(session);
      if (!session.world[argument]) refuse(`no asset named "${argument}"`);
      const input = { ...restored(session.world, clip.slug).input, ref: argument };
      return [{ nature: "/use", input }];
    },
  },
  copy: {
    icon: "copy",
    echo: (argument, session) => (session.stage === "graph" ? session.node : target(session)),
    writes: (session) => {
      if (session.stage === "graph") {
        const id = counted(session.graphed, session.graphed.nodes[session.node].type);
        return nodes(session, (held) => {
          const at = held[session.node].at.map((one) => one + 24);
          held[id] = { ...structuredClone(held[session.node]), at, inputs: {} };
        });
      }
      if (session.stage === "home") {
        const made = BACKS.remade(session.world, target(session));
        const slug = minted(session.world, made.input.slug);
        return [{ ...made, input: { ...made.input, slug } }];
      }
      const clip = chosen(session);
      const copied = restored(session.world, clip.slug).input;
      const name = fresh(session.world, session.subject, clip.ref);
      const from = { use: clip.name, edge: "end" };
      return [{ nature: "/use", input: { ...copied, name, from, at: 0 } }];
    },
  },
  delete: {
    icon: "delete",
    echo: (argument, session) => (session.stage === "graph" ? session.node : session.selection),
    writes: (session) => {
      if (session.stage === "graph") {
        return nodes(session, (held) => {
          delete held[session.node];
          for (const one of Object.values(held)) {
            for (const [port, link] of Object.entries(one.inputs)) {
              if (link.node === session.node) delete one.inputs[port];
            }
          }
        });
      }
      const slug = session.selection ?? refuse("nothing is selected");
      return [{ nature: "/retract", input: { slugs: [slug] } }];
    },
  },
  prompt: {
    icon: "prompt",
    echo: (argument) => argument,
    parse: (words) => words.join(" "),
    writes: (session, argument) => {
      const ref = steered(session);
      const literal = session.world[ref];
      if (literal.traits.includes("HALLUCINATED")) {
        return [saved(session, ref, { HALLUCINATED: { prompt: argument } })];
      }
      if (!literal.traits.includes("GRAPHED")) refuse(`"${ref}" is not made from a prompt`);
      const held = structuredClone(literal.trait.GRAPHED.nodes);
      const words = Object.values(held).find((one) => one.type === "node.text") ??
        refuse(`"${ref}" holds no text node`);
      words.values.text = argument;
      return [saved(session, ref, { GRAPHED: { nodes: held } })];
    },
  },
  seed: {
    icon: "seed",
    echo: (argument) => (argument === undefined ? "reroll" : String(argument)),
    parse: (words) => Math.round(number(words[0])),
    writes: (session, argument = reroll()) => {
      const ref = steered(session);
      const literal = session.world[ref];
      if (literal.traits.includes("HALLUCINATED")) {
        return [saved(session, ref, { HALLUCINATED: { seed: argument } })];
      }
      if (!literal.traits.includes("GRAPHED")) refuse(`"${ref}" has no seed`);
      const held = structuredClone(literal.trait.GRAPHED.nodes);
      const seeded = Object.values(held).find((one) => Object.hasOwn(one.values, "seed")) ??
        refuse(`no node of "${ref}" takes a seed`);
      seeded.values.seed = argument;
      return [saved(session, ref, { GRAPHED: { nodes: held } })];
    },
  },
  faculty: {
    icon: "make",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      const ref = steered(session);
      if (!session.world[ref].traits.includes("HALLUCINATED")) {
        refuse(`"${ref}" is not made by a faculty`);
      }
      return [saved(session, ref, { HALLUCINATED: { faculty: argument } })];
    },
  },
  takes: {
    icon: "takes",
    echo: (argument, session) =>
      session.stage === "graph" ? session.subject : chosen(session).ref,
    does: (session) =>
      session.open(session.stage === "graph" ? session.subject : chosen(session).ref),
  },
  graph: {
    icon: "graph",
    echo: (argument, session) => chosen(session).ref,
    does: (session) => session.open(chosen(session).ref),
  },
  edit: {
    icon: "edit",
    opens: "tool:text",
    echo: (argument) => argument,
    parse: (words) => words.join(" "),
    writes: (session, argument) => params(session, "text", argument),
  },
  font: {
    icon: "font",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => params(session, "face", argument),
  },
  style: {
    icon: "style",
    read: (session) => session.world[chosen(session).ref].trait.PARAMETRIC.params.style,
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      if (!STYLES.includes(argument)) refuse(`no style "${argument}": one of ${STYLES.join(", ")}`);
      return params(session, "style", argument);
    },
  },
  size: {
    icon: "size",
    dial: { min: 10, max: 400, step: 1, unit: "%", digits: 0 },
    read: (session) =>
      kind(chosen(session), session.world) === "text"
        ? session.world[chosen(session).ref].trait.PARAMETRIC.params.size ?? 100
        : chosen(session).placed.pose.scale * 100,
    echo: (argument) => `${Math.round(argument)}%`,
    parse: (words) => number(words[0]),
    writes: (session, argument) =>
      kind(chosen(session), session.world) === "text"
        ? params(session, "size", argument)
        : posed(session, { scale: argument / 100 }),
  },
  opacity: {
    icon: "opacity",
    dial: { min: 0, max: 100, step: 1, unit: "%", digits: 0 },
    read: (session) => chosen(session).placed.pose.opacity * 100,
    echo: (argument) => `${Math.round(argument)}%`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => posed(session, { opacity: argument / 100 }),
  },
  pose: {
    icon: "size",
    echo: (argument) => [argument.x, argument.y, argument.scale, argument.turn].join(" "),
    parse: (words) => ({
      x: number(words[0]),
      y: number(words[1]),
      scale: number(words[2]),
      turn: number(words[3]),
    }),
    writes: (session, argument) => posed(session, argument),
  },
  fade: {
    icon: "fade",
    dial: { min: 0, max: 5, step: 0.1, unit: "s", digits: 1 },
    read: (session) => {
      const keys = chosen(session).placed.keys.volume ?? [];
      return keys.length ? keys[1].at / session.frame.rate : 0;
    },
    echo: (argument) => `${argument.toFixed(1)}s`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => {
      const clip = chosen(session);
      const length = Math.min(Math.floor((clip.duration - 1) / 2), frames(session, argument));
      const last = clip.duration - 1;
      const level = clip.placed.volume;
      const keys = length
        ? [
          { at: 0, value: 0 },
          { at: length, value: level },
          { at: last - length, value: level },
          { at: last, value: 0 },
        ]
        : [];
      return keyed(session, "volume", keys);
    },
  },
  duck: {
    icon: "duck",
    echo: (argument, session) => chosen(session).name,
    writes: (session) => {
      const clip = chosen(session);
      const voice = session.clips.find((one) =>
        one.lane === "A" && one.live && one.slug !== clip.slug &&
        session.world[one.ref].symbols.includes("kind.voice") &&
        one.at < clip.at + clip.duration && clip.at < one.at + one.duration
      ) ?? refuse(`no voice sounds over ${clip.name}: a duck sinks a sound under a voice`);
      const op = operator(session, "op.duck", "Duck");
      const input = { ...riding(session, clip, op.ref), joins: [voice.name, clip.name] };
      return [...op.writes, { nature: "/use", input: { ...input, symbols: ["op.duck"] } }];
    },
  },
  kind: {
    icon: "kind",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      const held = chosen(session).placed.params ?? {};
      const next = argument ??
        XFADES.kind[(XFADES.kind.indexOf(held.kind) + 1) % XFADES.kind.length];
      return opped(session, "kind", next);
    },
  },
  curve: {
    icon: "curve",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      const held = chosen(session).placed.params ?? {};
      const next = argument ??
        XFADES.curve[(XFADES.curve.indexOf(held.curve) + 1) % XFADES.curve.length];
      return opped(session, "curve", next);
    },
  },
  length: {
    icon: "length",
    dial: { min: 0.2, max: 3, step: 0.1, unit: "s", digits: 1 },
    read: (session) => chosen(session).duration / session.frame.rate,
    echo: (argument) => `${argument.toFixed(1)}s`,
    parse: (words) => number(words[0]),
    writes: (session, argument) => {
      const clip = chosen(session);
      const duration = Math.max(1, frames(session, argument));
      const follower = session.clips.find((one) => one.name === clip.joins.at(-1));
      const span = { ...clip.placed.span, duration };
      return [
        { nature: "/move", input: { slug: clip.slug, span } },
        ...(follower.from
          ? [{ nature: "/move", input: { slug: follower.slug, at: -duration } }]
          : []),
      ];
    },
  },
  move: {
    icon: "track",
    echo: (argument, session) =>
      Array.isArray(argument)
        ? argument.map((one) => session.world[one.slug].trait.PLACED.name).join(" · ")
        : argument.from
        ? `${argument.from.use} ${argument.from.edge} ${argument.at < 0 ? "" : "+"}${argument.at}`
        : [argument.track, argument.at].filter((word) => word !== undefined).join(" "),
    parse: (words) =>
      words.length > 1
        ? { from: { use: words[0], edge: words[1] }, at: number(words[2]) }
        : { at: number(words[0]) },
    writes: (session, argument) =>
      Array.isArray(argument)
        ? argument.map((input) => ({ nature: "/move", input }))
        : [{ nature: "/move", input: { slug: chosen(session).slug, ...argument } }],
  },
  trim: {
    icon: "crop",
    echo: (argument) => `${argument.start} ${argument.duration}`,
    parse: (words) => ({ start: number(words[0]), duration: number(words[1]) }),
    writes: (session, argument) => {
      const { at, ...span } = argument;
      const input = { slug: chosen(session).slug, span, ...(at !== undefined && { at }) };
      return [{ nature: "/move", input }];
    },
  },
  media: {
    icon: "media",
    opens: "sheet:add",
    echo: (argument) => argument,
    parse: (words) => words[0],
    sources: (session, argument) => [argument],
    writes: (session, argument) => [placing(session, "media", argument)],
  },
  sound: {
    icon: "sound",
    opens: "sheet:add",
    echo: (argument) => argument,
    parse: (words) => words[0],
    sources: (session, argument) => [argument],
    writes: (session, argument) => [placing(session, "sound", argument)],
  },
  sticker: {
    icon: "sticker",
    opens: "sheet:add",
    echo: (argument) => argument,
    parse: (words) => words[0],
    sources: (session, argument) => [argument],
    writes: (session, argument) => [placing(session, "sticker", argument)],
  },
  make: {
    icon: "make",
    opens: "sheet:add",
    echo: (argument) => argument.prompt,
    parse: (words) => ({ prompt: words.join(" "), seconds: 4 }),
    writes: (session, argument) => {
      if (!argument.faculty) refuse("pick a faculty in the make box first");
      const slug = minted(session.world, "make");
      const references = argument.reference ? [{ asset: argument.reference, role: "subject" }] : [];
      const hallucinated = {
        faculty: argument.faculty,
        prompt: argument.prompt,
        references,
        settings: { aspect: argument.aspect, seconds: argument.seconds },
        ...(argument.seed !== undefined && { seed: argument.seed }),
      };
      return [
        { nature: "/asset", input: { slug, hallucinated } },
        {
          nature: "/use",
          input: {
            layer: session.subject,
            name: `${slug}.0`,
            ref: slug,
            track: "V1",
            at: session.playhead,
            span: { start: 0, duration: frames(session, argument.seconds) },
            active: true,
          },
        },
      ];
    },
  },
  text: {
    icon: "text",
    echo: () => "",
    writes: (session) => {
      const clip = under(session);
      const slug = minted(session.world, "title");
      const duration = Math.min(clip.duration, frames(session, 3));
      const params = {
        text: "Title",
        style: "title",
        seconds: duration / session.frame.rate,
        width: session.frame.width,
        height: session.frame.height,
        rate: session.frame.rate,
      };
      return [
        {
          nature: "/asset",
          input: {
            slug,
            name: "Title",
            parametric: { generator: "title", params },
            symbols: ["kind.text"],
          },
        },
        {
          nature: "/use",
          input: {
            layer: session.subject,
            name: `${slug}.0`,
            ref: slug,
            track: "T",
            from: { use: clip.name, edge: "start" },
            at: session.playhead - clip.at,
            span: { start: 0, duration },
            active: true,
          },
        },
      ];
    },
    does: (session, argument, writes) => {
      session.select(`${session.subject}.${writes[1].input.name}`);
      session.pick("text");
    },
    key: "t",
  },
  effect: {
    icon: "effect",
    opens: "tool:look",
    echo: (argument) => `${argument.filter} ${Math.round(argument.amount)}%`,
    parse: (words) => ({
      filter: words[0],
      amount: words[1] === undefined ? 100 : number(words[1]),
    }),
    writes: (session, argument) => looked(session, under(session), argument),
  },
  frame: {
    icon: "frame",
    opens: "tool:frame",
    read: (session) => session.frame,
    echo: (argument) => `${argument.width} × ${argument.height} · ${argument.rate}`,
    parse: (words, session) => {
      const { width, height, rate } = session.frame;
      if (words[0] === "swap") return { width: height, height: width, rate };
      if (Object.hasOwn(SHAPES, words[0])) {
        const [across, down] = SHAPES[words[0]];
        const short = Math.min(width, height);
        return across < down
          ? { width: short, height: even((short * down) / across), rate }
          : { width: even((short * across) / down), height: short, rate };
      }
      const numbers = words.filter((word) => /^\d+$/.test(word)).map(Number);
      return { width: numbers[0] ?? width, height: numbers[1] ?? height, rate: numbers[2] ?? rate };
    },
    writes: (session, argument) => {
      const sized = argument.width !== session.frame.width ||
        argument.height !== session.frame.height;
      const shaped = { FRAMED: { width: argument.width, height: argument.height } };
      const retimed = { nature: "/retime", input: { layer: session.subject, rate: argument.rate } };
      return [
        ...(sized ? decided(session, session.subject, shaped) : []),
        ...(argument.rate !== session.frame.rate ? [retimed] : []),
      ];
    },
    does: (session, argument, writes) => writes.length && widened(session, writes),
    key: "f",
  },
  marker: {
    icon: "marker",
    echo: (argument) => argument,
    parse: (words) => words.join(" "),
    writes: (session, argument) => [
      { nature: "/mark", input: { asset: session.subject, at: session.playhead, text: argument } },
    ],
  },
  rename: {
    icon: "rename",
    echo: (argument) => argument,
    parse: (words) => words.join(" "),
    writes: (session, argument) => [
      { nature: "/asset", input: { slug: target(session), name: argument } },
    ],
  },
  versions: {
    icon: "versions",
    echo: (argument, session) => session.versions.map((one) => one.name).join(" · "),
    does: (session) => {
      if (target(session) !== session.subject) session.open(target(session));
      const order = [null, ...session.versions.map((one) => one.slug)];
      session.view(order[(order.indexOf(session.version) + 1) % order.length]);
    },
  },
  version: {
    icon: "versions",
    echo: (argument) => argument,
    parse: (words) => words.join(" "),
    writes: (session, argument) => {
      const named = argument.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const slug = `${session.subject}-${named}`;
      if (session.world[slug]) refuse(`a version "${slug}" stands already`);
      const sections = [{ name: argument, decisions: [] }];
      const input = { slug, name: argument, subject: session.subject, sections, off: [] };
      return [{ nature: "/cut", input }];
    },
    does: (session, argument, writes) => session.view(writes[0].input.slug),
  },
  new: {
    icon: "plus",
    echo: (argument) => [argument.width, argument.height, argument.kind].join(" ").trim(),
    parse: (words) => ({ width: number(words[0]), height: number(words[1]), kind: words[2] }),
    writes: (session, argument) => {
      const kind = argument.kind === "film" && argument.width > argument.height ? "film" : "reel";
      return [{
        nature: "/asset",
        input: {
          slug: minted(session.world, kind),
          framed: { rate: 30, width: argument.width, height: argument.height },
          symbols: [`kind.${kind}`],
        },
      }];
    },
    does: (session, argument, writes) => session.open(writes[0].input.slug),
  },
  render: {
    icon: "render",
    echo: (argument, session) => target(session),
    does: (session) => session.render(),
  },
  link: {
    icon: "node",
    echo: (argument) =>
      `${argument.from.node}.${argument.from.port} → ${argument.to.node}.${argument.to.port}`,
    parse: (words) => ({ from: linked(words[0]), to: linked(words.at(-1)) }),
    writes: (session, argument) => {
      const sentence = graph.legal(session.graphed, session.ported, ports(session), argument);
      if (sentence) refuse(sentence);
      return nodes(session, (held) => {
        held[argument.to.node].inputs[argument.to.port] = argument.from;
      });
    },
  },
  unlink: {
    icon: "unlink",
    echo: (argument) => `${argument.node}.${argument.port}`,
    parse: (words) => linked(words[0]),
    writes: (session, argument = session.port) =>
      nodes(session, (held) => {
        delete held[argument.node].inputs[argument.port];
      }),
  },
  node: {
    icon: "node",
    opens: "sheet:nodes",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => {
      const symbol = session.ported[argument] ?? refuse(`no node named "${argument}"`);
      const id = counted(session.graphed, argument);
      const values = Object.fromEntries(
        Object.entries(symbol.values)
          .filter(([, schema]) => Object.hasOwn(schema, "default"))
          .map(([name, schema]) => [name, schema.default]),
      );
      const armed = session.port !== null && session.port.side === "out" ? session.port : null;
      const out = armed &&
        graph.kindOf(session.graphed, session.ported, ports(session), "out", armed);
      const port = armed && Object.entries(symbol.inputs).find(([, held]) => held === out);
      const inputs = port ? { [port[0]]: { node: armed.node, port: armed.port } } : {};
      const at = below(session.graphed, armed);
      return nodes(session, (held) => {
        held[id] = { type: argument, at, values, inputs };
      });
    },
  },
  shift: {
    icon: "arrange",
    echo: (argument) => `${argument.node} ${argument.at.join(" ")}`,
    parse: (words) => ({ node: words[0], at: [number(words[1]), number(words[2])] }),
    writes: (session, argument) => {
      if (!Object.hasOwn(session.graphed.nodes, argument.node)) {
        refuse(`no node "${argument.node}" in "${session.subject}"`);
      }
      return nodes(session, (held) => {
        held[argument.node].at = argument.at;
      });
    },
  },
  value: {
    icon: "size",
    echo: (argument) => `${argument.name} ${argument.value}`,
    parse: (words) => ({ name: words[0], value: number(words[1]) }),
    writes: (session, argument) =>
      nodes(session, (held) => {
        held[session.node].values[argument.name] = argument.value;
      }),
  },
  bypass: {
    icon: "bypass",
    echo: (argument, session) => session.node,
    writes: (session) =>
      nodes(session, (held) => {
        held[session.node].bypass = !held[session.node].bypass;
      }),
  },
  output: {
    icon: "output",
    echo: (argument, session) => session.node,
    writes: (session) => {
      const outputs = Object.keys(session.ported[session.graphed.nodes[session.node].type].outputs);
      const output = { node: session.node, port: outputs[0] };
      return [saved(session, session.subject, { GRAPHED: { output } })];
    },
  },
  arrange: {
    icon: "arrange",
    echo: () => "",
    writes: (session) => {
      const { at } = graph.arranged(session.graphed);
      return nodes(session, (held) => {
        for (const id of Object.keys(held)) held[id].at = at[id];
      });
    },
  },
  fit: {
    icon: "fit",
    echo: () => "",
    does: (session) => session.pan({ x: 0, y: 0, scale: 1 }),
  },
  zoom: {
    icon: "fit",
    echo: (argument) => `${Math.round(argument * 100)}%`,
    parse: (words) => number(words[0]) / 100,
    does: (session, argument) =>
      argument === undefined
        ? refuse("zoom takes the timeline's scale in percent: /zoom 200")
        : session.scale(argument),
  },
  import: {
    icon: "import",
    echo: (argument) => argument.name,
    writes: (session, argument) => {
      const lifted = Array.isArray(argument.workflow.nodes)
        ? graph.adopted(argument.workflow, session.ported)
        : graph.lift(argument.workflow, session.ported, {});
      return [saved(session, session.subject, { GRAPHED: lifted })];
    },
  },
  fill: {
    icon: "fill",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => params(session, "fill", argument),
  },
  stroke: {
    icon: "stroke",
    echo: (argument) => (argument === null ? "none" : `${argument.colour} ${argument.width}em`),
    parse: (words) =>
      words[0] === "none" ? null : { colour: words[0], width: Number(words[1]) },
    writes: (session, argument) => params(session, "stroke", argument),
  },
  shadow: {
    icon: "shadow",
    echo: (argument) =>
      argument === null ? "none" : `${argument.colour} ${argument.x} ${argument.y}`,
    parse: (words) =>
      words[0] === "none"
        ? null
        : { colour: words[0], x: Number(words[1]), y: Number(words[2]), opacity: Number(words[3]) },
    writes: (session, argument) => params(session, "shadow", argument),
  },
  align: {
    icon: "align",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => params(session, "align", argument),
  },
  adjust: {
    icon: "look",
    echo: (argument) =>
      [argument.saturation, argument.contrast, argument.brightness]
        .map((value) => value.toFixed(2))
        .join(" "),
    parse: (words) => ({
      saturation: Number(words[0]),
      contrast: Number(words[1]),
      brightness: Number(words[2]),
    }),
    writes: (session, argument) => {
      const grade = gradeAt(session, chosen(session)) ??
        refuse("pick a filter first: a grade holds the adjustment");
      const held = { ...grade.placed.params, ...argument };
      return [saved(session, grade.slug, { PLACED: { params: held } })];
    },
  },
  blend: {
    icon: "look",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => posed(session, { blend: argument }),
  },
  codec: {
    icon: "render",
    echo: (argument) => argument,
    parse: (words) => words[0],
    writes: (session, argument) => [
      saved(session, session.subject, { FRAMED: { codec: argument } }),
    ],
  },
  record: {
    icon: "record",
    refuses: "no camera surface opens here yet: a take of the world has to come in through import",
  },
  upload: {
    icon: "import",
    refuses: "a file lands through the import surface; this sheet carries no bytes yet",
  },
  speak: { icon: "speak", refuses: "no faculty here speaks a text yet" },
  voice: { icon: "voice", refuses: "no faculty here records or speaks a voice yet" },
  caption: { icon: "caption", refuses: "no faculty here hears a voice to caption it yet" },
  clean: { icon: "clean", refuses: "no faculty here lifts a subject off its ground yet" },
  beats: { icon: "beats", refuses: "no faculty here finds a beat yet" },
  track: { icon: "track", refuses: "no faculty here follows a subject through a clip yet" },
};

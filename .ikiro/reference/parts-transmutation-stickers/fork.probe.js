import { shard, Signal, steer, Vector } from "@vivalence/typology";
import { match } from "../../../systems/ghost/gestalten/belt/catalog.js";

const RANGE = /^(-?\d*):(-?\d*)$/;
const INDEX = /^-?\d+$/;

const SELECTED = [
  [(text) => text === "", (entities) => entities],
  [
    (text) => RANGE.test(text),
    (entities, text) => {
      const [, from, to] = text.match(RANGE);
      return entities.slice(from === "" ? 0 : Number(from), to === "" ? entities.length : Number(to));
    },
  ],
  [(text) => INDEX.test(text) && Number(text) < 0, (entities, text) => entities.slice(Number(text)).slice(0, 1)],
  [(text) => INDEX.test(text), (entities, text) => entities.filter((entity) => entity.index === Number(text))],
  [
    (text, entities) => entities.some((entity) => entity.id === text),
    (entities, text) => entities.filter((entity) => entity.id === text),
  ],
  [() => true, (entities, text) => entities.filter((entity) => match(text, entity.trait.LABELED.name) !== null)],
];

const select = (entities, text) => SELECTED.find(([test]) => test(text, entities))[1](entities, text);

const found = new Vector().open(
  { nature: "buffer/:query", valence: "buffers of this thread", query: { ":query": "buffer" } },
  (ctx) => {
    ctx.turn.buffers.add(select(ctx.thread.buffers, ctx.params.query));
  },
);

const final = new Vector().open(
  { nature: "buffer/:query", valence: "a buffer of this thread", query: { ":query": "buffer" } },
  (ctx) => {
    ctx.turn.buffers.add(ctx.thread.buffers.filter((buffer) => buffer.id === ctx.params.query));
  },
);

const buffers = [
  { id: "b0", index: 0, trait: { LABELED: { name: "Octopuses" } } },
  { id: "b1", index: 1, trait: { LABELED: { name: "Cuttlefish" } } },
  { id: "b2", index: 4, trait: { LABELED: { name: "Octopus garden" } } },
];

const stuck = async (vector, typed) => {
  const held = [];
  const armed = new Vector()
    .use(shard.context.bind("turn", { buffers: { add: (entities) => held.push(...entities) } }))
    .use(shard.context.bind("thread", { buffers }))
    .graft(vector);
  await steer.dispatch.invoke(armed, new Signal(typed))(undefined);
  return held.map((buffer) => buffer.id);
};

const TYPED = ["buffer/oct", "buffer/cuttlefish", "buffer/4", "buffer/-1", "buffer/0:2", "buffer/b1", "buffer/99"];

for (const typed of TYPED)
  console.log(
    `@${typed}`.padEnd(20),
    "the runtime finds",
    JSON.stringify(await stuck(found, typed)).padEnd(14),
    "the pick is final",
    JSON.stringify(await stuck(final, typed)),
  );

const OLD = /(?<=^|\s)@([\w.-]+(?:\/[\w.:-]+)*)/g;
const MINE = /(?:^|\s)@([\w:/-]+)/g;
const said = "see @symbol/noun.gender, @buffer/0:2. and @buffer/3: then @buffer- mail me@x.org";
console.log("old ", JSON.stringify([...said.matchAll(OLD)].map((held) => held[1].replace(/[.:-]+$/, ""))));
console.log("mine", JSON.stringify([...said.matchAll(MINE)].map((held) => held[1])));

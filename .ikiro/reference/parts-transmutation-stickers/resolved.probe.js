import { fromm, Signal, steer, Vector } from "@vivalence/typology";

const RANGE = /^(-?\d*):(-?\d*)$/;
const INDEX = /^-?\d+$/;

const FILTERED = [
  [(typed) => typed === "", (offered) => offered],
  [
    (typed) => RANGE.test(typed),
    (offered, typed) => {
      const [, from, to] = typed.match(RANGE);
      return offered.slice(from === "" ? 0 : Number(from), to === "" ? offered.length : Number(to));
    },
  ],
  [(typed) => INDEX.test(typed), (offered, typed) => offered.slice(Number(typed)).slice(0, 1)],
  [
    (typed, offered) => offered.some((candidate) => candidate.value === typed),
    (offered, typed) => offered.filter((candidate) => candidate.value === typed),
  ],
  [
    () => true,
    (offered, typed) => offered.filter((candidate) => candidate.label.toLowerCase().includes(typed.toLowerCase())),
  ],
];

const filtered = (offered, typed) => FILTERED.find(([test]) => test(typed, offered))[1](offered, typed);

const candidates = new Vector().open({ nature: "buffer", valence: "the buffers of this thread" }, async (ctx) => ({
  complete: true,
  candidates: (await ctx.entities.buffer.find({ thread: ctx.thread.id })).map((buffer) => ({
    label: buffer.trait.LABELED.name,
    value: buffer.id,
  })),
}));

const stickers = new Vector().open(
  { nature: "buffer/:buffers", valence: "buffers of this thread", query: { ":buffers": "buffer" } },
  async (ctx) => {
    const held = await ctx.entities.buffer.find({ id: { $in: ctx.params.buffers } });
    ctx.turn.buffers.push(...held.map((buffer) => buffer.id));
  },
);

const resolved = async (ctx, steps) => {
  const typed = fromm.match(steps).parameters;
  const signature = steer.trie
    .leaves(stickers)
    .map((leaf) => leaf.steps.at(-1))
    .find((pattern) => Object.keys(typed).every((name) => pattern.nature.includes(`:${name}`)));
  const params = {};
  for (const [key, completer] of Object.entries(signature.query)) {
    const name = key.slice(1);
    const answer = await steer.dispatch.execute(candidates, ctx, new Signal(completer));
    params[name] = filtered(answer.candidates, typed[name]).map((candidate) => candidate.value);
  }
  return params;
};

const BUFFERS = [
  { id: "b0", index: 0, thread: "t1", trait: { LABELED: { name: "Octopuses" } } },
  { id: "b1", index: 1, thread: "t1", trait: { LABELED: { name: "Cuttlefish" } } },
  { id: "b2", index: 4, thread: "t1", trait: { LABELED: { name: "Octopus garden" } } },
  { id: "b3", index: 5, thread: "t1", trait: { LABELED: { name: "Octavia" } } },
  { id: "b9", index: 0, thread: "t2", trait: { LABELED: { name: "Octopus elsewhere" } } },
];

const entities = {
  buffer: {
    find: async (where) =>
      BUFFERS.filter((buffer) =>
        "thread" in where ? buffer.thread === where.thread : where.id.$in.includes(buffer.id),
      ).sort((a, b) => a.index - b.index),
  },
};

for (const typed of ["buffer/oct", "buffer/cuttle", "buffer/-1", "buffer/0:2", "buffer/b1", "buffer/99"]) {
  const ctx = { entities, thread: { id: "t1" }, turn: { buffers: [] } };
  await steer.dispatch.invoke(stickers, new Signal(typed), async (carry, effect, steps) =>
    carry({ ...ctx, params: await resolved(ctx, steps) }, steer.strategy.resolve(effect)),
  );
  console.log(`@${typed}`.padEnd(16), JSON.stringify(ctx.turn.buffers));
}

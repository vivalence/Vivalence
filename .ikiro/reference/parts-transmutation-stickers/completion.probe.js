const RANGE = /^(-?\d*):(-?\d*)$/;
const INDEX = /^-?\d+$/;
const LIMIT = 3;

const buffers = [
  { id: "b0", index: 0, thread: "t1", trait: { LABELED: { name: "Octopuses" } } },
  { id: "b1", index: 1, thread: "t1", trait: { LABELED: { name: "Cuttlefish" } } },
  { id: "b2", index: 4, thread: "t1", trait: { LABELED: { name: "Octopus garden" } } },
  { id: "b3", index: 5, thread: "t1", trait: { LABELED: { name: "Octavia" } } },
  { id: "b4", index: 6, thread: "t1", trait: { LABELED: { name: "Octet" } } },
  { id: "b9", index: 0, thread: "t2", trait: { LABELED: { name: "Octopus elsewhere" } } },
];

const label = (entity) => entity.trait.LABELED.name;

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
  [() => true, (entities, text) => entities.filter((entity) => label(entity).toLowerCase().includes(text.toLowerCase()))],
];

const select = (entities, text) => SELECTED.find(([test]) => test(text, entities))[1](entities, text);

const within = (entity, where) => Object.entries(where).every(([key, value]) => entity[key] === value);

const mikro = {
  find: async (where, opts) => {
    const held = buffers.filter((entity) => within(entity, where.filter)).sort((a, b) => a.index - b.index);
    return select(held, where.query).slice(0, opts.limit);
  },
  findAndCount: async (where, opts) => {
    const held = buffers.filter((entity) => within(entity, where.filter)).sort((a, b) => a.index - b.index);
    const selected = select(held, where.query);
    return [selected.slice(0, opts.limit), selected.length];
  },
  candidates: async (query, filter) => {
    const [held, count] = await mikro.findAndCount({ query, filter }, { limit: LIMIT });
    return { complete: count <= LIMIT, candidates: held.map((entity) => ({ label: label(entity), value: entity.id })) };
  },
};

const wire = { calls: 0 };
const call = async (route, input) => {
  wire.calls += 1;
  if (route === "/candidates") return mikro.candidates(input.query, input.filter);
  return mikro.findAndCount(input.where, input.options);
};

const remoteA = {
  held: [],
  whole: new Map(),
  candidates: async (query, filter) => {
    const key = JSON.stringify(filter);
    if (remoteA.whole.get(key)) {
      const held = select(remoteA.held.filter((entity) => within(entity, filter)), query);
      return { complete: true, candidates: held.map((entity) => ({ label: label(entity), value: entity.id })) };
    }
    const answer = await call("/candidates", { query, filter });
    if (query === "" && answer.complete) {
      remoteA.whole.set(key, true);
      remoteA.held = buffers.filter((entity) => within(entity, filter));
    }
    return answer;
  },
};

const remoteB = {
  candidates: async (query, filter) => {
    const [held, count] = await call("/findAndCount", { where: { query, filter }, options: { limit: LIMIT } });
    return { complete: count <= LIMIT, candidates: held.map((entity) => ({ label: label(entity), value: entity.id })) };
  },
};

const TYPED = ["", "oct", "cuttle", "4", "-1", "0:2", "b1", "99"];
const filter = { thread: "t1" };

for (const [name, remote] of [["A candidates", remoteA], ["B findAndCount", remoteB]]) {
  wire.calls = 0;
  for (const typed of TYPED) {
    const offered = await remote.candidates(typed, filter);
    const stuck = select(buffers.filter((entity) => within(entity, filter)), typed).map((entity) => entity.id);
    const same = offered.complete ? JSON.stringify(offered.candidates.map((held) => held.value)) === JSON.stringify(stuck) : "partial";
    console.log(name.padEnd(16), `@buffer/${typed}`.padEnd(14), offered.complete ? "whole  " : "partial", JSON.stringify(offered.candidates.map((held) => held.value)).padEnd(22), "stuck", JSON.stringify(stuck).padEnd(22), same);
  }
  console.log(name, "wire calls", wire.calls);
}

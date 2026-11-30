import { Signal, steer, v, Vector } from "@vivalence/typology";

const LIMIT = 3;

const Match = v.object({
  by: v.string().desc("the algorithm that matched").example("prefix"),
  key: v.string().desc("the path of the field it read").example("trait.LABELED.name"),
  score: v.number().desc("how strongly, 0 to 1, comparable across algorithms").example(0.62),
  hits: v
    .array(v.array(v.number()))
    .optional()
    .desc("start and end offsets into the value at key; absent when the algorithm points at no characters")
    .example([[0, 3]]),
});

const Entity = v.object({
  candidate: v.const("entity"),
  type: v.string().desc("the entity kind").example("mode"),
  id: v.string(),
  slug: v.string().optional(),
  reference: v.string().optional(),
  name: v.string().optional(),
  description: v.string().optional(),
  traits: v.array(v.string()).optional(),
  trait: v.object({}, { additionalProperties: true }).optional(),
  matched: v.array(Match),
});

const Leaf = v.object({
  candidate: v.const("signature"),
  type: v.string().desc("the vector it is a leaf of").example("primer"),
  reference: v.string().desc("its path in that vector").example("/tactics/voice"),
  valence: v.string().optional(),
  matched: v.array(Match),
});

const Member = v.object({
  candidate: v.const("member"),
  type: v.string().desc("the parameter whose set it belongs to").example("side"),
  value: v.union([v.string(), v.number(), v.boolean()]),
  matched: v.array(Match),
});

export const Candidates = v.object({
  count: v.number().desc("how many matched in all; the list is cut when it is shorter"),
  candidates: v.array(v.union([Entity, Leaf, Member])),
});

const Asked = v.object({ typed: v.string().desc('What is typed so far. Example: "oct"') });

const leaves = (vector, type) =>
  steer.trie.leaves(vector).map((leaf) => ({
    candidate: "signature",
    type,
    reference: `/${leaf.steps.map((step) => step.nature).join("/")}`,
    valence: leaf.steps.at(-1).valence,
  }));

export const candidates = new Vector()
  .open({ nature: "buffer", valence: "the buffers of this thread", input: Asked, output: Candidates }, async (ctx) => {
    const held = await ctx.entities.buffer.find({ thread: ctx.thread.id }, { orderBy: { index: "ASC" } });
    return {
      count: held.length,
      candidates: held.map((buffer) => ({
        candidate: "entity",
        type: "buffer",
        id: buffer.id,
        slug: String(buffer.index),
        name: buffer.trait.LABELED.name,
        traits: buffer.traits,
        trait: buffer.trait,
      })),
    };
  })
  .open({ nature: "mode", valence: "the modes of this runtime", input: Asked, output: Candidates }, async (ctx) => {
    const held = await ctx.entities.mode.find({});
    return {
      count: held.length,
      candidates: held.map((mode) => ({
        candidate: "entity",
        type: "mode",
        id: mode.id,
        slug: mode.slug,
        reference: `/daemon/${mode.daemon.slug}/mode/${mode.type}/${mode.slug}`,
        name: mode.name,
      })),
    };
  })
  .open({ nature: "note", valence: "the notes of this daemon", input: Asked, output: Candidates }, async (ctx) => {
    const [held, count] = await ctx.entities.note.findAndCount(
      { slug: { $like: `%${ctx.input.typed}%` } },
      { limit: LIMIT, orderBy: { slug: "ASC" } },
    );
    return { count, candidates: held.map((note) => ({ candidate: "entity", type: "note", id: note.id, slug: note.slug })) };
  })
  .open({ nature: "literal", valence: "the literals of this daemon", input: Asked, output: Candidates }, async (ctx) => {
    const [held, count] = await ctx.entities.literal.findAndCount(
      { slug: { $like: `%${ctx.input.typed}%` } },
      { limit: LIMIT, orderBy: { slug: "ASC" } },
    );
    return {
      count,
      candidates: held.map((literal) => ({
        candidate: "entity",
        type: "literal",
        id: literal.id,
        slug: literal.slug,
        name: literal.trait.LABELED.name,
      })),
    };
  })
  .open({ nature: "primer", valence: "the primers this mode can load", input: Asked, output: Candidates }, (ctx) => {
    const held = leaves(ctx.mode.primer, "primer");
    return { count: held.length, candidates: held };
  })
  .open({ nature: "tool", valence: "the tools this mode arms", input: Asked, output: Candidates }, (ctx) => {
    const held = leaves(ctx.mode.tools, "tool");
    return { count: held.length, candidates: held };
  });

const KEYS = ["slug", "name", "reference", "valence", "value"];

const subsequence = (typed, text) => {
  const found = [];
  let from = 0;
  for (const character of typed) {
    const position = text.indexOf(character, from);
    if (position === -1) return null;
    found.push(position);
    from = position + 1;
  }
  return found;
};

const MATCHERS = [
  ["exact", (typed, text) => (text === typed ? { score: 1, hits: [[0, text.length]] } : null)],
  ["prefix", (typed, text) => (text.startsWith(typed) ? { score: 0.9, hits: [[0, typed.length]] } : null)],
  [
    "substring",
    (typed, text) =>
      text.includes(typed)
        ? { score: 0.7 - (0.2 * text.indexOf(typed)) / text.length, hits: [[text.indexOf(typed), text.indexOf(typed) + typed.length]] }
        : null,
  ],
  [
    "fuzzy",
    (typed, text) => {
      const found = subsequence(typed, text);
      if (found === null) return null;
      return { score: (0.4 * typed.length) / (found.at(-1) - found[0] + 1), hits: found.map((position) => [position, position + 1]) };
    },
  ],
];

const matched = (candidate, typed) =>
  KEYS.filter((key) => typeof candidate[key] === "string").flatMap((key) => {
    const text = candidate[key].toLowerCase();
    const first = MATCHERS.map(([by, matcher]) => [by, matcher(typed.toLowerCase(), text)]).find(([, found]) => found !== null);
    return first === undefined ? [] : [{ by: first[0], key, ...first[1] }];
  });

const best = (candidate) => Math.max(...candidate.matched.map((match) => match.score));

export const matching = (answer, typed) => {
  const held = answer.candidates.map((candidate) => ({ ...candidate, matched: typed === "" ? [] : matched(candidate, typed) }));
  if (typed === "") return { count: answer.count, candidates: held };
  const kept = held.filter((candidate) => candidate.matched.length > 0).sort((a, b) => best(b) - best(a));
  return { count: answer.count > answer.candidates.length ? answer.count : kept.length, candidates: kept };
};

const like = (pattern, value) => value.includes(pattern.replaceAll("%", ""));
const stored = (held) => ({
  find: async (where) => held.filter((entity) => !("thread" in where) || entity.thread === where.thread),
  findAndCount: async (where, opts) => {
    const found = held.filter((entity) => like(where.slug.$like, entity.slug));
    return [found.slice(0, opts.limit), found.length];
  },
});

export const ctx = {
  thread: { id: "t1" },
  entities: {
    buffer: stored([
      { id: "b0", index: 0, thread: "t1", traits: ["LABELED"], trait: { LABELED: { name: "Octopuses" } } },
      { id: "b1", index: 1, thread: "t1", traits: ["LABELED"], trait: { LABELED: { name: "Cuttlefish" } } },
      { id: "b2", index: 4, thread: "t1", traits: ["LABELED"], trait: { LABELED: { name: "Octopus garden" } } },
      { id: "b9", index: 0, thread: "t2", traits: ["LABELED"], trait: { LABELED: { name: "elsewhere" } } },
    ]),
    mode: stored([
      { id: "m0", type: "teacher", slug: "chess", name: "Chess teacher", daemon: { slug: "runtime" } },
      { id: "m1", type: "teacher", slug: "dewey", name: "Dewey", daemon: { slug: "runtime" } },
      { id: "m2", type: "memo", slug: "memo", name: "Memo", daemon: { slug: "runtime" } },
    ]),
    note: stored([{ id: "n0", slug: "octopus-arms" }, { id: "n1", slug: "reading-list" }]),
    literal: stored(
      ["flamingo", "flamenco", "flame", "flambe", "heron"].map((slug, index) => ({
        id: `l${index}`,
        slug,
        trait: { LABELED: { name: slug.toUpperCase() } },
      })),
    ),
  },
  mode: {
    primer: new Vector()
      .open({ nature: "/tactics/harvest/archivist", valence: "how the archivist files" }, () => "")
      .open({ nature: "/tactics/voice", valence: "the voice the archivist writes in" }, () => ""),
    tools: new Vector().open({ nature: "/primer/load", valence: "load primers into the thread" }, () => ({})),
  },
};

if (import.meta.main) {
const ASKED = [["buffer", "oct"], ["buffer", "4"], ["mode", "che"], ["mode", "teacher/d"], ["note", "oct"], ["literal", "fla"], ["primer", "voi"], ["tool", "load"]];

for (const [completer, typed] of ASKED) {
  const answer = matching(await steer.dispatch.execute(candidates, { ...ctx, input: { typed } }, new Signal(completer)), typed);
  console.log(completer, JSON.stringify(typed), "faults", JSON.stringify(Candidates.faults(answer)));
  console.log(" count", answer.count);
  for (const candidate of answer.candidates) console.log(" ", JSON.stringify(candidate));
}
console.log("member", JSON.stringify(Candidates.faults({ count: 1, candidates: [{ candidate: "member", type: "side", value: "left", matched: [] }] })));
console.log("no id on an entity", JSON.stringify(Candidates.faults({ count: 1, candidates: [{ candidate: "entity", type: "mode", matched: [] }] }).length > 0));
}

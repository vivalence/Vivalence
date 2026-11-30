import * as shapes from "../schematics.js";
import { references } from "../fold.js";
import * as traits from "../traits/index.js";

export const matches = (entity, where) =>
  Object.entries(where).every(([key, wanted]) => {
    if (key === "$or") return wanted.some((one) => matches(entity, one));
    if (wanted === null || typeof wanted !== "object") return entity[key] === wanted;
    if (Object.hasOwn(wanted, "$like")) return typeof entity[key] === "string" && entity[key].includes(wanted.$like.replaceAll("%", ""));
    if (Object.hasOwn(wanted, "$in")) return wanted.$in.includes(entity[key]);
    if (Object.hasOwn(wanted, "$ne")) return (entity[key] ?? null) !== wanted.$ne;
    return entity[key] != null && matches(entity[key], wanted);
  });

export const store = (symbols) => {
  const literals = new Map();
  const notes = [];
  const daemon = { slug: "vega" };
  const vocabulary = symbols.map((symbol) => ({ ...symbol, daemon, literals: { isInitialized: () => false } }));

  const entity = (data) => {
    const linked = new Set();
    return {
      ...data,
      symbols: {
        add: (symbol) => linked.add(symbol),
        set: (list) => (linked.clear(), list.forEach((symbol) => linked.add(symbol))),
        isInitialized: () => true,
        getItems: () => [...linked],
        removeAll: () => linked.clear(),
      },
      get ontology() {
        return [...linked].map((symbol) => symbol.slug).find((slug) => Object.hasOwn(shapes.ONTOLOGIES, slug));
      },
      get uses() {
        return { getItems: () => references(this).map((slug) => literals.get(slug)).filter(Boolean), remove: () => {}, removeAll: () => {} };
      },
      get in() {
        return { getItems: () => [...literals.values()].filter((one) => references(one).includes(this.slug)), removeAll: () => {} };
      },
    };
  };

  const repository = (held, defined, base) => {
    const made = {
      ...base,
      find: async ({ search, ...where }) => held().filter((one) => matches(one, search ? { ...where, $or: made.search({ search }) } : where)),
      findOne: async (where) => held().find((one) => matches(one, where)) ?? null,
    };
    for (const trait of defined) Object.defineProperties(made, Object.getOwnPropertyDescriptors(trait.repository));
    return made;
  };

  const entities = {
    symbol: { find: async (where) => vocabulary.filter((symbol) => matches(symbol, where)) },
  };
  entities.literal = repository(() => [...literals.values()], traits.literal, {
    entities,
    em: { flush: async () => {}, remove: (literal) => literals.delete(literal.slug) },
    create: (data) => {
      const literal = entity(data);
      literals.set(literal.slug, literal);
      return literal;
    },
  });
  entities.note = repository(() => notes, traits.note, {
    entities,
    em: { flush: async () => {}, remove: (note) => notes.splice(notes.indexOf(note), 1) },
    create: (data) => {
      notes.push({ ...data, createdAt: notes.length });
      return notes.at(-1);
    },
  });

  return {
    entities,
    seed: (dataset) => {
      for (const data of dataset) {
        const literal = entities.literal.create({ slug: data.slug, daemon, traits: [...data.traits], trait: structuredClone(data.trait) });
        literal.symbols.set(data.symbols.map((named) => vocabulary.find((symbol) => symbol.slug === named.slug)));
      }
    },
  };
};

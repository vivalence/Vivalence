export const SAID = {
  LABELED: (held) => held.name,
  PLACED: (held) => `in ${held.layer} ← ${held.ref} at ${held.at} on ${held.track}`,
  JOINED: (held) => `joins ${held.joins.join(", ")}`,
  DECIDED: (held) => `over ${held.target}: ${Object.keys(held.trait).join(", ")}`,
  SEQUENCED: (held) => `${held.sections.flatMap((section) => section.decisions).length} decisions over ${held.subject}`,
};

export const through = (nature) => async (ctx) => {
  const literal = await ctx.call[nature]({ user: ctx.user, mode: ctx.mode, thread: ctx.thread, input: ctx.input });
  const said = Object.keys(SAID).filter((trait) => literal.traits.includes(trait)).map((trait) => SAID[trait](literal.trait[trait]));
  return {
    message: [`${literal.ontology} ${literal.slug}`, ...said].join(" · "),
    entities: { literal: [literal] },
    object: { slug: literal.slug, ontology: literal.ontology },
  };
};

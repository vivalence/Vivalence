import { v, Vector } from "@vivalence/typology";

export const note = new Vector()
  .open(
    {
      nature: "/note/find",
      valence:
        "Query this daemon's notes, the note repository's find(where, options). " +
        "Returns { note: [{ id, slug, traits, trait }], total }.",
      input: v
        .object({
          where: v.primitives.orm.Where.default({}),
          options: v.primitives.orm.Options.default({}),
        })
        .example({ where: { traits: "RETAINED" }, options: { limit: 20 } }),
    },
    async (ctx) => {
      const [found, total] = await ctx.entities.note.findAndCount(
        ctx.input.where,
        ctx.input.options,
      );
      return { note: found, total };
    },
  )
  .open(
    {
      nature: "/note/update",
      valence:
        "Write this daemon's notes, the note repository's update(where, data): every note " +
        "the where matches takes the data. Find them first. " +
        "Returns { message, note: [{ id, slug, traits, trait }] }.",
      input: v
        .object({ where: v.primitives.orm.Where, data: v.primitives.orm.Data })
        .example({
          where: { slug: "assessment" },
          data: { trait: { LABELED: { name: "On flamingos" } } },
        }),
    },
    async (ctx) => {
      const updated = await ctx.entities.note.update(ctx.input.where, ctx.input.data);
      return { message: `updated ${updated.length} notes`, note: updated };
    },
  );

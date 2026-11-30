import { Twitch } from "@vivalence/typology";
import { references } from "./fold.js";

export const twitch = new Twitch();

for (const op of ["create", "update"]) {
  twitch.open(`/after/literal/${op}`, async (ctx) => {
    const literal = await ctx.entities.literal.findOneOrFail({ id: ctx.input.entity.id }, { populate: ["uses"] });
    const slugs = [...new Set(references(literal))];
    const used = slugs.length ? await ctx.entities.literal.find({ slug: { $in: slugs } }) : [];
    if (used.length === literal.uses.count() && used.every((one) => literal.uses.contains(one))) return;
    literal.uses.set(used);
    await ctx.entities.literal.em.flush();
  });
}

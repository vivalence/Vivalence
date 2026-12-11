import { v } from "../v.js";

export const Where = v
  .record(v.string(), v.unknown())
  .desc(
    "MikroORM filter over an entity's columns and relations; operators $eq $ne $in $nin " +
      "$like $gt $gte $lt $lte $and $or $not",
  )
  .example({ slug: "assessment" });

export const Data = v
  .record(v.string(), v.unknown())
  .desc("the columns to write, as the repository's update(where, data) takes them")
  .example({ trait: { LABELED: { name: "On flamingos" } } });

export const Options = v
  .object({
    limit: v.integer({ minimum: 1, maximum: 50 }).default(12).desc("entities per page"),
    offset: v.integer({ minimum: 0 }).default(0).desc("entities to skip"),
    orderBy: v
      .record(v.string(), v.enum(["ASC", "DESC"]))
      .optional()
      .desc("sort by column")
      .example({ updatedAt: "DESC" }),
  })
  .desc("MikroORM find options, the second argument of a repository's find");

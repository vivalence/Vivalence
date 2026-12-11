import { v } from "../v.js";

export const Directed = v.object({
  actor: v
    .string()
    .optional()
    .desc('The actor\'s thread it directs. Example: "01a1b609-5607-741b-98df-9899bdc62e02"'),
});

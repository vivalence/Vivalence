import { v } from "../v.js";
import { Selector, Speech, Tier } from "../primitives/hallucination.js";
import { Primed } from "./primed.js";

export const Conversational = v.object({
  language: v.array(v.string()).default([]),
  hear: v.object({ ...Selector }).default({}),
  speak: v
    .object({
      ...Selector,
      settings: Speech.Settings.optional(),
    })
    .default({}),
  call: v.object({ ...Selector }).default({}),
  actor: v
    .object({
      ...Selector,
      tier: Tier.default("actor").optional().desc('The actor\'s model tier. Example: "actor"'),
      window: v
        .integer({ minimum: 2, maximum: 200 })
        .default(15)
        .optional()
        .desc("The latest turns the actor is handed whole; a mode compacts the older. Example: 15"),
      primed: Primed.default({}).optional().desc("The primer sections her thread is born with."),
    })
    .default({})
    .desc('Who speaks in a conversation: her model, and her window. Example: { provider: "groq" }'),
  director: v
    .object({
      ...Selector,
      tier: Tier.default("director").optional().desc('The director\'s model tier. Example: "director"'),
    })
    .default({})
    .desc('Who directs a conversation: its model. Example: { id: "openai/gpt-6.1-sol" }'),
  harmonize: v
    .object({
      window: v.integer({ minimum: 1 }).optional(),
      tolerance: v.number({ minimum: 0, maximum: 1 }).optional(),
      tail: v.integer({ minimum: 1 }).optional(),
    })
    .optional(),
  polish: v
    .object({
      ...Selector,
      engaged: v.boolean().default(false).optional(),
      deadline: v
        .integer({ minimum: 1 })
        .default(3000)
        .optional()
        .desc("The milliseconds a repair may take; later, the words stay as heard. Example: 3000"),
    })
    .default({})
    .desc('The model that repairs a dictation, whether it runs, and how long it may take. Example: { id: "google/gemini-3.5-flash-lite", engaged: true }'),
});

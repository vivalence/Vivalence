import { aperture as domain } from "../../../../domain/vega/aperture/index.js";

export const answered = (input, effect) => async (ctx) => {
  try {
    const faults = [...input.errors(ctx.input)];
    if (faults.length) {
      throw new ctx.domain.Refusal(`[vega] the input: ${faults.map((fault) => `${fault.instancePath} ${fault.message}`).join("; ")}`);
    }
    return { refused: null, answer: await effect(ctx) };
  } catch (error) {
    if (error instanceof ctx.domain.Refusal) return { refused: error.message };
    throw error;
  }
};

export const handed = (nature) => async (ctx) => {
  try {
    const caller = { user: ctx.user, mode: ctx.mode, input: ctx.input };
    return { refused: null, answer: await ctx.call[nature](caller) };
  } catch (error) {
    if (error instanceof ctx.domain.Refusal) return { refused: error.message };
    throw error;
  }
};

export const handing = (aperture, natures) => {
  for (const nature of natures) {
    const found = [...domain.trie].find(([pattern]) => `/${pattern.nature}` === nature);
    if (!found) throw new Error(`[vega] the domain opens no ${nature} to hand on`);
    const [pattern] = found;
    aperture.open({ nature, valence: `The domain's ${nature}: ${pattern.valence}`, input: pattern.input }, handed(nature));
  }
  return aperture;
};

import { traits } from "@vivalence/typology";
import * as shapes from "../../schematics.js";
import { Refusal } from "../../refusal.js";
import { checked } from "../literal/checked.js";

export const MARKED = traits.define("MARKED", {
  schematic: shapes.MARKED,
  repository: {
    async mark(input, mode) {
      checked(shapes.INPUTS.mark, input, "a mark");
      const literal = await this.entities.literal.named(input.asset);
      if (literal.ontology !== "asset") throw new Refusal(`[vega] "${input.asset}" is a ${literal.ontology} — a mark is a note on an asset`);
      const slug = `mark.${input.asset}.${input.at}`;
      const held = await this.findOne({ slug, trait: { MARKED: { $ne: null } } });
      if (held) {
        held.trait = { ...held.trait, MARKED: { at: input.at, text: input.text } };
        await this.em.flush();
        return held;
      }
      const note = this.create({
        daemon: literal.daemon,
        mode: mode ? mode.id : literal.mode,
        literal,
        slug,
        traits: ["MARKED"],
        trait: { MARKED: { at: input.at, text: input.text } },
      });
      await this.em.flush();
      return note;
    },

    async unmark(input) {
      checked(shapes.INPUTS.unmark, input, "an unmark");
      const note = await this.findOne({ slug: input.slug, trait: { MARKED: { $ne: null } } });
      if (!note) throw new Refusal(`[vega] no mark "${input.slug}"`);
      this.em.remove(note);
      await this.em.flush();
      return { unmarked: input.slug };
    },
  },
});

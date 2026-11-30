import { traits } from "@vivalence/typology";
import * as shapes from "../../schematics.js";
import * as pure from "../../fold.js";
import { Refusal } from "../../refusal.js";
import { checked } from "./checked.js";

export const SEQUENCED = traits.define("SEQUENCED", {
  schematic: shapes.SEQUENCED,
  repository: {
    async cut(input, mode) {
      checked(shapes.INPUTS.cut, input, "a cut");
      const cut = await this.findOne({ slug: input.slug });
      const was = cut ? cut.trait.SEQUENCED : { sections: [], off: [] };
      const next = { subject: input.subject, sections: input.sections ?? was.sections, off: input.off ?? was.off };
      if ((await this.named(next.subject)).ontology !== "asset") throw new Refusal(`[vega] "${next.subject}" is no asset — a cut renders an asset`);
      const decisions = next.sections.flatMap((section) => section.decisions);
      if (new Set(decisions).size !== decisions.length) throw new Refusal(`[vega] a decision is sequenced once in "${input.slug}"`);
      for (const decision of decisions) if ((await this.named(decision)).ontology !== "decision") throw new Refusal(`[vega] "${decision}" is no decision`);
      const stray = next.off.filter((decision) => !decisions.includes(decision));
      if (stray.length) throw new Refusal(`[vega] ${stray.join(", ")} held off but not sequenced in "${input.slug}"`);
      return this.over(
        {
          ontology: "cut",
          slug: input.slug,
          traits: [...(input.name ? ["LABELED"] : []), "SEQUENCED"],
          trait: { ...(input.name && { LABELED: { name: input.name } }), SEQUENCED: next },
        },
        mode,
      );
    },

    async touches(input) {
      checked(shapes.INPUTS.touches, input, "a touches");
      if ((await this.named(input.asset)).ontology !== "asset") throw new Refusal(`[vega] "${input.asset}" is no asset — touches is asked of an asset`);
      if ((await this.named(input.cut)).ontology !== "cut") throw new Refusal(`[vega] "${input.cut}" is no cut — a lens is a cut`);
      return pure.touches(await this.world(), input, input.asset);
    },
  },
});

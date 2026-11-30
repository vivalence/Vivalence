import { traits } from "@vivalence/typology";
import * as shapes from "../../schematics.js";
import { checked } from "../literal/checked.js";

export const TAKEN = traits.define("TAKEN", {
  schematic: shapes.TAKEN,
  repository: {
    taken(stamp) {
      return this.findOne({ slug: `take.${stamp}`, trait: { TAKEN: { $ne: null } } });
    },

    async takes() {
      const notes = await this.find({ trait: { TAKEN: { $ne: null } } }, { populate: ["literal"], orderBy: { createdAt: "asc" } });
      return notes.map((note) => ({ asset: note.literal.slug, ...note.trait.TAKEN }));
    },

    async take(data, mode) {
      const { literal, ...taken } = data;
      checked(shapes.TAKEN, taken, `the take of "${literal.slug}"`);
      const held = await this.taken(taken.stamp);
      if (held) return held;
      const note = this.create({
        daemon: literal.daemon,
        mode: mode ? mode.id : literal.mode,
        literal,
        slug: `take.${taken.stamp}`,
        traits: ["TAKEN"],
        trait: { TAKEN: structuredClone(taken) },
      });
      await this.em.flush();
      return note;
    },
  },
});

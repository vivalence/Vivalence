import { traits } from "@vivalence/typology";
import * as shapes from "../../schematics.js";
import * as pure from "../../fold.js";
import { Refusal } from "../../refusal.js";
import { checked } from "./checked.js";

export const DECIDED = traits.define("DECIDED", {
  schematic: shapes.DECIDED,
  repository: {
    anchored(words, input) {
      const moved = ["layer", "name", "ref"].filter((field) =>
        Object.hasOwn(input.trait, "PLACED") && Object.hasOwn(input.trait.PLACED, field)
      );
      if (!moved.length) return;
      throw new Refusal(
        `[vega] a ${words} over "${input.target}" replaces its ${moved.join(", ")} — ` +
          "a use keeps its layer, its name and its ref",
      );
    },

    async decision(input, mode) {
      checked(shapes.INPUTS.decision, input, "a decision");
      const target = await this.named(input.target);
      this.anchored("decision", input);
      if (target.ontology !== "asset" && target.ontology !== "use") {
        throw new Refusal(
          `[vega] "${input.target}" is a ${target.ontology} — ` +
            "a decision speaks over an asset or a use",
        );
      }
      for (const [trait, fields] of Object.entries(input.trait)) {
        if (!target.traits.includes(trait)) {
          throw new Refusal(
            `[vega] "${input.target}" carries no ${trait} — ` +
              "a decision replaces fields of a trait its target holds",
          );
        }
        checked(
          shapes.TRAITS[trait],
          { ...target.trait[trait], ...fields },
          `${trait} decided over "${input.target}"`,
        );
      }
      if (Object.hasOwn(input.trait, "PLACED")) {
        const world = await this.world();
        const held = world[input.target];
        const PLACED = { ...held.trait.PLACED, ...input.trait.PLACED };
        this.placeable(world, { ...held, trait: { ...held.trait, PLACED } });
      }
      return this.over(
        {
          ontology: "decision",
          slug: input.slug,
          traits: [
            ...(input.name ? ["LABELED"] : []),
            "DECIDED",
            ...(input.notes ? ["ANNOTATED"] : []),
          ],
          trait: {
            ...(input.name && { LABELED: { name: input.name } }),
            DECIDED: { target: input.target, trait: input.trait },
            ...(input.notes && { ANNOTATED: { notes: input.notes } }),
          },
        },
        mode,
      );
    },

    async save(input, mode) {
      checked(shapes.INPUTS.save, input, "a save");
      await this.named(input.target);
      if (input.cut && (await this.named(input.cut)).ontology !== "cut") {
        throw new Refusal(`[vega] "${input.cut}" is no cut — a lens is a cut`);
      }
      this.anchored("save", input);
      const literals = await this.world();
      const stray = Object.keys(input.trait)
        .filter((trait) => !literals[input.target].traits.includes(trait));
      if (stray.length) {
        throw new Refusal(
          `[vega] "${input.target}" carries no ${stray.join(", ")} — ` +
            "a save writes fields of a trait its target holds",
        );
      }
      const planned = pure
        .owned(literals, input, input.target, input.trait)
        .map(([slug, trait]) => {
          const held = slug === input.target
            ? literals[slug].trait
            : literals[slug].trait.DECIDED.trait;
          const merged = Object.fromEntries(
            Object.entries(trait).map(([name, fields]) => [
              name,
              Object.fromEntries(
                Object.entries({ ...held[name], ...structuredClone(fields) })
                  .filter(([, value]) => value !== null),
              ),
            ]),
          );
          if (slug !== input.target) return { slug, trait: { ...held, ...merged } };
          if (!Object.hasOwn(merged, "PLACED")) return { slug, trait: merged };
          return { slug, trait: { ...merged, PLACED: pure.bare(merged.PLACED) } };
        })
        .toSorted((one, other) =>
          Number(one.slug === input.target) - Number(other.slug === input.target)
        );

      const trial = structuredClone(literals);
      for (const one of planned) {
        if (one.slug === input.target) Object.assign(trial[one.slug].trait, one.trait);
        else trial[one.slug].trait.DECIDED.trait = one.trait;
        for (const [name, fields] of Object.entries(one.trait)) {
          if (!Object.hasOwn(shapes.TRAITS, name)) continue;
          checked(
            shapes.TRAITS[name],
            { ...literals[input.target].trait[name], ...fields },
            `${name} of "${input.target}" written at "${one.slug}"`,
          );
        }
      }
      const folded = pure.fold(trial, input);
      for (const name of Object.keys(input.trait)) {
        if (!Object.hasOwn(shapes.TRAITS, name)) continue;
        const words = `${name} of "${input.target}"`;
        checked(shapes.TRAITS[name], folded[input.target].trait[name], words);
      }
      if (Object.hasOwn(input.trait, "PLACED")) this.placeable(folded, folded[input.target]);

      const written = [];
      for (const one of planned) {
        if (one.slug === input.target) {
          const ontology = literals[one.slug].ontology;
          const traits = Object.keys(one.trait);
          const literal = { ontology, slug: one.slug, traits, trait: one.trait };
          written.push(await this.over(literal, mode));
        } else {
          const trait = { DECIDED: { target: input.target, trait: one.trait } };
          const decision = { ontology: "decision", slug: one.slug, traits: ["DECIDED"], trait };
          written.push(await this.over(decision, mode));
        }
      }
      return written;
    },
  },
});

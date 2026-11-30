import { traits } from "@vivalence/typology";
import * as shapes from "../../schematics.js";
import * as pure from "../../fold.js";
import { GENERATORS, OPS } from "../../generators/index.js";
import { Refusal } from "../../refusal.js";
import { checked } from "./checked.js";

export const PLACED = traits.define("PLACED", {
  schematic: shapes.PLACED,
  repository: {
    get card() {
      return {
        fields: ["slug", "ontology", "traits"],
        populate: [],
        project: (literal) => ({
          slug: literal.slug,
          ontology: literal.ontology,
          name: literal.trait.LABELED?.name ?? literal.slug,
          ...(literal.ontology === "asset" && { recipe: pure.recipe(literal) }),
          ...(literal.trait.PLACED && { layer: literal.trait.PLACED.layer, ref: literal.trait.PLACED.ref }),
        }),
      };
    },

    search(query) {
      const like = `%${query.search}%`;
      return [{ slug: { $like: like } }, { trait: { LABELED: { name: { $like: like } } } }];
    },

    async named(slug) {
      const found = await this.findOne({ slug });
      if (!found) throw new Refusal(`[vega] no literal named "${slug}"`);
      return found;
    },

    async vocabulary(slugs) {
      const found = await this.entities.symbol.find({ slug: { $in: slugs } });
      const missing = slugs.filter((slug) => !found.some((symbol) => symbol.slug === slug));
      if (missing.length) throw new Refusal(`[vega] no symbol ${missing.join(", ")} — the vocabulary is what the topologies ship`);
      return found;
    },

    async world() {
      const literals = await this.find({});
      return Object.fromEntries(
        literals.map((literal) => [
          literal.slug,
          { slug: literal.slug, ontology: literal.ontology, traits: [...literal.traits], trait: structuredClone(literal.trait) },
        ]),
      );
    },

    async made(data, mode) {
      const declared = shapes.ONTOLOGIES[data.ontology];
      const stray = data.traits.filter((trait) => !declared.traits.includes(trait));
      if (stray.length) throw new Refusal(`[vega] a ${data.ontology} carries no ${stray.join(", ")} — its traits are ${declared.traits.join(", ")}`);
      if (data.traits.filter((trait) => shapes.RECIPES.includes(trait)).length > 1) throw new Refusal(`[vega] "${data.slug}" carries two recipes — an asset is made one way`);
      for (const trait of data.traits.filter((trait) => Object.hasOwn(shapes.TRAITS, trait))) checked(shapes.TRAITS[trait], data.trait[trait], `${trait} on "${data.slug}"`);
      const symbols = await this.vocabulary([data.ontology, ...data.symbols]);
      const root = symbols.find((symbol) => symbol.slug === data.ontology);
      const literal = this.create({ slug: data.slug, mode: mode ? mode.id : root.mode, daemon: root.daemon, traits: data.traits, trait: data.trait });
      for (const symbol of symbols) literal.symbols.add(symbol);
      return literal;
    },

    async mint(data, mode) {
      const literal = await this.made(data, mode);
      await this.em.flush();
      return literal;
    },

    async over(data, mode) {
      const literal = await this.findOne({ slug: data.slug });
      if (!literal) {
        const traits = [...new Set(["LABELED", ...data.traits])];
        return this.mint({ ...data, traits, trait: { LABELED: { name: data.slug }, ...data.trait }, symbols: data.symbols ?? [] }, mode);
      }
      if (literal.ontology !== data.ontology) throw new Refusal(`[vega] "${data.slug}" is a ${literal.ontology}, not a ${data.ontology}`);
      for (const trait of data.traits.filter((trait) => Object.hasOwn(shapes.TRAITS, trait))) checked(shapes.TRAITS[trait], data.trait[trait], `${trait} on "${data.slug}"`);
      const recast = data.traits.some((trait) => shapes.RECIPES.includes(trait));
      const kept = literal.traits.filter((trait) => !recast || !shapes.RECIPES.includes(trait));
      literal.traits = [...new Set([...kept, ...data.traits])];
      literal.trait = { ...Object.fromEntries(kept.map((trait) => [trait, literal.trait[trait]])), ...data.trait };
      if (data.symbols) {
        if (!literal.symbols.isInitialized()) await literal.symbols.init();
        literal.symbols.set(await this.vocabulary([data.ontology, ...data.symbols]));
      }
      await this.em.flush();
      return literal;
    },

    async asset(input, mode) {
      checked(shapes.INPUTS.asset, input, "an asset");
      const recipes = Object.entries({
        SOURCED: input.sourced,
        HALLUCINATED: input.hallucinated,
        PARAMETRIC: input.parametric,
        GRAPHED: input.graphed,
        FRAMED: input.framed,
      }).filter(([, payload]) => payload !== undefined);
      if (recipes.length > 1) throw new Refusal(`[vega] "${input.slug}" names ${recipes.map(([trait]) => trait).join(" and ")} — an asset is made one way`);
      if (!recipes.length && !(await this.findOne({ slug: input.slug }))) {
        throw new Refusal(`[vega] "${input.slug}" names no recipe — a new asset is sourced, hallucinated, parametric, graphed or framed`);
      }
      if (input.parametric) {
        const made = { ...GENERATORS, ...OPS }[input.parametric.generator];
        if (!made) throw new Refusal(`[vega] no generator "${input.parametric.generator}" — one of ${Object.keys({ ...GENERATORS, ...OPS }).join(", ")}`);
        checked(made.input, input.parametric.params, `params of ${input.parametric.generator} on "${input.slug}"`);
      }
      return this.over(
        {
          ontology: "asset",
          slug: input.slug,
          traits: [...(input.name ? ["LABELED"] : []), ...recipes.map(([trait]) => trait)],
          trait: { ...(input.name && { LABELED: { name: input.name } }), ...structuredClone(Object.fromEntries(recipes)) },
          symbols: input.symbols,
        },
        mode,
      );
    },

    placeable(world, use) {
      const held = use.trait.PLACED;
      const trial = { ...world, [use.slug]: use };
      const siblings = new Map(pure.uses(trial, held.layer).map((one) => [one.trait.PLACED.name, one.trait.PLACED]));
      if (held.from && (held.from.use === held.name || !siblings.has(held.from.use))) {
        throw new Refusal(`[vega] "${use.slug}" is counted from "${held.from.use}" — from names another use of "${held.layer}"`);
      }
      if (!held.from && held.at < 0) throw new Refusal(`[vega] "${use.slug}" starts at ${held.at} — a use with no from starts at frame 0 or later`);
      const counted = [held.name];
      for (let step = siblings.get(held.from && held.from.use); step; step = step.from && siblings.get(step.from.use)) {
        if (counted.includes(step.name)) throw new Refusal(`[vega] "${use.slug}" is counted from itself: ${[...counted, step.name].join(" from ")}`);
        counted.push(step.name);
      }
      const early = pure.timed(trial, held.layer).filter((one) => one.at < 0);
      if (early.length) throw new Refusal(`[vega] ${early.map((one) => `"${one.use}"`).join(", ")} would start before the first frame of "${held.layer}"`);
      const ref = world[held.ref];
      const op = ref.traits.includes("PARAMETRIC") && Object.hasOwn(OPS, ref.trait.PARAMETRIC.generator);
      if (held.params && !op) throw new Refusal(`[vega] "${held.ref}" is no op — only an op's use takes params`);
      if (held.params) {
        const made = OPS[ref.trait.PARAMETRIC.generator];
        checked(made.input, made.input.fill({ ...ref.trait.PARAMETRIC.params, ...held.params }), `params of "${use.slug}"`);
      }
      const keyable = [...shapes.KEYED, ...(op ? Object.keys(OPS[ref.trait.PARAMETRIC.generator].input.properties).map((name) => `params.${name}`) : [])];
      const stray = Object.keys(pure.placed(use).keys).filter((name) => !keyable.includes(name));
      if (stray.length) throw new Refusal(`[vega] "${use.slug}" keys ${stray.join(", ")} — a key names one of ${keyable.join(", ")}`);
      return use;
    },

    async use(input, mode) {
      checked(shapes.INPUTS.use, input, "a use");
      const { joins, symbols, ...given } = input;
      const layer = await this.named(given.layer);
      if (!layer.traits.includes("FRAMED")) throw new Refusal(`[vega] cannot use an asset in "${layer.slug}" — only a FRAMED asset has an interior`);
      const ref = await this.named(given.ref);
      if (ref.ontology !== "asset") throw new Refusal(`[vega] "${given.ref}" is a ${ref.ontology} — a use uses an asset`);
      const world = await this.world();
      if ([...pure.reach(world, ref.slug)].includes(layer.slug)) throw new Refusal(`[vega] "${ref.slug}" already reaches "${layer.slug}" — using it there would eat itself`);
      const op = ref.traits.includes("PARAMETRIC") && Object.hasOwn(OPS, ref.trait.PARAMETRIC.generator);
      if (op && !joins) throw new Refusal(`[vega] "${ref.slug}" is an op — its use names the siblings it joins`);
      if (!op && joins) throw new Refusal(`[vega] "${ref.slug}" is no op — only an op's use joins`);
      if (op) checked(OPS[ref.trait.PARAMETRIC.generator].joins, joins, `joins of "${given.name}"`);
      const held = new Set(pure.uses(world, layer.slug).map((use) => use.trait.PLACED.name));
      const loose = (op ? joins : []).filter((name) => name === given.name || !held.has(name));
      if (loose.length) throw new Refusal(`[vega] "${given.name}" joins ${loose.join(", ")} — an op joins other uses of "${layer.slug}"`);
      const slug = `${given.layer}.${given.name}`;
      const trait = { PLACED: pure.bare(structuredClone(given)), ...(joins && { JOINED: { joins: [...joins] } }) };
      this.placeable(world, { slug, ontology: "use", traits: ["PLACED", ...(joins ? ["JOINED"] : [])], trait });
      return this.over({ ontology: "use", slug, traits: ["PLACED", ...(joins ? ["JOINED"] : [])], trait, symbols }, mode);
    },

    async move(input) {
      checked(shapes.INPUTS.move, input, "a move");
      const { slug, ...to } = input;
      const use = await this.named(slug);
      if (use.ontology !== "use") throw new Refusal(`[vega] "${slug}" is a ${use.ontology} — only a use moves`);
      const held = pure.bare(Object.fromEntries(Object.entries({ ...use.trait.PLACED, ...structuredClone(to) }).filter(([, value]) => value !== null)));
      checked(shapes.PLACED, held, `PLACED of "${slug}"`);
      this.placeable(await this.world(), { slug, ontology: use.ontology, traits: use.traits, trait: { ...use.trait, PLACED: held } });
      use.trait = { ...use.trait, PLACED: held };
      await this.em.flush();
      return use;
    },

    async split(input, mode) {
      checked(shapes.INPUTS.split, input, "a split");
      const use = await this.named(input.slug);
      if (use.ontology !== "use") throw new Refusal(`[vega] "${input.slug}" is a ${use.ontology} — only a use is split`);
      if (use.traits.includes("JOINED")) throw new Refusal(`[vega] "${input.slug}" is an op's use — an op is placed again, never split`);
      const world = await this.world();
      const held = pure.placed(world[use.slug]);
      const timed = new Map(pure.timed(world, held.layer).map((one) => [one.use, one]));
      const whole = timed.get(use.slug);
      const first = input.at - whole.at;
      const played = Math.round(first * held.speed);
      if (first < 1 || played < 1 || played >= held.span.duration) {
        throw new Refusal(
          `[vega] "${input.slug}" splits only after its first frame and before its last — ` +
            `between ${whole.at + 1} and ${whole.at + whole.duration - 1}`,
        );
      }
      const names = new Set(pure.uses(world, held.layer).map((one) => one.trait.PLACED.name));
      const name = `${held.ref}.${[...Array(names.size + 1).keys()].find((number) => !names.has(`${held.ref}.${number}`))}`;
      const straddled = new Map(
        pure.uses(world, held.layer)
          .filter((one) => one.traits.includes("JOINED"))
          .filter((op) => op.trait.JOINED.joins.includes(held.name))
          .filter((op) => timed.get(op.slug).at < input.at)
          .filter((op) => input.at < timed.get(op.slug).at + timed.get(op.slug).duration)
          .map((op) => [
            op.slug,
            op.trait.JOINED.joins.flatMap((one) => (one === held.name ? [one, name] : [one])),
          ]),
      );
      for (const [slug, joins] of straddled) {
        const generator = world[world[slug].trait.PLACED.ref].trait.PARAMETRIC.generator;
        if ([...OPS[generator].joins.errors(joins)].length) {
          throw new Refusal(
            `[vega] "${slug}" plays across frame ${input.at} and holds "${held.name}" — ` +
              `a ${generator} cannot hold both halves; move it off the split first`,
          );
        }
      }
      const spans = held.reversed
        ? [{ start: held.span.start + held.span.duration - played, duration: played }, { start: held.span.start, duration: held.span.duration - played }]
        : [{ start: held.span.start, duration: played }, { start: held.span.start + played, duration: held.span.duration - played }];
      const keyed = Object.entries(held.keys).filter(([, keys]) => keys.length);
      const earlier = keyed.map(([key, keys]) => [key, [...keys.filter((one) => one.at < first), { at: first, value: pure.keyed(held.keys, key, first, 0) }]]);
      const later = keyed.map(([key, keys]) => [
        key,
        [{ at: 0, value: pure.keyed(held.keys, key, first, 0) }, ...keys.filter((one) => one.at > first).map((one) => ({ at: one.at - first, value: one.value }))],
      ]);
      const rest = pure.bare({ ...structuredClone(use.trait.PLACED), name, span: spans[1], from: { use: held.name, edge: "end" }, at: 0, keys: Object.fromEntries(later) });
      if (!use.symbols.isInitialized()) await use.symbols.init();
      const marks = use.symbols.getItems().map((symbol) => symbol.slug).filter((slug) => slug !== use.ontology);
      const made = await this.made(
        {
          ontology: "use",
          slug: `${held.layer}.${name}`,
          traits: ["LABELED", "PLACED"],
          trait: { LABELED: { name }, PLACED: rest },
          symbols: marks,
        },
        mode,
      );
      for (const sibling of pure.uses(world, held.layer).filter((one) => one.slug !== use.slug)) {
        const placed = sibling.trait.PLACED;
        const after = timed.get(sibling.slug).at >= input.at;
        const rides = placed.from && placed.from.use === held.name && placed.from.edge === "start" && after;
        const follows = placed.from && placed.from.use === held.name && placed.from.edge === "end";
        const joins = sibling.traits.includes("JOINED") && sibling.trait.JOINED.joins.includes(held.name) && after;
        const straddles = straddled.has(sibling.slug);
        if (!rides && !follows && !joins && !straddles) continue;
        const entity = await this.named(sibling.slug);
        entity.trait = {
          ...entity.trait,
          PLACED: {
            ...placed,
            ...(rides && { from: { use: name, edge: "start" }, at: timed.get(sibling.slug).at - input.at }),
            ...(follows && { from: { use: name, edge: "end" } }),
          },
          ...(joins && { JOINED: { joins: sibling.trait.JOINED.joins.map((joined) => (joined === held.name ? name : joined)) } }),
          ...(straddles && { JOINED: { joins: straddled.get(sibling.slug) } }),
        };
      }
      const PLACED = { ...structuredClone(use.trait.PLACED), span: spans[0], keys: Object.fromEntries(earlier) };
      use.trait = { ...use.trait, PLACED: pure.bare(PLACED) };
      await this.em.flush();
      return made;
    },

    async retime(input) {
      checked(shapes.INPUTS.retime, input, "a retime");
      const layer = await this.named(input.layer);
      if (!layer.traits.includes("FRAMED")) throw new Refusal(`[vega] "${input.layer}" is no FRAMED asset — only a frame has a rate`);
      const was = layer.trait.FRAMED.rate;
      const counted = (frames) => Math.round((frames * input.rate) / was);
      const recounted = (held) => ({
        ...held,
        ...(Object.hasOwn(held, "at") && { at: counted(held.at) }),
        ...(held.span && {
          span: { start: counted(held.span.start), duration: Math.max(1, counted(held.span.duration)) },
        }),
        ...(held.keys && {
          keys: Object.fromEntries(
            Object.entries(held.keys)
              .map(([key, keys]) => [key, keys.map((one) => ({ at: counted(one.at), value: one.value }))]),
          ),
        }),
      });
      const uses = await this.find({ trait: { PLACED: { layer: layer.slug } } });
      for (const use of uses) use.trait = { ...use.trait, PLACED: recounted(use.trait.PLACED) };
      const slugs = new Set(uses.map((use) => use.slug));
      for (const decision of await this.find({ trait: { DECIDED: { $ne: null } } })) {
        const decided = decision.trait.DECIDED;
        if (!slugs.has(decided.target) || !decided.trait.PLACED) continue;
        decision.trait = {
          ...decision.trait,
          DECIDED: {
            ...decided,
            trait: { ...decided.trait, PLACED: recounted(decided.trait.PLACED) },
          },
        };
      }
      layer.trait = { ...layer.trait, FRAMED: { ...layer.trait.FRAMED, rate: input.rate } };
      await this.em.flush();
      return layer;
    },

    async retract(input) {
      checked(shapes.INPUTS.retract, input, "a retract");
      const world = await this.world();
      const missing = input.slugs.filter((slug) => !Object.hasOwn(world, slug));
      if (missing.length) throw new Refusal(`[vega] no literal named "${missing.join('", "')}"`);
      const clips = input.slugs.map((slug) => world[slug]).filter((one) => one.ontology === "use");
      const joined = Object.values(world)
        .filter((one) => one.traits.includes("JOINED") && !input.slugs.includes(one.slug))
        .filter((op) => clips.some((clip) => clip.trait.PLACED.layer === op.trait.PLACED.layer && op.trait.JOINED.joins.includes(clip.trait.PLACED.name)))
        .map((op) => op.slug);
      const taken = [...input.slugs, ...joined];
      for (const slug of taken) {
        const holding = Object.values(world).filter((one) => !taken.includes(one.slug) && pure.references(one).includes(slug));
        if (holding.length) throw new Refusal(`[vega] "${slug}" is still named by ${holding.map((one) => one.slug).join(", ")} — retract those too, or none`);
      }
      const literals = await this.find({ slug: { $in: taken } }, { populate: ["uses", "in", "symbols"] });
      for (const literal of literals) {
        for (const holder of literal.in.getItems()) holder.uses.remove(literal);
        literal.uses.removeAll();
        literal.in.removeAll();
        for (const symbol of literal.symbols.getItems()) if (symbol.literals.isInitialized()) symbol.literals.removeWithoutPropagation(literal);
        literal.symbols.removeAll();
      }
      await this.em.flush();
      for (const literal of literals) this.em.remove(literal);
      await this.em.flush();
      return { retracted: literals.map((literal) => literal.slug), joined };
    },

    async matching(input) {
      checked(shapes.INPUTS.search, input, "a search");
      const found = await this.find({ search: input.text });
      return found.map((literal) => ({ slug: literal.slug, ontology: literal.ontology, traits: [...literal.traits], trait: structuredClone(literal.trait) }));
    },

    async tree() {
      return pure.tree(await this.world());
    },

    async plan(input) {
      checked(shapes.INPUTS.plan, input, "a plan");
      if ((await this.named(input.asset)).ontology !== "asset") throw new Refusal(`[vega] "${input.asset}" is no asset — a plan is asked of an asset`);
      if (input.cut && (await this.named(input.cut)).ontology !== "cut") throw new Refusal(`[vega] "${input.cut}" is no cut — a lens is a cut`);
      return pure.plan(pure.fold(await this.world(), input), await this.entities.note.takes(), input.asset);
    },
  },
});

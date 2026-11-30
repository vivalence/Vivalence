import { belt, soma, Vector } from "@vivalence/typology";

export const stream = async (mode, terminal, parts) => {
  let turn = null;
  for await (const packet of mode.harness.dialogue.stream({ thread: terminal.thread.id, terminal: terminal.id, turn: crypto.randomUUID(), parts })) {
    turn = soma.pour(turn, packet);
    await terminal.client.runtime.entities.turn.merge({ ...turn, thread: terminal.thread.id, mode: mode.id });
  }
};

const UNSERVED = { TOOLED: [], PRIMED: [] };

export const mounted = (thread) =>
  thread !== null && thread.mode !== null && thread.mode.implements("HARNESS") && "harness" in thread.mode.metadata;

const seated = (strip, reference) =>
  belt.reference
    .natures(reference)
    .reduce((node, nature) => (node !== null && nature in node.branches ? node.branches[nature] : null), strip);

const listed = (strip, reference, carried = "eager") =>
  Object.entries(strip.branches).flatMap(([nature, child]) => {
    const signed = child.effect !== undefined ? child.effect : child.meta !== undefined ? child.meta : {};
    const load = signed.load === undefined ? carried : signed.load;
    if (Object.keys(child.branches).length > 0) return listed(child, `${reference}/${nature}`, load);
    return child.effect === undefined ? [] : [{ reference: `${reference}/${nature}`, valence: signed.valence, load }];
  });

const own = (mode, strip) => {
  const held = seated(strip, mode.reference.absolute);
  return held === null ? [] : listed(held, mode.reference.absolute);
};

export const index = (modes) => {
  const held = modes.filter((mode) => "harness" in mode.metadata);
  return {
    TOOLED: held.flatMap((mode) => own(mode, mode.metadata.harness.tools)),
    PRIMED: held.flatMap((mode) => own(mode, mode.metadata.harness.primer)),
  };
};

export const served = (thread, modes) => {
  if (!mounted(thread)) return UNSERVED;
  const home = thread.mode.reference.absolute;
  const { slugging } = thread.trait.HARNESSED;
  return {
    TOOLED: belt.reference.fold(thread.trait.TOOLED, home, index(modes).TOOLED, slugging),
    PRIMED: belt.reference.fold(thread.trait.PRIMED, home, index(modes).PRIMED, slugging),
  };
};

export const tallied = (thread, modes) => {
  const map = served(thread, modes);
  const { eager, lazy } = belt.reference.tally([...map.TOOLED, ...map.PRIMED]);
  return { eager, lazy };
};

export const MARKS = { eager: "●", lazy: "○", none: "×" };

export const counted = (entries) => `${belt.reference.tally(entries).eager}/${entries.length}`;

export const acts = (entry, live = entry.state !== "none") => [
  ...(entry.state === "eager" ? [] : ["load"]),
  ...(entry.state === "none" ? ["preload"] : []),
  ...(live ? ["unload"] : []),
];

const TRAITS = [
  [(nature) => belt.reference.within(nature, "/tool"), "TOOLED"],
  [(nature) => belt.reference.within(nature, "/primer"), "PRIMED"],
];

const traitOf = (nature) => TRAITS.find(([test]) => test(nature))[1];

export const loadable = (thread, modes, trait) =>
  served(thread, modes)[trait].reduce(
    (vector, entry) => vector.open({ nature: entry.name, valence: entry.valence }, () => entry),
    new Vector(),
  );

export const indexed = (thread, nature, modes) =>
  served(thread, modes)[traitOf(nature)].map((entry) => entry.reference);

const VERBS = {
  "/tool/load": (delta, home, reference) => belt.reference.loaded(delta, reference),
  "/tool/preload": (delta, home, reference) => belt.reference.preloaded(delta, home, reference),
  "/tool/unload": (delta, home, reference) => belt.reference.unloaded(delta, home, reference),
  "/tool/reset": (delta, home, reference) => belt.reference.reset(delta, reference),
  "/primer/load": (delta, home, reference) => belt.reference.loaded(delta, reference),
  "/primer/preload": (delta, home, reference) => belt.reference.preloaded(delta, home, reference),
  "/primer/unload": (delta, home, reference) => belt.reference.unloaded(delta, home, reference),
  "/primer/reset": (delta, home, reference) => belt.reference.reset(delta, reference),
};

const applied = (thread, nature, references) =>
  references.reduce(
    (delta, reference) => VERBS[nature](delta, thread.mode.reference.absolute, reference),
    thread.trait[traitOf(nature)],
  );

export const unchanged = (thread, nature, references) =>
  belt.object.equals(applied(thread, nature, references), thread.trait[traitOf(nature)]);

export const previewed = (thread, nature, references, modes) => {
  if (!mounted(thread)) return [];
  const trait = traitOf(nature);
  const after = belt.reference.fold(
    applied(thread, nature, references),
    thread.mode.reference.absolute,
    index(modes)[trait],
    thread.trait.HARNESSED.slugging,
  );
  return belt.reference.changes(served(thread, modes)[trait], after);
};

const KEYS = ["slug", "name", "reference", "valence", "value"];

const RANGE = /^(-?\d*):(-?\d*)$/;
const POSITION = /^-\d+$/;

const subsequence = (typed, text) => {
  const found = [];
  for (const character of typed) {
    const position = text.indexOf(character, found.length === 0 ? 0 : found.at(-1) + 1);
    if (position === -1) return null;
    found.push(position);
  }
  return found;
};

const MATCHERS = [
  ["exact", (typed, text) => (text === typed ? { score: 1, hits: [[0, text.length]] } : null)],
  ["prefix", (typed, text) => (text.startsWith(typed) ? { score: 0.9, hits: [[0, typed.length]] } : null)],
  [
    "substring",
    (typed, text) =>
      text.includes(typed)
        ? {
            score: 0.7 - (0.2 * text.indexOf(typed)) / text.length,
            hits: [[text.indexOf(typed), text.indexOf(typed) + typed.length]],
          }
        : null,
  ],
  [
    "fuzzy",
    (typed, text) => {
      const found = subsequence(typed, text);
      if (found === null) return null;
      return {
        score: (0.4 * typed.length) / (found.at(-1) - found[0] + 1),
        hits: found.map((position) => [position, position + 1]),
      };
    },
  ],
];

const read = (candidate, key, typed) => {
  const text = String(candidate[key]).toLowerCase();
  const first = MATCHERS.map(([by, matcher]) => [by, matcher(typed, text)]).find(([, found]) => found !== null);
  return first === undefined ? [] : [{ by: first[0], key, ...first[1] }];
};

export const matched = (candidate, typed) =>
  KEYS.filter((key) => key in candidate).flatMap((key) => read(candidate, key, typed.toLowerCase()));

const best = (candidate) => Math.max(...candidate.matched.map((match) => match.score));

export const matching = (candidates, typed) => {
  if (typed === "") return candidates;
  return candidates
    .map((candidate) => ({ ...candidate, matched: matched(candidate, typed) }))
    .filter((candidate) => candidate.matched.length > 0)
    .sort((a, b) => best(b) - best(a));
};

const positioned = (candidates, by) =>
  candidates.map((candidate) => ({ ...candidate, matched: [{ by, key: "position", score: 1 }] }));

const TERMS = [
  [
    (term) => RANGE.test(term),
    (candidates, term) => {
      const [, from, to] = term.match(RANGE);
      return positioned(
        candidates.slice(from === "" ? 0 : Number(from), to === "" ? candidates.length : Number(to)),
        "range",
      );
    },
  ],
  [
    (term) => POSITION.test(term),
    (candidates, term) => positioned(candidates.slice(Number(term)).slice(0, 1), "position"),
  ],
  [() => true, matching],
];

export const select = (candidates, typed) =>
  typed.split(",").flatMap((term) => TERMS.find(([test]) => test(term))[1](candidates, term));

import { belt } from "@vivalence/typology";

export const hits = (word, low) => {
  const at = low.indexOf(word);
  if (at >= 0) return Array.from(word, (_, k) => at + k);
  const positions = [];
  for (let k = 0; k < low.length && positions.length < word.length; k += 1) if (low[k] === word[positions.length]) positions.push(k);
  return positions.length < word.length ? null : positions;
};

export const match = (query, text) => {
  const words = query.toLowerCase().trim().split(/\s+/).filter((word) => word !== "");
  if (words.length === 0) return [{ text, hit: false }];
  const found = words.map((word) => hits(word, text.toLowerCase()));
  if (found.includes(null)) return null;
  const marked = new Set(found.flat());
  return [...text].reduce((parts, character, k) => {
    const last = parts.at(-1);
    if (last !== undefined && last.hit === marked.has(k)) return [...parts.slice(0, -1), { text: last.text + character, hit: last.hit }];
    return [...parts, { text: character, hit: marked.has(k) }];
  }, []);
};

export const typed = (draft) => draft.split(" ")[0].slice(1);

const STICKING = /(?:^|\s)(@\S*)$/;

const WORDED = [
  [(draft) => draft === "" || draft.startsWith("/"), () => 0],
  [(draft) => STICKING.test(draft), (draft) => draft.length - draft.match(STICKING)[1].length],
  [() => true, () => null],
];

export const worded = (draft) => WORDED.find(([test]) => test(draft))[1](draft);

export const word = (draft) => (worded(draft) === null ? "" : draft.slice(worded(draft)));

export const reword = (draft, text) => `${draft.slice(0, worded(draft))}${text}`;

const OPENING = [
  [(draft) => draft === "/", true],
  [(draft) => /(?:^|\s)@$/.test(draft), true],
  [() => true, false],
];

export const opening = (draft) => OPENING.find(([test]) => test(draft))[1];

const OPENED = [
  [(draft) => draft.startsWith("/"), (draft) => draft],
  [(draft) => STICKING.test(draft), (draft) => draft],
  [() => true, () => "/"],
];

export const opened = (draft) => OPENED.find(([test]) => test(draft))[1](draft);

const CLOSED = [
  [(draft) => draft.startsWith("/"), () => ""],
  [() => true, (draft) => draft],
];

export const closed = (draft) => CLOSED.find(([test]) => test(draft))[1](draft);

const REMAINDER = "(.*)";

const FILLED = [
  [
    (row) => row.nature.includes("/:") || row.nature.endsWith(`/${REMAINDER}`),
    (row) => row.nature.slice(0, row.nature.search(/\/(?::|\(\.\*\))/) + 1),
  ],
  [
    (row) => row.args || row.options.length > 0 || row.nature.startsWith("@"),
    (row) => `${row.nature} `,
  ],
  [() => true, (row) => row.nature],
];

export const filled = (row) => FILLED.find(([test]) => test(row))[1](row);

const KINDS = [
  (word, nature) => nature === word,
  (word, nature) => nature.startsWith(word),
  (word, nature) => nature.includes(word),
  () => true,
];

export const kind = (word, nature) => KINDS.findIndex((test) => test(word, nature));

export const ranked = (word, matched) =>
  word === ""
    ? matched
    : matched
        .map((completion) => ({ completion, kind: kind(word, completion.row.nature.slice(1).toLowerCase()) }))
        .sort((a, b) => a.kind - b.kind || a.completion.row.nature.length - b.completion.row.nature.length)
        .map(({ completion }) => completion);

const sigiled = (catalog, word) => catalog.filter((row) => row.nature.startsWith(word.slice(0, 1)));

const completing = (catalog, word) =>
  ranked(
    typed(word).toLowerCase(),
    sigiled(catalog, word)
      .map((row) => ({ row, parts: match(typed(word), row.nature.slice(1)) }))
      .filter((completion) => completion.parts !== null)
      .map(({ row, parts }) => ({ row, parts: [{ text: row.nature[0], hit: false }, ...parts] })),
  );

export const completions = (catalog, draft) =>
  worded(draft) === null ? [] : completing(catalog, draft.slice(worded(draft)));

export const narrowed = (options, words) => {
  const named = options.filter((option) => option === words.join(" "));
  if (named.length === 1) return named;
  return options.filter((option) => words.every((word) => option.includes(word)));
};

const NAMED = /^(\/\S+) (.*)$/;

export const choosing = (catalog, draft) => {
  const named = NAMED.exec(draft);
  if (named === null) return null;
  const command = catalog.find((row) => row.nature === named[1]);
  if (command === undefined || command.options.length === 0) return null;
  const words = named[2].split(" ").filter((word) => word !== "");
  const options = command.options.map(String).filter((option) => words.every((word) => option.includes(word)));
  return { nature: command.nature, filter: named[2], options };
};

const stemmed = (references, word) => {
  const stem = word.slice(0, word.lastIndexOf("/") + 1);
  const depth = belt.reference.natures(stem).length;
  const next = references
    .filter((reference) => belt.reference.within(reference, stem))
    .map((reference) => belt.reference.natures(reference)[depth])
    .filter((segment) => segment !== undefined && segment.startsWith(word.slice(stem.length)));
  return belt.array.unique(next).map((segment) => `${stem}${segment}`);
};

const SEGMENTED = [
  [(word) => word === "", (references) => stemmed(references, "/")],
  [(word) => word.startsWith("/"), stemmed],
  [() => true, (references, word) => references.filter((reference) => reference.includes(word))],
];

export const segments = (references, word) => SEGMENTED.find(([test]) => test(word))[1](references, word);

const referencing = (row) =>
  row.input !== undefined && row.input.type === "object" && "references" in row.input.properties;

export const pathing = (catalog, draft, offered) => {
  const named = NAMED.exec(draft);
  if (named === null) return null;
  const command = catalog.find((row) => row.nature === named[1]);
  if (command === undefined || !referencing(command)) return null;
  const words = named[2].split(" ");
  const ticked = words.slice(0, -1).filter((word) => word !== "");
  return {
    nature: command.nature,
    filter: words.at(-1),
    head: [command.nature, ...ticked].join(" "),
    ticked,
    options: segments(offered(command.nature), words.at(-1)),
  };
};

export const listed = (catalog, draft, candidates = null) => {
  const chooser = choosing(catalog, draft);
  if (chooser !== null) return chooser.options.map((option) => `${chooser.nature} ${option}`);
  if (candidates !== null)
    return candidates.candidates.map((candidate) => filling(draft, candidates, candidate));
  return completions(catalog, draft).map((completion) => reword(draft, filled(completion.row)));
};

const stepped = (nature) => nature.split("/").filter((step) => step !== "");

const natured = (signature) => stepped(signature.nature.slice(1));

const parameters = (signature) => natured(signature).filter((step) => step.startsWith(":")).length;

const REACHED = [
  [
    (signature) => natured(signature).at(-1) === REMAINDER,
    (signature, typed) => typed.length >= natured(signature).length,
  ],
  [() => true, (signature, typed) => natured(signature).length === typed.length],
];

const reached = (signature, typed) =>
  REACHED.find(([test]) => test(signature))[1](signature, typed) &&
  natured(signature).every(
    (step, index) => step.startsWith(":") || step === REMAINDER || step === typed[index],
  );

const flagged = (signature) =>
  signature.candidates === undefined ? [] : Object.keys(signature.candidates).filter((key) => key.startsWith("--"));

const positional = (signature) =>
  signature.input === undefined
    ? []
    : Object.keys(signature.input.properties).filter((key) => !flagged(signature).includes(`--${key}`));

const PLACED = [
  [
    (held) => held.words.length === 0 && held.steps.at(-1) === REMAINDER,
    (held) => ({
      key: "*",
      property: "*",
      filter: held.typed.slice(held.steps.length - 1).join("/"),
      ticked: [],
    }),
  ],
  [(held) => held.words.length === 0 && !held.steps.at(-1).startsWith(":"), () => null],
  [
    (held) => held.words.length === 0,
    (held) => ({ key: held.steps.at(-1), property: held.steps.at(-1), filter: held.typed.at(-1), ticked: [] }),
  ],
  [(held) => held.words.at(-1).startsWith("--") && !held.words.at(-1).includes("="), () => null],
  [
    (held) => held.words.at(-1).startsWith("--"),
    (held) => ({
      key: held.words.at(-1).split("=")[0],
      property: held.words.at(-1).split("=")[0].slice(2),
      filter: held.words.at(-1).split("=").slice(1).join("="),
      ticked: [],
    }),
  ],
  [(held) => held.keys.length === 0, () => null],
  [
    (held) =>
      held.said.length >= held.keys.length &&
      held.signature.input.properties[held.keys.at(-1)].type === "array",
    (held) => ({
      key: held.keys.at(-1),
      property: held.keys.at(-1),
      filter: held.said.at(-1),
      ticked: held.said.slice(held.keys.length - 1, -1),
    }),
  ],
  [
    (held) => held.said.length >= held.keys.length,
    (held) => ({
      key: held.keys.at(-1),
      property: held.keys.at(-1),
      filter: held.said.slice(held.keys.length - 1).join(" "),
      ticked: [],
    }),
  ],
  [
    () => true,
    (held) => ({
      key: held.keys[held.said.length - 1],
      property: held.keys[held.said.length - 1],
      filter: held.said.at(-1),
      ticked: [],
    }),
  ],
];

const SOURCED = [
  [
    (signature, placed) => signature.candidates !== undefined && placed.key in signature.candidates,
    (signature, placed) => ({ source: "candidates", completer: signature.candidates[placed.key] }),
  ],
  [
    (signature, placed) =>
      signature.input !== undefined &&
      placed.property in signature.input.properties &&
      "anyOf" in signature.input.properties[placed.property],
    (signature, placed) => ({
      source: "input",
      members: signature.input.properties[placed.property].anyOf
        .filter((member) => Object.hasOwn(member, "const"))
        .map((member) => member.const),
    }),
  ],
  [() => true, () => null],
];

export const asked = (catalog, draft) => {
  if (worded(draft) === null) return null;
  const word = draft.slice(worded(draft));
  const [head, ...rest] = word.slice(1).split(" ");
  const typed = stepped(head).concat(head.endsWith("/") ? [""] : []);
  const [signature] = sigiled(catalog, word)
    .filter((candidate) => reached(candidate, typed))
    .sort((a, b) => parameters(a) - parameters(b));
  if (signature === undefined) return null;
  const words = [...rest.slice(0, -1).filter((word) => word !== ""), ...rest.slice(-1)];
  const held = {
    signature,
    typed,
    words,
    steps: natured(signature),
    keys: positional(signature),
    said: words.filter((word) => !word.startsWith("--")),
  };
  const placed = PLACED.find(([test]) => test(held))[1](held);
  if (placed === null) return null;
  const sourced = SOURCED.find(([test]) => test(signature, placed))[1](signature, placed);
  if (sourced === null) return null;
  return {
    nature: signature.nature,
    parameter: placed.key,
    filter: placed.filter,
    ticked: placed.ticked,
    ...sourced,
  };
};

export const term = (filter) => filter.slice(filter.lastIndexOf(",") + 1);

const WRITTEN = [
  [(candidate) => candidate.candidate === "member", (candidate) => String(candidate.value)],
  [(candidate) => "reference" in candidate, (candidate) => candidate.reference.slice(1)],
  [(candidate) => "slug" in candidate, (candidate) => candidate.slug],
  [() => true, (candidate) => candidate.id],
];

export const written = (candidate) => WRITTEN.find(([test]) => test(candidate))[1](candidate);

const SAID = [
  [(candidate) => "name" in candidate, (candidate) => candidate.name],
  [(candidate) => "valence" in candidate, (candidate) => candidate.valence],
  [() => true, () => ""],
];

export const said = (candidate) => SAID.find(([test]) => test(candidate))[1](candidate);

export const answered = (draft, held, found) => ({
  ...held,
  draft,
  count: found.count,
  candidates: belt.candidate.select(found.candidates, term(held.filter)),
});

export const filling = (draft, held, candidate) =>
  `${draft.slice(0, draft.length - term(held.filter).length)}${written(candidate)} `;

export const unstuck = (draft, sticker) =>
  `${draft.slice(0, sticker.from)}${draft.slice(sticker.to).replace(/^ /, "")}`;

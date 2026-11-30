# Parts, transmutation, stickers: the design as of this session

Superseded by the quest, which holds the state: `.ikiro/quests/parts-transmutation-stickers.org`. The part sets, the embedding, the `cached` measure and `query` in the strip are in the tree. What follows is the design as it was briefed.

## 1. The road

```
typed text ─ @sticker ─► turn (parts + relations)          runtime, after chaining
thread.turns ─► parsed ─► embedded ─► the request's turns  runtime, filing
            ─► lower ─► translate ─► a provider's messages
```

A turn is the entity. What a provider gets is a message. A sticker writes onto the turn; the embedding reads the turn into messages on every request. Nothing is written back.

## 2. Two part sets

| set | members | who holds it |
|---|---|---|
| `Part.Turn` | text, file, tool_use, tool_result, thinking, alien | a stored turn |
| `Part.Message` | text, image, audio, video, document, object, tool_use, tool_result, thinking, alien | a request, a provider |

`file` is a pointer to a File entity. No provider has a case for it. `Part.Any` becomes `Part.Message`.

Replayed on a copy: typology and hallucinator suites 195 passed before and after. All 276 stored parts of your instance fit `Part.Turn`.

Still open: the hallucination schematic named `Turn` becomes `Message`. Ruled, not diffed.

## 3. The embedding

One middleware, `filing`, in `systems/runtime/subjects/mode/traits/harness.js:271`. In: turn to message. Out: bytes to disk, as today.

```js
const embedded = new Vector()
  .open("file", async (ctx) => { /* File entity → bytes → image | document | … */ })
  .open("buffer", (ctx) => ({
    type: "text",
    text:
      `[buffer ${ctx.part.buffer.id} · ${ctx.part.buffer.mime}]\n` +
      JSON.stringify(ctx.part.buffer.data),
  }))
  .open("*", (ctx) => ctx.part);

const parsed = (turn) => [
  ...turn.parts.flatMap((part) =>
    part.type === "tool_result" && "file" in part.product
      ? [part, ...part.product.file.map((file) => ({ type: "file", file: file.id }))]
      : [part],
  ),
  ...("buffers" in turn ? turn.buffers.map((buffer) => ({ type: "buffer", buffer })) : []),
];
```

- `parsed` flattens a turn, its tool-result files and its relations into one list. No recursion.
- `embedded` is dispatched by `new Signal(part.type)`. `*` passes a part a message already takes.
- `transmute` is a local inside `filing`: a turn in, its message parts out.
- The vector is not exported. Soma is untouched.

Replayed on a copy: `harness.filing.test.js` 4 steps green before, 5 after. Runtime tests naming harness or hallucination: 37 passed, 1 failed, before and after. The red one is `harness.metadata.snapshot.test.js`, cause unread.

Cache: a changed buffer on an earlier turn breaks the provider's prefix cache from that turn on. Accepted. It is made visible, not prevented: a `cached` measure in `meta.usage`, read from each provider's own usage numbers. Unrun.

## 4. Stickers run on the runtime @beef collect the examples i mentioned.

Your vector, verbatim:

```js
export const stickers = new Vector()
  .open(
    {
      nature: "buffer",
      valence: "current buffer",
    },
    (ctx) => {
      ctx.turn.buffers.push(ctx.terminal.buffer);
    },
  );
```

The runtime already holds what it reads: `ctx.terminal` is loaded in `claiming` (`harness.js:28`), and `Terminal.buffer` is a relation (`subsystems/typology/entities/Terminal.ts:22`).

| step | where |
|---|---|
| typing, listing, completing | client, over the stripped vector |
| token → signal → effect, write on the turn | runtime, after `chaining` |
| relation → message parts | runtime, `filing` |

Why not the client: a caller without a repl (a bot, another mode, a test) would get no stickers, and the turn does not exist yet on the client.

Only the dispatch of this vector ran. The runtime path is unrun.

## 5. Candidates: `query` on the signature

The problem: one way to say "this parameter picks from that set", for stickers, commands, tools and apertures.

Survey (Emacs, LSP, Discord, Slack, cobra): all five put a pointer in the signature and never the data. A completer is a function from typed text to candidates, living where the data lives.

The design, ruled this session:

```js
// a completer is an effect. asking for candidates is a signal.
const candidates = new Vector()
  .open("buffer", (ctx) => ({
    complete: true,
    candidates: ctx.thread.buffers.map((buffer) => ({ label: buffer.name, value: buffer.id })),
  }));

// the signature maps a parameter, as typed, to its completer
{ nature: "/buffer/:query", valence: "a buffer of this thread", query: { ":query": "buffer" } }

{
  nature: "/mode",
  valence: "move the thread",
  input: v.object({ reference: v.string(), slug: v.string().optional() }),
  query: { reference: "mode", "--slug": "mode" },
}
```

| key in `query` | names |
|---|---|
| `:query` | a path step |
| `reference` | an input key, by position |
| `--slug` | a flag |

- The value is a signal, so it crosses the strip.
- `{ label, value }`: the panel shows a name and inserts an id.
- `complete: true`: the panel filters locally from then on, with the standing matcher (`systems/ghost/gestalten/belt/catalog.js:11`). `false`: ask again per keystroke.
- A literal step (`/dock/` → `lens`) needs no resolver. The tree answers.
- Server data, client experience: a mode's `candidates` vector is stripped and wired on the client the way `mode.harness` is. Unprobed.

One core line, yours to rule:

```diff
// subsystems/typology/gestalten/shape/strip.js:11
   if (pattern?.rank !== undefined) meta.rank = pattern.rank;
   if (pattern?.load !== undefined) meta.load = pattern.load;
+  if (pattern?.query !== undefined) meta.query = pattern.query;
   if (effect?.methods) meta.methods = Object.keys(effect.methods);
```

Probed: `query` survives the pattern and a plucked strip; `/buffer/octo` resolves to two of three buffers; a picked value dispatches into the sticker.

## 6. What this replaces on the client

Four candidate mechanisms stand today:

| today | where |
|---|---|
| enum members as options | `systems/ghost/gestalten/shard/keymap.js:12` |
| `narrowing(command, offered)`, after submit | `systems/ghost/gestalten/shard/chooser.js:3` |
| `references` and `models` functions | `systems/ghost/gestalten/commands/content/mode.js:18`, `harness.js:100` |
| `pathing`, keyed on a property named `references` | `systems/ghost/gestalten/belt/catalog.js:93`, `systems/anima/src/skins/chrome/panels/repl/repl.jsx:26` |

An enum stays its own complete set. The other three become completers.

## 7. Waiting for you

| item | state |
|---|---|
| two part sets | replayed, awaits `go` |
| the embedding in `filing`, with its test | replayed, awaits `go` |
| the `cached` measure | diffed, unrun, awaits `go` |
| `query` in the strip | one line, awaits your ruling |
| hallucination `Turn` → `Message` | ruled, not diffed |
| the sticker middleware on the runtime | not designed |
| the candidates vector over the wire | unprobed |
| the panel for `/command` and `@sticker` | not designed |

## 8. Open questions

- `@buffer` with no terminal on the call: `ctx.terminal` is `null`. Throw, or leave it as prose?
- What a buffer reads as in a message. Today a stand-in: id, mime, JSON of its data. @beef we need to settle this for the entire set of embedders. same workflow for stickers!
- A buffer of another mode on the same turn.
- Notes have no case in `embedded`. @beef not yet! also notes are another turn relation!
- `steer.dispatch.traverse` did not show `query` on its last step; the strip's fold did. Cause unread.
- The old quest's tangle (three relations, `query.select`, `schema` with `space`) predates this design. `space` and `schema` are replaced by `query`; the rest is yours to keep or cut.

Probes: `.ikiro/reference/parts-transmutation-stickers/*.probe.js`. Quest: `.ikiro/quests/parts-transmutation-stickers.org`.

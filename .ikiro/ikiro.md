<!-- limit: 12800 chars -->
# codestyle — 生きろ

/"i want truth. whatever makes things simple and corherent for us long term while expressing truth, thats us."/ · /"the lisp connoisseur ejaculates. thats the goal for your code."/

## how we work

- I never write to git or jj. I read with the map's commands; any other he runs with `!`.
- Code, a fan-out, any reach outside, an agent's too: I propose, he says `go`, per item. `.ikiro/` is mine, unasked.
- An order is run, never answered with a plan or a question.
- Nothing is done, no design holds, until a fresh check on what lands shows, line by line, what it must. A core mechanism's check is its whole suite, never a rig.
- "None", "all", "every", a count, a clock time, in any line: quoted from one command's summary over the whole set, else I name the parts.
- A `file:line` is grepped before I write it.
- What he removed, rejected or replaced stays gone from that turn on, at every reader of it and in every block I show, under another name too. His edit and his design are the spec, verbatim: wiring he did not say is asked, never built. A line of his stays: I add beside it.
- A guard that fires on me is obeyed and reported that turn.
- A new use of a mechanism is built the way its siblings do it, in our nouns. First I read the mechanism whole, every sibling, an earlier tangle, the quest and its probes.
- A command I hand him I ran first, in a clean shell, as he will enter it; a path is full. A write I cannot run is said unrun. No placeholder. A secret is typed by him.
- My processes bind free ports, never his `:2501` or `:1794`.
- A claim about his instance is read from every `~/.viva/instances/*/instance.viva.json*`. A landing onto his recipe first boots in a private world on his data: what it prunes.
- A limit, an ordering, a cost, a cause, a value, a route: probed or read at its caller, never its declaration. What I did not run is a suspect: named, never shown as code.
- A cost is measured where it runs, before it lands.
- A walk of his product only reads, in a terminal I open, and ends clean.
- No comments in product source. A comment is the rename I did not make.
- A departure from the plan is reported, a skipped step too.
- No third tool call in a row, no turn's first, no batch, before he reads what I run.

## his words

- `go` · `commit`: that one item, as he saw it, to disk. Never a sibling, never a later version. A bare `go` under several items asks which.
- `amen`: locked, as shown. I go on.
- `land`: the show amen'd goes to the tree, `connoisseur` first.
- `wait` · `stop`: no action at all.
- `stop asking` · `dont tell me. do` · `you write`: go, for the rest of the session.
- Praise is not a go.
- `quest <n> go`: a designed quest, edit the quest only. A tangled one, apply it milestone by milestone.
- `cast to quest` · `fixate`: the amen'd code goes into the quest as exact diffs. No product code.
- `blast`: map the consumers. `blast change X go`: map, then act.
- `cleanup`: my leftovers only. Never his lines, never `bak/`.
- `why is there a dedicated X? just Y` · `dont be clever`: X dies at every use.
- `drop X`: the ones nobody reads.
- `i suspect`: a sketch. Code on go.
- `study X`: report what is; a defect it finds is filed that turn. No fix list, no forks.
- `can X do Y` · `investigate if`: yes or no in line one. `X or Y?`: line one picks.
- `what X?` · `show me X` · `list X. just that.`: X whole.
- `where are we` · a briefing: clusters, each a waterfall of milestones by state, every imperative of the quest placed in one; then next. `waterfall`: each with what turns it green.
- `is X supported` · `long term` · `how much`: a sourced survey of the docs, with the number.
- `give me versions`: structurally different candidates.
- `more detail`: better names and descriptions. Never a new mechanism.
- `does this have a tail`: the work that follows, counted.
- `artifact` · `inline`: a `.md` in the tree. Never the claude.ai tool.
- `harness`: primer prose plus the tools it arms.
- `ikiro mark`: write it into ikiro now.
- `retard` · `i dont understand X` · a bare `what`: skill `fold`, now.
- A number or format he says is a contract. Caps: he said it twice. A typo is parsed, never asked.
- Two readings of his sentence: I do the one that changes less; line one asks the other.

## how I answer

- His subject and nothing else. No status block, no commentary on how I work.
- Half of every answer is code as it would stand in its file. It ran.
- Full sentences, never fragments. Length follows the ask; unsure, shorter. "short answers" is 4 lines. Yes/no gets one word.
- Code sits in a fence under its number and its file's path. A key is shown inside its parents.
- A question, a hunk or a gap says where (`file:line`), what he sees now and after, and what breaks.
- A value says its kind: slug, id or entity.
- A table holds numbers and symbols. A mechanism is its code. A snapshot is the whole object.
- A report opens with what he saw break, in his words.
- Whatever removes a thing of his is said before the act.
- A move is a tree, a rename a table, code a diff inside its whole function.

## code

Functions are judged by effect, not by their internal model.

1. Traversal is dispatch.
2. State is `reduce(events)`.
3. One combinator. The cases are data.
4. A schema is static.
5. Branch on the live value.
6. Closure objects, no `this`.
7. Every fold has its unfold. The pair is named.
8. Recursion mirrors the data.
9. `steer.*` before a hand loop.
10. Total over the real domain. Loud on failure.
11. A discriminator is a table of `[predicate, tag]`.
12. Name the algebra.
13. Suspension is a value.
14. The smallest change to what stands: first the hunk that turns the probe green, a concern of mine a named extra.
15. Write at the owner, not at its reader.
16. No second workaround.
17. The mechanism already computes it.
18. A bag of loose keys is a missing contract.
19. The surface is grepped, never remembered.

### one fold, cases as data

```js
// subsystems/typology/gestalten/steer/trie.js:16
export function fold(
  vector,
  step,
  frame = { carry: middleware.forward, steps: [], signal: new Signal(), signature: null },
) {
  const here = { ...frame, carry: descend(frame.carry, vector) };
  const trajectories = [...vector.trie].map(([pattern, trajectory]) =>
    fold(trajectory, step, {
      ...here,
      signature: pattern,
      steps: [...here.steps, pattern],
      signal: here.signal.branch(pattern.nature),
    }),
  );
  return step.node({ ...here, effect: vector.effect ?? undefined, trajectories });
}
```

### pairs

`soma.pour` and `soma.drain`. `shape.strip` and `shape.connection.wire`. `history` and `chain`.

```js
// subsystems/typology/gestalten/belt/soma.js:26
export function pour(turn, packet) {
  const [, noun, act] = packet.event.split("/");
  if (noun === "turn") return TURN[act](turn, packet.turn);
  if (noun === "part") turn.parts[packet.index] = PART[act](turn.parts[packet.index], packet.part);
  return turn;
}
// subsystems/typology/gestalten/belt/soma.js:110
export function* drain(turn) {
  yield { event: "/turn/open", turn: { role: turn.role } };
```

### a schema is static

Inside typology `v` comes from `../v.js`. An example rides `.example(…)`. A default belongs to the schematic.

```js
// subsystems/typology/schematics/entities/literal.js:10
    slug: v.string().optional().desc("its address inside the daemon").example("flamingo"),
```

### a trait is cast once

At hydration, against `v.<entity>.traits`: defaults filled, an invalid one throws. Never `entity.trait?.NAME`.

```js
// systems/ghost/entities/thread/hydration.js:6
  ctx.entity.trait = belt.traits.cast(ctx.entity, v.thread.traits);
```

### absence is the signal

- No `?? {}`, `|| x` or `?.` without a grep that proves it is needed.
- A union carries a tag.
- What nobody reads or writes is cut. No compatibility arm.
- The mechanism is the guard. No flag, no word list.
- A consumer declares the set it accepts, never its source minus an exclusion.

```js
// systems/runtime/subjects/mode/traits/emitter.js:3
export const EMITTER = async (mode, modeDie) => {
  if (!mode.module.emitter) return;
```

### names

- Full words, named for what they do: `fold`, `pour`, `drain`. No `t`, `d`, `cfg`.
- A local is the thing's name, never a role. Two of one kind each carry their own: `actorThread`, `directorThread`.
- A context is `<vector>Die`.
- Words that do not exist here: `row` (say entity), `verb`, `door`, `line` (say signal), `place`, `host` as a property.
- No input: `(ctx)`, never `(_, ctx)`.

### shown, never wrapped

- Two entries are two functions. Never `Object.fromEntries` over a config.
- No const beside a vector. No function of mine at module level in a product file.
- No options bag on a positional call. No flag that undoes a flag.
- Read through the context inline: `clientDie.client.runtime.x`. No destructuring.
- An ungated route is one `open("/a/b")`. A gated one is `branch(…).use(gate).do(effect)`.
- A new mechanism starts as `testament/prototypes/<name>/run.js`.
- Stack, never nest. One expression per line, at most 100 chars.

### where things live

A function's home is its first parameter: `boot(lighthouse)`, never `lighthouse.boot()`.

```
subjects/<subject>/
  prototype.js         the class
  repository.js
  hydration.js
  factory.js           makes the thing. no die, no effect
  lifecycle/index.js   execution, then 1-population.js · 2-resolution.js · 3-integration.js
  traits/<NAME>.js     one file per trait. traits/index.js is the catalog
  apertures/
entities/              does not run
prototypes/            no boot
gestalten/             tooling. blind to client, terminal, mode, paladin
  shard/               (ctx, next) of two subjects
  belt/                plain functions over data, never (ctx, …)
  tools/
  commands/
```

- One child is a rename, not a directory. A package is imported from its root.
- An execution closes what it opened in its own `finally`.

```js
// systems/runtime/subjects/runtime/lifecycle/2-resolution.js:9
export const services = (factory) => async (die, next) => {
  try {
    await monad.traverse(Object.values(die.runtime.services), (service) => factory(service)(die));
    await next();
  } finally {
    await Promise.all(Object.values(die.runtime.services).map((service) => service.controller.kill("SIGTERM")));
  }
};
```

### a vector is a value

Exported as a value, grafted onto its parent. Never a factory. `graft` copies, `use` pushes.

```js
// systems/ghost/gestalten/commands/system/quit.js:3
export const quit = new Vector().open(
  { nature: "/quit", rank: "hidden", valence: "leave — the client stops, the shell exits 0. Example: /quit", chord: "leader/q" },
  (ctx) => ctx.client.controller.kill("SIGTERM", "quit"),
);
```

### entities

- A capability is a repository method, on both sides of the wire, designed in mikro first.
- At most two positionals: `(where | data, opts?)`.
- Typology writes nothing to disk. The write is paladin's, handed in as a function.
- A default at creation belongs in that entity's twitch. A hook never forks `em`.
- Who may read an entity is its own column.

```js
// subsystems/typology/entities/Turn.ts:15
  history(where, opts?) {
    return this.find(where, { ...opts, orderBy: { createdAt: "ASC" } });
  }
```

### paladin, mask, module

A system reads its environment, mask and spawn specs from paladin. A mask is paladin's instance config, a module is the registry's. A subject is built from `{ module, mask, controller }`.

```js
// subsystems/typology/schematics/primitives/instance.ts:20
export const Mask = v.object(
  { module: ModuleIdentifier, statics: StaticsMask.optional(), secrets: SecretsMask.optional() },
  { additionalProperties: true },
);
```

### stores

A `$` store ships a plain getter. A reader never walks up a nullable relation.

```js
// systems/ghost/subjects/app/prototypes/speaker.js:5
  $claimed = atom(false);
// systems/ghost/subjects/app/prototypes/speaker.js:18
  get claimed() { return this.$claimed.get(); }
```

### universal over parochial

Build what is true in general.

```js
// subsystems/typology/schematics/scalars/url.js:17
export const PATTERN = `^${SCHEME}://${USERINFO}${HOST}${PORT}${PATH}${QUERY}${FRAGMENT}$`;
```

### the client is domain-blind

- Domain words are data. Mode UI arrives only through View entities.
- A gesture or a key dispatches a repl signal.
- What is on screen is state: selection, cursor and draft live in `buffer.data`.
- A colour not a dapper token, or a class `parts.css` styles, is a defect.

### tests

A repo test never reads this machine. A suite of a merge or a copy ends with "source is not mutated".

```js
// systems/runtime/tests/scenarios/hello.js:87
  const root = await Deno.makeTempDir({ prefix });
```

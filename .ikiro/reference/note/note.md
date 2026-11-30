# note — reference, read 2026-12-02

Open: what Note is for, which relations it keeps, whether a Memory entity exists beside it.
Nothing here is ruled. He chooses later.

## what stands

- Schematic: `subsystems/typology/schematics/entities/note.js`
- Entity, repository, schema: `subsystems/typology/entities/Note.ts`
- Core trait table: `subsystems/typology/schematics/traits/index.js:196` (`LABELED` only, open)
- Primer: `systems/runtime/gestalten/primer/note.js:4` (`entity(v.note)`)

Note has no body. It owns `slug`, `traits`, `trait`. Every payload is a trait.

```js
// subsystems/typology/schematics/entities/note.js:8
  is: "a remark hung on something — a literal, a buffer, a turn, a mode — by a user or a daemon; notes nest",
```

```ts
// subsystems/typology/entities/Note.ts:29
export class NoteEntity extends DataEntity {
  slug!: string;
  user?: Rel<UserEntity>;
  daemon?: Rel<DaemonEntity>;
  mode?: Rel<ModeEntity>;

  literal?: Rel<LiteralEntity>;
  buffer?: Rel<BufferEntity>;
  turn?: Rel<TurnEntity>;

  // literals = new Collection<Entity>(this);
  // buffers = new Collection<Entity>(this);
  // threads = new Collection<Entity>(this);
  // ?? turns = new Collection<Entity>(this);
  // ?? modes = new Collection<Entity>(this);
  symbols = new Collection<SymbolEntity>(this);

  parent?: Rel<NoteEntity>; // ??
  children = new Collection<NoteEntity>(this); //??

  traits: string[] & Opt = [];
  trait: any & Opt = {};
}
```

Who may read: a note of the caller, or a note of no user.

```ts
// subsystems/typology/entities/Note.ts:67
    user: { cond: (args: any) => ({ $or: [{ user: args.user }, { user: null }] }), default: true },
```

Uniqueness: scope plus slug. `literal` and `parent` are not in it, so the slug carries the subject
(`retention.agua.noun`, `attending.<event slug>`).

```ts
// subsystems/typology/entities/Note.ts:14
  unique(query) {
    return {
      daemon: query.daemon ?? null,
      mode: query.mode ?? null,
      user: query.user ?? null,
      buffer: query.buffer ?? null,
      turn: query.turn ?? null,
      slug: query.slug,
    };
  }
```

Inverse sides: `Daemon.ts:70` · `Mode.ts:109` · `User.ts:67` · `Literal.ts:131` · `Buffer.ts:85` ·
`Turn.ts:148`, all under `subsystems/typology/entities/`. The buffer schematic
(`subsystems/typology/schematics/entities/buffer.js`) names no `notes`; the other five do.

## what his instance holds

`~/.viva/instances/localhost/mountpoint/localhost.viva.db`, the one db with a Note table outside `bak`.

| traits | notes | literal | buffer | turn | mode | parent | user | daemon |
|---|---|---|---|---|---|---|---|---|
| RETAINED | 108 | 108 | 0 | 0 | 0 | 0 | 108 | 108 |
| TRACED | 192 | 192 | 0 | 0 | 0 | 192 | 192 | 1 |
| ADMINISTERING | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |

301 notes. `note_symbols` holds 0. Every note has a user. No note has a mode, a buffer or a turn.
`parent` has one use: a trace under its retention. `ADMINISTERING` has no subject at all.

One of each, as `sqlite3 -json` printed it (`traits` and `trait` are json columns, printed as strings):

```json
[{"id":"01a1db40-05ee-707c-b695-0b80bafeac45","created_at":1794679768558,"updated_at":1796026969381,"slug":"retention.sí.adverb","daemon_slug":"spanish","mode_id":null,"user_id":"01a1b1c0-d3b4-724a-9452-32d250140280","literal_id":"01a1b1c0-dda9-711f-b01b-9c046e05081f","buffer_id":null,"turn_id":null,"parent_id":null,"traits":"[\"RETAINED\"]","trait":"{\"RETAINED\":{\"driver\":\"BAYESIAN\",\"status\":\"KNOWN\",\"type\":\"INDIVIDUAL\",\"state\":[4.129212381585351,4.129212345149066,74.33731766441842],\"nextIn\":74.33593601860622,\"nextAt\":\"2026-12-03T10:42:58.749Z\",\"due\":\"2026-12-03T10:42:58.749Z\",\"lastAt\":1796026969380,\"lastSignal\":\"SUCCESS\"}}"}]
```

```json
[{"id":"01a21dd6-7e20-763f-b2c0-13af6e2fb6f6","created_at":1795796925984,"updated_at":1795796925984,"slug":"trace.a77dc454-1f54-4eee-9709-4b2763449014","daemon_slug":null,"mode_id":null,"user_id":"01a1b1c0-d3b4-724a-9452-32d250140280","literal_id":"01a1b1c0-ddaa-71a5-9dc1-66e5e1486191","buffer_id":null,"turn_id":null,"parent_id":"01a1daa6-5a68-7004-abbb-96b3d6c48cbc","traits":"[\"TRACED\"]","trait":"{\"TRACED\":{\"signal\":\"SUCCESS\",\"snapshot\":{\"status\":\"LEARNING\",\"due\":\"2026-11-29T09:42:00.356Z\"}}}"}]
```

```json
[{"id":"01a224a4-3c58-734b-b0e9-89d780194884","created_at":1795911072856,"updated_at":1795911072856,"slug":"administering","daemon_slug":"droneaid","mode_id":null,"user_id":"01a1b1c0-d3b4-724a-9452-32d250140280","literal_id":null,"buffer_id":null,"turn_id":null,"parent_id":null,"traits":"[\"ADMINISTERING\"]","trait":"{\"ADMINISTERING\":{}}"}]
```

## the traits that write notes

All in `~/.viva/registry`. The domain defines them, core defines `LABELED`.

- `education/domain/traits/note/retained.js` — `RETAINED`: a user's retention of a literal.
  Repository: `retention` · `evolve` · `scale` · `due` · `byStrength`. Entity: `assess`.
- `education/domain/traits/note/traced.js` — `TRACED { signal, snapshot }`: one review, child of the retention.
- `chess/domain/traits/note/traced.js` — `TRACED { kind, signal, status, snapshot }`.
- `droneaid/topologies/event/traits/note/attending.js` — `ATTENDING`: a user attends an event literal.
  Repository: `attend` · `attendance`.
- `droneaid/modes/home/workshop/traits/note/administering.js` — `ADMINISTERING`: a user runs the daemon's
  workshops. Repository: `administer` · `administrators`.
- `assembly/domain/assembly/traits/index.js:9` — `export const note = [];`

In the tree: `commons/fixtures/memo/` (retention, `suspend` · `resume`, slugs `retention.%` · `suspension.%`)
and `commons/fixtures/testing/data/seed.js:156`.

Every one of them is a user's standing toward a thing: retains it, reviewed it, attends it, administers it.

## his words, oldest first

`/Users/finn/vivalence/private/logs/2026.03.09.org:89`

> Note
> i want to create a new entity type Note
> for internal, persistant state.
> something where modes can remember things across sessions

`.ikiro/bak/quests/benched/m27-memory-and-notes.org` (benched, never built; it designed `NoteEntity`
and `MemoryEntity` as two, Memory = Note plus a required user)

> memory are per user. notes are general. notes should serve a few use cases. notes should f.e. carry configuration. i have the dojo mode an in there there are presets. these presets are one case for notes. in that case the notes must be loaded deterministically. so notes need slugs. and in this case they are per mode. but they might also serve as ways to facilitate jobs like a skill.md does rn only that its managed by the mode itself. aka the mode does something and learns something thats beyond a single user and everyone would benefit. or a note is how the mode docuemnts adn advertises its own use to other modes.

> i suspect a note should always be attached to a mode but readable by many. if there is daemon wide note that might live on the domain.

> for learnign the notes might also cary infromatino about learner types and serve as instructionns for how ot guide other users.

> are they trait keyed? do they have a type?? is there any precedent for anything liek this note type already? can we steal or must we invent??

`.ikiro/bak/quests/done/m80-lighthouseless.org:14` · `:30` · `:103` (retention and trace became notes;
`.ikiro/bak/release.md:357`: "added `Note` with traits `RETAINED` · `TRACED` (a child per review); removed `Retention` · `Trace`")

> daemon level custom entities … the trace, and … review, formerly memory, they will need to be recast

> STI, custom traits, new nodes entity … It's not the most incredible, but it gets the job done and works. Fuck it.

> it's note with a T

> I think just body, state, salience, due, and audience all go into the traits eventually

> the node should not have a required daemon … Node required on the Slack, sure … the daemon nullable, which is fine. And the absence of daemon … from runtime

> 1. b.

(`1. b.`: uniqueness at index level, one expression index over the nullable scope keys plus slug.)

`.ikiro/bak/quests/roadmap/m94-trait-rejiggle.org:69`

> note is also defined by. Domain, although I know there's going to be nodes that we'd need on a system level. Just like symbols are an open set with some presets. But nodes, like a scratchpad node, for example, I suspect.

`.ikiro/bak/quests/done/m87-buffer-view-file.org:18` · `:31`

> I want notes to be integrated here too as part of the same work stream. We do want notes on the buffers, we do want notes on the turns.

> notes on the buffers, we do want notes on the turns. […] no node on thread

`.ikiro/quests/m125-francesca-call.org:33`

> Maybe we add a new note trait where we keep an assessment of the user's level. We can use this A1 to C2 plus some assessment in plain text written by an agent, and then when we call it, we respond with that note. And and some entities from the feed and stuff like that. And then we probably also need a tool to write that assessment.

`.ikiro/bak/quests/benched/m127-interceptor-droneaid.org:2403` · `:2422` (callouts stayed in the literal's trait)

> this is weird: symbols: ["note.warning", "warn.orientation"], why symbols as notes? confusion

> So, okay, yes. Using a node for this is possible. But really not necessary. We can just keep that data in the literal trait. No node entity required here.

His turns in session, 2026-11-30 · 2026-12-01 · 2026-12-02

> so what? when turn has files attached they get added,but buffers and notes are not automatically cast into context??

> -> @buffer @note @primer @tool @xxx.

> this part is up for debate now. what should notes role be? and how does it relate? and should there be another type memory?

## each relation against his words

- `mode` — "always attached to a mode but readable by many". Held by 0 notes.
- `daemon` — "nullable, which is fine". Held by 110.
- `user` — "memory are per user. notes are general". Held by 301: the general half holds nothing.
- `literal` — no sentence of his; arrived with retention in m80. Held by 300.
- `buffer` · `turn` — "notes on the buffers, we do want notes on the turns". Held by 0.
- thread — "no node on thread". No column.
- `parent` · `children` — no ruling found. One use, trace under retention. His `// ??` stands in the code.
- `symbols` — no ruling found. Held by 0.
- the five commented m:n collections — no ruling found. Never built.

## uses he named that no note serves yet

- a preset, loaded by slug, per mode (dojo)
- what a mode learned beyond one user, as a skill.md does
- how a mode documents and advertises itself to other modes
- learner types, instructions for guiding other users
- a scratchpad note at system level
- the assessment of a user's level, A1 to C2 plus an agent's plain text
- a note on a buffer, a note on a turn
- a note cast into context, `@note`

## the open choice

Two shapes were shown on 2026-12-02. Neither was run, neither was locked.

One entity. A memory is a note with a user; a worded memory is one more trait. `user` set or null is
the split he drew in m27, and `Note.ts:67` already reads it that way.

Two entities. Note is the general, authored thing. Memory takes what is held per user: `RETAINED` ·
`TRACED` · `ATTENDING` · `ADMINISTERING`. That moves all 301 notes, the five trait files above, the memo
fixture and the seed.

Under either, still his to rule:

- which of `mode` · `buffer` · `turn` · `symbols` · `parent` stay, each holding 0 notes or one use
- whether the subject stays three nullable columns with no tag
- whether `literal` and `parent` enter the unique index, or the slug keeps carrying the subject
- the `is` sentence: "a remark" names a body Note does not have

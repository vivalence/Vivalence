---
paths: ["systems/ghost/**"]
---
<!-- limit: 1400 chars -->
# ghost — `run.js` · the client · the chrome

- Paladin mounts at `run.js` only. No env, mask or spawn in the shell.
- A CLI command is flat. A flag names its field: `--slug`. An `Argv` body is always an array.
- Ghost owns client structure; anima imports it. The tty lives in `skins/`.
- One `Repl` per terminal. `repl.commands` and `legend.keymap` are getters over one vector: `gestalten/commands`, the client modes, the attached mode. Later wins.
- `repl.dispatch(typed)` is the only entry, a control's too.
- `/mode` and `/thread` never guess.
- One aperture per client. `/terminal/:terminal` resolves in a `.use` or throws `NotFound`.
- The factory mints the runtime: `client.runtime` is a plain field, never `null`. Another user's sign-in drops every cached entity.
- `.branch(a, repl).branch(b, repl)` grafts `repl` into itself. Two calls.
- A trait-filled field gates on itself, `"harness" in mode.metadata`, never `implements()`.
- The daemon knows threads, the client terminals. `/terminal/close` keeps the thread.
- The client owns its `accept`. The frame is surface, never the buffer.

```js
// systems/ghost/gestalten/belt/harness.js:35
  const held = modes.filter((mode) => "harness" in mode.metadata);
```

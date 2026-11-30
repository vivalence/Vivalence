---
name: show-me
description: Walk him through a change set as a review. One stop of code per turn. He answers amen or a change.
when_to_use: >-
  "/show-me" · "show me <quest|change|design>" · "walk me through it" · "what did we change" ·
  "take me through the changes" · before a quest is done
---
<!-- limit: 1700 chars -->
# show-me — a change set, walked one stop per turn

## prepare

- Read the subject whole: the quest, `jj diff -r <change>`, or the drill's locks. My hunks pass connoisseur first.
- One concern per stop, titled in his words as a thing to do, 5 to 12 stops, in flow order: entity, contract, datamap, remote, UI.
- Mechanical hunks, tests and names he knows go into one closing table.
- An open fork is asked before its stop.

## a stop

````md
**S3/8 — the boot grafts every command once**

One paragraph.

```diff
// systems/ghost/subjects/client/lifecycle/index.js:38
-  clientDie.repl.graft(commands.help, commands.quit);
```

the code after · the caller, whole · one real entity's `toPOJO()`, printed now

S3/8: amen, or what changes?
````

- Every fence names a repo path and holds code as it will stand, copied from what ran.
- A chain is one fence in call order.
- Each name is shown at its familiarity level, the lowest first.
- No fork, no lean, no `go?` inside a stop.

## his answer

- `amen` · `ok` · `next` · `yes` · `skip`: the next stop.
- A change · `no` · `why X`: a drill on that stop, then the same stop again.
- `stop` · `wait`: nothing.

An amen'd stop goes into its quest milestone that turn.

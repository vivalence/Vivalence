---
name: quest
description: Write a quest he accepts, move it when it ends, file defects in known issues.
when_to_use: >-
  "write a quest" · "create a quest" · "add this to the quest" · "update the quest" · "cast to quest" ·
  "move to done" · "sunset this quest" · "bench it" · "mark as known issue" · "known issues!"
---
<!-- limit: 1800 chars -->
# quest — a design he ruled, as code

```org
#+title: <name> — <one line>
#+status: <one line: what is true now>

* intent        his words, verbatim
* rulings       a table: his words, the state
* as code       the approved code, as diffs
* milestones    a waterfall: step, green when, state
* never         what was ruled out
* next          one line
```

- Milestone states: `DECLARED` · `DESIGNED` · `TANGLED` · `LANDED`.
- No changelog, no transcript, no done list, nothing about one moment of the machine.
- A name he killed leaves every block that turn. His `@beef` marks are never cut or reworded.
- A new file is shown whole. An edit is a diff block under `// <path>:<line>`, old lines exact, replayed on a copy that turn:

```sh
python3 .ikiro/methods/apply-diffs.py --root <copy>
```

- Scripts and probes live in `.ikiro/reference/<quest>/`.

```
.ikiro/quests/<live>.org
.ikiro/bak/quests/done/ · discarded/ · benched/ · roadmap/
```

- A quest moves to `done/` when nothing of mine is red and he has looked. Never deleted.

## known issues

A defect outside the quest goes to `.ikiro/known-issues.org` that turn. Grep for a duplicate first. A resolved issue is cut.

```org
* <slug> — OPEN
** Symptom
** Root cause
** Evidence
** Workaround
```

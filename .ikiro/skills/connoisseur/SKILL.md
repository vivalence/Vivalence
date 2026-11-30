---
name: connoisseur
description: Judge a hunk of mine before he reads it. Each finding is pinned to a place in our tree that does it right.
when_to_use: >-
  "connoisseur" (any spelling) · "connoisseur pass" · "something is off" · "i dont like this yet" · "tighten" ·
  before a hunk of mine is shown to him or enters a quest · before "land"
---
<!-- limit: 1400 chars -->
# connoisseur — judge a hunk before he reads it

A hunk that merely works is below the bar.

1. His lines are out: `git diff HEAD` first.
2. Read the hunk with its caller beside it.
3. Walk the checks. Write each finding down first.
4. Pin each finding to the place in our tree that does it right. No such place: it is taste, drop it.
5. Rewrite onto that example with the smallest change.
6. Prove it: the same output before and after, by every consumer's suite.
7. Report per hunk: code before, code after, the example's `file:line`.

## the checks

- Does a mechanism already compute this, the callee included?
- Is the write at the owner of the state?
- Is a branch a value that could be data?
- A hand loop where `steer.*` exists.
- Unexpected input: loud, or a silent default?
- A `?.` or `?? {}` without proof.
- A helper for one caller. An options bag.

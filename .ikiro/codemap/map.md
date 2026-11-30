<!-- limit: 2300 chars -->
# map — the repo in one page

A shard loads when a file under its path is read: `typology`, `runtime`, `testing`, `paladin`, `ghost`, `design`, `commons`, `release`.

Core is typology, paladin and runtime. A feature is a registry package.

## tasks and tests

Root tasks are `<container>/<task>`. A container's `test` task watches and never exits. One file, one shot, from the root:

```sh
deno test -A --no-check systems/runtime/tests/daemon/smoke.test.js
DENO_DIR=~/Library/Caches/deno HOME=$(mktemp -d) deno test -A --no-check <file>
```

- `viva --help; echo $?` runs before a suite. A suite of a package outside the tree runs with `--no-lock`. Under a temp `HOME`, `viva` takes `VIVA_REPOSITORY_MOUNT=$PWD`.
- A repo test reaches another package only through `accio`. A missing module aborts the suite.
- `tests/snapshots/` is ignored by git. A fresh tree runs `SNAPSHOT_HOT=1` once.
- In zsh `path` is `PATH`: never a variable.

## the running system

- The runtime is on `:2501`, anima on `:1794`. A 404 on `:2501/` is not down.
- A save under `runtime/watch` or `~/.viva/registry` is a deploy onto his recipe: a key new code reads has a value in his `.env` first: the doctor passes it empty. `pgrep -fl watch.js` first. The recipe and `registry.json` are unwatched.
- A change of several files lands in one pass. Done: a new route answers; for a mode, its `Mode` row and its view in a reloaded anima.

## version control

jj over git.

```sh
jj log --ignore-working-copy -n 8
jj diff -r <change>
jj bookmark list --ignore-working-copy
jj tag list --ignore-working-copy
git show <id>:<path>
```

## dependencies

`import_map.json` at the root is the only one. A repo dependency enters there, exact. Never an inline `npm:`. Registry packages import by URL.

## the database: mikro-orm 7

- Migrations come from the snapshot files, never by hand.
- Relation targets are `() => X`. Every many-to-many owner names `pivotTable` and `joinColumns`.
- A hook cannot flush.
- `wrap(x).assign` throws on an entity created but not flushed.
- A rebuilt table copies an added column as `null`: make it `nullable: true`.
- A failed `up()` lands half. Restore it, never retry.

## docs

`documentation/` is Astro. MDX rejects `<!-- -->`. No `deno fmt`, mine or a briefed agent's.

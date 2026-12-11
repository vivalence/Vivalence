<!-- limit: 2300 chars -->
# map — the repo in one page

A shard loads when a file under it is read: `typology`, `runtime`, `testing`, `paladin`, `ghost`, `design`, `commons`, `release`.

Core is typology, paladin and runtime. A feature is a registry package.

## tasks and tests

Root tasks are `<container>/<task>`. A container's `test` watches forever. One file, one shot, from the root:

```sh
deno test -A --no-check systems/runtime/tests/daemon/smoke.test.js
DENO_DIR=~/Library/Caches/deno HOME=$(mktemp -d) deno test -A --no-check <file>
```

- `viva --help; echo $?` runs before a suite. A suite's copy is `cp -cR` of the tree. Outside it: `--no-lock`. A temp `HOME` takes `DENO_DIR`; `viva`, `VIVA_REPOSITORY_MOUNT=$PWD`.
- A repo test reaches another package only through `accio`. A missing module aborts the suite.
- `tests/snapshots/` is ignored by git. A fresh tree runs `SNAPSHOT_HOT=1` once.
- In zsh `path` is `PATH`; a string never splits: a list is `(a b)`.

## the running system

- The runtime is on `:2501`, anima on `:1794`. A 404 on `:2501/` is not down.
- A save under `runtime/watch`, `commons` or `~/.viva/registry` restarts his whole runtime. `pgrep -fl watch.js` first; a key new code reads is in his `.env` first. The recipe and `registry.json` are unwatched.
- Each landing, one file too, is one rsync from my tmp. Done: a new route answers, a mode's row and view show in anima.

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

The root `import_map.json` is the only one; a dependency enters there, exact. Never an inline `npm:`. Registry packages import by URL.

## the database: mikro-orm 7

- Migrations come from the snapshot files, never by hand.
- Relation targets are `() => X`. Every many-to-many owner names `pivotTable` and `joinColumns`. Each loader that embeds populates a new one.
- A hook cannot flush.
- `wrap(x).assign` throws on an unflushed new entity.
- A rebuilt table copies an added column as `null`: make it `nullable: true`.
- A failed `up()` lands half. Restore it, never retry.

## docs

`documentation/` is Astro. MDX rejects `<!-- -->`. No `deno fmt`, mine or an agent's.

---
paths: ["deno.jsonc", ".gitlab-ci.yml", "commons/datamaps/**", ".ikiro/cut/**"]
---
<!-- limit: 1600 chars -->
# release

- A rolling version is `YYYY.MM.N`: two-digit month, `N` counts that month's publishes from 0. An LTS version is `N.N.N`.
- The one source is `deno.jsonc:2`. The tag is `v` + that version, never typed from memory.
- A published version is never published again. A fix is `N + 1`.
- A pipeline starts on a tag `vYYYY.MM.N` or a push to master. Only the tag's push deploys prod and moves `:alpine`; master leaves `:<short sha>` to switch to by hand.

Tag `v2026.11.1` and image `:v2026.11.1` never move. Image `:2026.11` moves on every tag of that month.

He publishes. Published means the last line prints one digest per image under all three names.

```sh
jj describe -m "release v2026.11.1"
jj new
jj tag set v2026.11.1 -r @-
git push origin v2026.11.1
git push github v2026.11.1
sh .ikiro/methods/registry.sh v2026.11.1 2026.11 alpine
```

An entity's twitch opens a migration step under the release that needs it.

```js
// subsystems/typology/entities/Surface.ts:112
const twitch = new Vector().open("/before/datamap/migrate/2026.11.0", (ctx) =>
  ctx.migrate.renaming("View", "Surface"),
);
```

- A mount hears every release above its stamp up to the booted version, once, in order, then is stamped.
- A fresh mount is stamped and hears none.
- A rollback hears the older release's steps again: a step returns clean on a mount that already has its change.

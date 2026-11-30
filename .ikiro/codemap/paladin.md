---
paths: ["subsystems/paladin/**", "systems/runtime/**", "systems/ghost/**", "**/.viva/**"]
---
<!-- limit: 1200 chars -->
# paladin · the ledger `~/.viva`

- A belt file is `paladin.<member>`.
- `ignore.js` `IGNORE` is one list. A mount under `bak/` is Module 404.
- A lock read deletes a dead lock.
- `instances.json` `{slug: {mount}}` is identity. A collision throws. `manifest.slug` names the recipe.
- Paladin varies by declaration, `scopes([[name, condition, resolver]])`, never by a constructor argument. It is imported, never on a die.
- Every path it knows is a `*_MOUNT` or `*_FILE` env var with a default.
- An env check is `paladin.is.*`. A new one is a getter there.
- `mod.js` boots at import. `@vivalence/paladin/typology` boots nothing.

```js
// subsystems/paladin/mod.js:7
const paladin = new Paladin();
paladin.tools = tools;
paladin.commands = commands;
lifecycle.belt(paladin, FULL);
await lifecycle.env(paladin);
await lifecycle.scopes(paladin);
await lifecycle.version(paladin);
lifecycle.instance(paladin);
```
